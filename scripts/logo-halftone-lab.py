#!/usr/bin/env python3
"""
logo-halftone-lab.py — v0.9.11 하프톤 캐릭터 로고 시안 6종

  python3 scripts/logo-halftone-lab.py

결과: shots-v0911/logo-candidates.png (시안 시트), shots-v0911/cand-*.png (개별)
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v0911")

# ── 도형 (1000 그리드) ────────────────────────────────────────────────
PILL = (
    "M380 200H620A250 250 0 0 1 870 450V500A250 250 0 0 1 620 750H380"
    "A250 250 0 0 1 130 500V450A250 250 0 0 1 380 200Z"
)
PILL_TAIL = "M372 728C330 792 302 846 294 864C289 876 306 886 317 874C348 842 388 778 414 744Z"
ORB = "M500 140A330 330 0 1 1 500 800A330 330 0 1 1 500 140Z"
ORB_TAIL = "M300 700C268 762 248 812 242 830C238 842 254 852 264 840C292 806 330 748 356 716Z"
SQUIRCLE = (
    "M400 185H600A235 235 0 0 1 835 420V580A235 235 0 0 1 600 815H400"
    "A235 235 0 0 1 165 580V420A235 235 0 0 1 400 185Z"
)
SQUIRCLE_TAIL = "M360 795C322 852 298 900 292 916C288 928 306 936 316 924C344 890 382 838 406 806Z"

EYE_R = 46
EYES = ((392, 432), (608, 432))
SMILE = "M446 512C468 552 532 552 554 512"


def face(size, ss, eye_r=EYE_R, eyes=EYES, smile=SMILE, color=H.INK, smile_w=32):
    """얼굴을 PIL 로 그립니다(벡터와 같은 좌표)."""
    px = int(size * ss)
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    k = px / 1000.0
    fill = H.rgb(color) + (255,)
    for cx, cy in eyes:
        r = eye_r * k
        dr.ellipse([cx * k - r, cy * k - r, cx * k + r, cy * k + r], fill=fill)
    # 미소 — 두꺼운 원호. PIL arc 는 각도 단위(도).
    r = 88 * k
    cx, cy = 500 * k, 502 * k
    dr.arc([cx - r, cy - r, cx + r, cy + r], 28, 152, fill=fill, width=max(1, int(smile_w * k)))
    # 호 끝을 둥글게
    import math
    for ang in (28, 152):
        ex = cx + r * math.cos(math.radians(ang))
        ey = cy + r * math.sin(math.radians(ang))
        rr = max(1, smile_w * k / 2)
        dr.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=fill)
    return layer


def shade_field(mask, kind="corner", edge=0.30, base=0.06, gain=0.80):
    h, w = mask.shape
    if kind == "corner":            # 왼위 → 오른아래
        f = H.linear_field(mask.shape, 0.58, 0.42)
        f = H.smoothstep(0.22, 1.0, f)
    elif kind == "bottom":          # 아래로 갈수록
        f = H.linear_field(mask.shape, 0.0, 1.0) ** 1.5
        f = H.smoothstep(0.15, 1.0, f)
    elif kind == "sphere":          # 왼위 하이라이트, 오른아래 그늘
        d = H.radial_field(mask.shape, 0.36, 0.30, 1.0)
        f = H.smoothstep(0.10, 0.92, d)
    else:
        f = np.zeros_like(mask)
    band = H.edge_band(mask, max(1.0, mask.shape[0] * 0.012))
    d = base + gain * f + edge * band
    return np.clip(d, 0, 1)


def logo(size, body_paths, spec, ss=3):
    px = int(size * ss)
    m = H.masks({"body": body_paths}, size, ss=ss)["body"]

    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))

    # 1) 타일
    if spec.get("tile", True):
        tile = H.gradient_tile(size, spec.get("radius", 26), spec["tile_cols"][0],
                               spec["tile_cols"][1], spec["tile_cols"][2], ss=ss)
        if spec.get("tile_dots"):
            tc, pitch, ang = spec["tile_dots"][:3]
            tdens = H.linear_field(m.shape, -0.8, -0.6) ** 1.4
            tt = H.dot_layer(size, np.ones_like(m), tdens * 0.85, pitch, tc, angle=ang, ss=ss,
                             rmax=0.52, threshold=0.03)
            tt = H.apply_mask(tt, np.asarray(tile)[:, :, 3].astype(np.float32) / 255.0)
            tile = Image.alpha_composite(tile, tt)
        img = Image.alpha_composite(img, tile)

    # 2) 본체 채움
    body_fill = spec.get("body_fill", H.CREAM)
    fill_layer = Image.new("RGBA", (px, px), H.rgb(body_fill) + (255,))
    fill_layer = H.apply_mask(fill_layer, m)
    img = Image.alpha_composite(img, fill_layer)

    # 3) 망점 명암
    if spec.get("screen", True):
        dens = shade_field(m, spec.get("shade", "corner"), edge=spec.get("edge", 0.30),
                           base=spec.get("base", 0.06), gain=spec.get("gain", 0.80))
        if spec.get("keepout", True):
            dens = dens * H.blush_keepout(m.shape, 0.5, 0.50, spec.get("keepout_r", 0.33),
                                          spec.get("keepout_s", 0.94))
        pitch = spec.get("pitch", 15)
        dots = H.dot_layer(size, m, dens, pitch, spec.get("ink", H.INDIGO_DEEP),
                           angle=spec.get("angle", 15), ss=ss,
                           rmax=spec.get("rmax", 0.60), rmin=spec.get("rmin", 0.0),
                           erode=spec.get("erode", pitch * 0.55))
        dots = H.apply_mask(dots, m)
        img = Image.alpha_composite(img, dots)

    # 3b) 두 번째 망점(리소 두색)
    if spec.get("screen2"):
        dens2 = shade_field(m, spec["screen2"]["shade"], edge=spec["screen2"].get("edge", 0.18),
                            base=0.02, gain=0.70)
        dots2 = H.dot_layer(size, m, dens2, spec["screen2"]["pitch"], spec["screen2"]["color"],
                            angle=spec["screen2"].get("angle", 75), ss=ss, rmax=0.52)
        dots2 = H.apply_mask(dots2, m)
        img = Image.alpha_composite(img, dots2)

    # 3c) 굵은 테두리
    if spec.get("outline"):
        ol = Image.new("RGBA", (px, px), spec["outline"][0] and H.rgb(spec["outline"][0]) + (255,))
        inner = H.edge_band(m, max(1.0, px * spec["outline"][1]))
        ol = H.apply_mask(ol, np.clip(inner * 1.6, 0, 1) * m)
        img = Image.alpha_composite(img, ol)

    # 4) 얼굴
    if spec.get("face", True):
        f = face(size, ss, eye_r=spec.get("eye_r", EYE_R),
                 color=spec.get("face_color", H.INK), smile_w=spec.get("smile_w", 32))
        img = Image.alpha_composite(img, f)

    # 5) 작은 말풍선 · 속삭임 점
    if spec.get("accent"):
        col, cx, cy, r = spec["accent"]
        layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        k = px / 1000.0
        ImageDraw.Draw(layer).ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k],
                                      fill=H.rgb(col) + (255,))
        img = Image.alpha_composite(img, layer)

    if spec.get("puffs"):
        layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        k = px / 1000.0
        dr = ImageDraw.Draw(layer)
        for (cx, cy, r, col) in spec["puffs"]:
            dr.ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k], fill=H.rgb(col) + (255,))
        img = Image.alpha_composite(img, layer)

    return H.downsample(img, size)


TILE_A = (H.INDIGO_LIGHT, H.INDIGO, H.INDIGO_DEEP)


def candidates():
    C = {}

    C["A · 도트 버블"] = lambda s: logo(s, [PILL, PILL_TAIL], {
        "tile_cols": TILE_A, "shade": "corner", "pitch": s * 0.019, "edge": 0.20,
        "gain": 0.92, "base": 0.02, "accent": (H.PEACH, 812, 186, 76),
    })

    C["B · 하프톤 타일"] = lambda s: logo(s, [PILL, PILL_TAIL], {
        "tile_cols": (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST),
        "tile_dots": (H.INDIGO_LIGHT, s * 0.022, 15), "shade": "corner",
        "pitch": s * 0.019, "edge": 0.20, "gain": 0.92, "base": 0.02,
        "accent": (H.PEACH, 812, 186, 76),
    })

    C["C · 닷 오브"] = lambda s: logo(s, [ORB, ORB_TAIL], {
        "tile_cols": (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST),
        "shade": "sphere", "pitch": s * 0.018, "edge": 0.26, "gain": 0.85, "base": 0.01,
        "accent": (H.PEACH, 806, 176, 66),
    })

    C["D · 리소 두색"] = lambda s: logo(s, [SQUIRCLE, SQUIRCLE_TAIL], {
        "tile": False, "body_fill": H.PAPER,
        "screen2": {"shade": "sphere", "pitch": s * 0.026, "color": H.PEACH, "angle": 75, "edge": 0.0},
        "shade": "corner", "pitch": s * 0.021, "edge": 0.0, "gain": 0.70, "base": 0.01,
        "outline": (H.INDIGO_DEEP, 0.010), "accent": (H.PEACH, 806, 180, 70),
    })

    C["E · 속삭임"] = lambda s: logo(s, [PILL, PILL_TAIL], {
        "tile_cols": TILE_A, "shade": "corner", "pitch": s * 0.019, "edge": 0.20,
        "gain": 0.92, "base": 0.02, "accent": (H.PEACH, 812, 186, 76),
        "puffs": [(196, 470, 15, H.CREAM), (150, 430, 10, H.CREAM), (114, 398, 6, H.CREAM)],
    })

    C["F · 네거티브"] = lambda s: logo(s, [PILL, PILL_TAIL], {
        "tile_cols": (H.INDIGO_DEEP, H.INDIGO_DEEPEST, "#1F1670"),
        "body_fill": H.INDIGO_DEEP, "shade": "corner", "pitch": s * 0.018,
        "ink": H.CREAM, "edge": 0.30, "gain": 0.60, "base": 0.12,
        "accent": (H.PEACH, 812, 186, 76),
    })
    return C


def main():
    os.makedirs(OUT, exist_ok=True)
    big = 320
    small = 64
    cells = []
    for name, fn in candidates().items():
        img = fn(big)
        img.save(os.path.join(OUT, f"cand-{name.split(' · ')[0]}.png"))
        cells.append((name, img, img.resize((small, small), Image.LANCZOS)))
        print("✓", name)

    # 시트: 3 x 2
    pad, label_h, cell = 34, 46, big + 40
    W = pad * 2 + cell * 3
    Hh = pad * 2 + (cell + label_h) * 2 + 30
    sheet = Image.new("RGB", (W, Hh), "#F7F6FB")
    dr = ImageDraw.Draw(sheet)
    from PIL import ImageFont
    font = None
    for path in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",):
        if os.path.exists(path):
            font = ImageFont.truetype(path, 20)
            break
    for i, (name, img, sm) in enumerate(cells):
        cx = pad + (i % 3) * cell
        cy = pad + (i // 3) * (cell + label_h)
        sheet.paste(img, (cx + 20, cy), img)
        sheet.paste(sm, (cx + 20 + big + 12, cy + 30), sm)
        dr.text((cx + 20, cy + big + 12), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "logo-candidates.png"))
    print("✓", os.path.join(OUT, "logo-candidates.png"))


if __name__ == "__main__":
    main()
