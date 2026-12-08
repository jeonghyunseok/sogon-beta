#!/usr/bin/env python3
"""logo-halftone-lab5.py — v0.9.11 5차: 실루엣 확정 + 작은 크기 네이티브 렌더"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v0911")

STADIUM = (
    "M380 200H620A250 250 0 0 1 870 450V500A250 250 0 0 1 620 750H380"
    "A250 250 0 0 1 130 500V450A250 250 0 0 1 380 200Z"
)
ORB = "M500 150C700 150 850 300 850 500C850 700 700 830 500 830C300 830 150 700 150 500C150 300 300 150 500 150Z"
TAIL = "M300 726L246 884Q238 906 262 908Q274 909 283 896L432 726Z"
EYE_R = 46
EYES = ((392, 432), (608, 432))


def face(size, ss, eye_r=EYE_R, color=H.INK, smile_w=32, eyes=EYES, smile=True):
    import math
    px = int(size * ss)
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    k = px / 1000.0
    fill = H.rgb(color) + (255,)
    for cx, cy in eyes:
        r = eye_r * k
        dr.ellipse([cx * k - r, cy * k - r, cx * k + r, cy * k + r], fill=fill)
    if smile:
        r = 88 * k
        cx, cy = 500 * k, 502 * k
        dr.arc([cx - r, cy - r, cx + r, cy + r], 28, 152, fill=fill, width=max(1, int(smile_w * k)))
        for ang in (28, 152):
            ex = cx + r * math.cos(math.radians(ang))
            ey = cy + r * math.sin(math.radians(ang))
            rr = max(1, smile_w * k / 2)
            dr.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=fill)
    return layer


def shade(mask, kind="corner", edge=0.0, base=0.02, gain=0.98, power=1.0):
    if kind == "corner":
        f = H.smoothstep(0.30, 1.02, H.linear_field(mask.shape, 0.55, 0.45)) ** power
    elif kind == "sphere":
        f = H.smoothstep(0.12, 0.95, H.radial_field(mask.shape, 0.32, 0.26)) ** power
    else:
        f = np.zeros_like(mask)
    band = H.edge_band(mask, max(1.0, mask.shape[0] * 0.012))
    return np.clip(base + gain * f + edge * band, 0, 1)


def logo(size, paths, spec, ss=3):
    px = int(size * ss)
    m = H.masks({"body": paths}, size, ss=ss)["body"]
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    tile = H.gradient_tile(size, spec.get("radius", 26), *spec["tile_cols"], ss=ss)
    img = Image.alpha_composite(img, tile)

    fill = Image.new("RGBA", (px, px), H.rgb(spec.get("body_fill", H.CREAM)) + (255,))
    img = Image.alpha_composite(img, H.apply_mask(fill, m))

    dens = shade(m, spec.get("shade", "corner"), edge=spec.get("edge", 0.0),
                 base=spec.get("base", 0.02), gain=spec.get("gain", 0.98),
                 power=spec.get("power", 1.0))
    dens *= H.blush_keepout(m.shape, 0.5, 0.50, spec.get("keepout_r", 0.31), spec.get("keepout_s", 0.94))
    pitch = spec["pitch"]
    # 실루엣 안쪽으로 점을 살짝 물림 — 크림 테두리가 남아 실루엣이 또렷
    gate_erode = spec.get("erode", 0.0)
    dots = H.dot_layer(size, m, dens, pitch, spec.get("ink", H.INDIGO_DEEP),
                       angle=spec.get("angle", 15), ss=ss, rmax=spec.get("rmax", 0.78),
                       threshold=spec.get("threshold", 0.05), erode=gate_erode)
    img = Image.alpha_composite(img, H.apply_mask(dots, m))

    if spec.get("accent"):
        col, cx, cy, r = spec["accent"]
        layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        k = px / 1000.0
        ImageDraw.Draw(layer).ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k],
                                      fill=H.rgb(col) + (255,))
        img = Image.alpha_composite(img, layer)

    if spec.get("face", True):
        img = Image.alpha_composite(img, face(size, ss, eye_r=spec.get("eye_r", EYE_R),
                                              color=spec.get("face_color", H.INK),
                                              smile_w=spec.get("smile_w", 32),
                                              smile=spec.get("smile", True)))
    return H.downsample(img, size)


DEEP = (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST)


def compact_spec(size):
    return dict(pitch=size * 0.085, eye_r=58, smile_w=44, keepout_r=0.36, keepout_s=1.0,
                 threshold=0.10, rmax=0.80, erode=0.0)


def main():
    big = 384
    base = dict(tile_cols=DEEP, pitch=big * 0.019, accent=(H.PEACH, 812, 186, 76))
    V = {
        "1 · 오브+꼬리 · 테두리": dict(base, paths=[ORB, TAIL], erode=big * 0.010),
        "2 · 오브+꼬리 · 진한 잉크": dict(base, paths=[ORB, TAIL], ink=H.INDIGO_DEEPEST),
        "3 · 오브 (꼬리 없음)": dict(base, paths=[ORB]),
        "4 · 오브+꼬리 · 구체광": dict(base, paths=[ORB, TAIL], shade="sphere", gain=0.95, erode=big * 0.010),
        "5 · 스타디움+꼬리": dict(base, paths=[STADIUM, TAIL], erode=big * 0.010),
        "6 · 오브+꼬리 · 성긴 편": dict(base, paths=[ORB, TAIL], pitch=big * 0.024, erode=big * 0.010),
    }
    font = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", 19)
    cells = []
    for name, spec in V.items():
        spec = dict(spec)
        paths = spec.pop("paths")
        img = logo(big, paths, spec)
        # 작은 크기는 따로(성긴 망점 + 굵은 얼굴)
        sm_spec = dict(spec)
        sm_spec.update(compact_spec(48))
        sm48 = logo(48, paths, {**sm_spec, "pitch": 48 * 0.085})
        sm32 = logo(32, paths, {**sm_spec, "pitch": 32 * 0.085, "eye_r": 62, "smile_w": 52})
        sm16 = logo(16, paths, {**sm_spec, "pitch": 16 * 0.12, "eye_r": 72, "smile": False, "rmax": 0.9})
        cells.append((name, img, sm48, sm32, sm16))
        print("✓", name)

    pad, cell = 30, big + 190
    sheet = Image.new("RGB", (pad * 2 + cell * 3, pad * 2 + (big + 80) * 2), "#F7F6FB")
    dr = ImageDraw.Draw(sheet)
    for i, (name, img, s48, s32, s16) in enumerate(cells):
        cx = pad + (i % 3) * cell
        cy = pad + (i // 3) * (big + 80)
        sheet.paste(img, (cx, cy), img)
        sheet.paste(s48, (cx + big + 12, cy + 30), s48)
        sheet.paste(s32, (cx + big + 76, cy + 40), s32)
        sheet.paste(s16, (cx + big + 128, cy + 50), s16)
        dr.text((cx, cy + big + 8), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "logo-variants5.png"))
    print("✓ sheet")


if __name__ == "__main__":
    main()
