#!/usr/bin/env python3
"""logo-halftone-lab3.py — v0.9.11 3차: 실루엣/테두리/종이 타일 비교 (실험용)"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v0911")

PILL = (
    "M380 200H620A250 250 0 0 1 870 450V500A250 250 0 0 1 620 750H380"
    "A250 250 0 0 1 130 500V450A250 250 0 0 1 380 200Z"
)
TAIL = "M356 700L262 878Q250 898 272 900Q282 900 290 890L420 724Q436 708 418 700Z"
PEBBLE = "M500 160C700 160 850 300 850 500C850 700 700 830 500 830C300 830 160 700 160 500C160 300 300 160 500 160Z"
EYE_R = 46
EYES = ((392, 432), (608, 432))


def face(size, ss, eye_r=EYE_R, color=H.INK, smile_w=32):
    import math
    px = int(size * ss)
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    k = px / 1000.0
    fill = H.rgb(color) + (255,)
    for cx, cy in EYES:
        r = eye_r * k
        dr.ellipse([cx * k - r, cy * k - r, cx * k + r, cy * k + r], fill=fill)
    r = 88 * k
    cx, cy = 500 * k, 502 * k
    dr.arc([cx - r, cy - r, cx + r, cy + r], 28, 152, fill=fill, width=max(1, int(smile_w * k)))
    for ang in (28, 152):
        ex = cx + r * math.cos(math.radians(ang))
        ey = cy + r * math.sin(math.radians(ang))
        rr = max(1, smile_w * k / 2)
        dr.ellipse([ex - rr, ey - rr, ex + rr, ey + rr], fill=fill)
    return layer


def dilate(mask, px):
    img = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    return np.asarray(img.filter(ImageFilter.MaxFilter(int(px) * 2 + 1))).astype(np.float32) / 255.0


def shade(mask, kind="corner", edge=0.0, base=0.02, gain=0.98, power=1.0):
    if kind == "corner":
        f = H.smoothstep(0.30, 1.02, H.linear_field(mask.shape, 0.55, 0.45)) ** power
    elif kind == "paper":     # 종이 위 인쇄 — 왼위가 진하고 오른아래로 옅게
        f = H.smoothstep(0.05, 0.95, H.linear_field(mask.shape, -0.45, -0.55)) ** power
    elif kind == "sphere":
        f = H.smoothstep(0.12, 0.95, H.radial_field(mask.shape, 0.34, 0.28)) ** power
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

    # 스티커 테두리(크림) — 그늘 쪽 실루엣을 타일과 분리
    if spec.get("sticker"):
        rim = dilate(m, spec["sticker"] * px)
        lay = Image.new("RGBA", (px, px), H.rgb(spec.get("sticker_color", H.CREAM)) + (255,))
        img = Image.alpha_composite(img, H.apply_mask(lay, rim))

    fill = Image.new("RGBA", (px, px), H.rgb(spec.get("body_fill", H.CREAM)) + (255,))
    img = Image.alpha_composite(img, H.apply_mask(fill, m))

    dens = shade(m, spec.get("shade", "corner"), edge=spec.get("edge", 0.0),
                 base=spec.get("base", 0.02), gain=spec.get("gain", 0.98),
                 power=spec.get("power", 1.0))
    dens *= H.blush_keepout(m.shape, 0.5, 0.50, spec.get("keepout_r", 0.30), spec.get("keepout_s", 0.90))
    pitch = spec["pitch"]
    dots = H.dot_layer(size, m, dens, pitch, spec.get("ink", H.INDIGO_DEEP),
                       angle=spec.get("angle", 15), ss=ss, rmax=spec.get("rmax", 0.78))
    img = Image.alpha_composite(img, H.apply_mask(dots, m))

    if spec.get("outline"):
        oc, ow = spec["outline"]
        band = np.clip(H.edge_band(m, max(1.0, px * ow)) * 1.7, 0, 1)
        lay = Image.new("RGBA", (px, px), H.rgb(oc) + (255,))
        img = Image.alpha_composite(img, H.apply_mask(lay, band))

    if spec.get("accent"):
        col, cx, cy, r = spec["accent"]
        layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
        k = px / 1000.0
        ImageDraw.Draw(layer).ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k],
                                      fill=H.rgb(col) + (255,))
        img = Image.alpha_composite(img, layer)

    if spec.get("face", True):
        img = Image.alpha_composite(img, face(size, ss, eye_r=spec.get("eye_r", EYE_R),
                                              color=spec.get("face_color", H.INK)))
    return H.downsample(img, size)


TILE_GRAD = (H.INDIGO_LIGHT, H.INDIGO, H.INDIGO_DEEP)
TILE_DEEP = (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST)
TILE_PAPER = (H.CREAM, "#FDF3E4", "#F6EADA")


def main():
    size = 320
    base = dict(pitch=size * 0.019, accent=(H.PEACH, 812, 186, 76), keepout_r=0.30, keepout_s=0.92)
    V = {
        "1 · 스티커 테두리": dict(base, tile_cols=TILE_DEEP, paths=[PILL, TAIL], sticker=0.012),
        "2 · 종이 + 닷 캐릭터": dict(base, tile_cols=TILE_PAPER, paths=[PILL, TAIL], shade="paper",
                                    body_fill="#EDE6FF", ink=H.INDIGO_DEEP, gain=1.0),
        "3 · 종이 + 크림 캐릭터": dict(base, tile_cols=TILE_PAPER, paths=[PILL, TAIL],
                                     outline=(H.INDIGO_DEEP, 0.008)),
        "4 · 꼬리 없음": dict(base, tile_cols=TILE_DEEP, paths=[PEBBLE]),
        "5 · 밝은 타일 + 무꼬리": dict(base, tile_cols=TILE_GRAD, paths=[PEBBLE]),
        "6 · 종이 + 닷 무꼬리": dict(base, tile_cols=TILE_PAPER, paths=[PEBBLE], shade="paper",
                                     body_fill="#EDE6FF", ink=H.INDIGO_DEEP, gain=1.0),
    }
    font = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", 19)
    cells = []
    for name, spec in V.items():
        spec = dict(spec)
        paths = spec.pop("paths")
        img = logo(size, paths, spec)
        cells.append((name, img))
        print("✓", name)

    pad, cell = 30, size + 50
    sheet = Image.new("RGB", (pad * 2 + cell * 3, pad * 2 + (cell + 30) * 2), "#F7F6FB")
    dr = ImageDraw.Draw(sheet)
    for i, (name, img) in enumerate(cells):
        cx = pad + (i % 3) * cell
        cy = pad + (i // 3) * (cell + 30)
        sheet.paste(img, (cx, cy), img)
        for j, s in enumerate((64, 32, 16)):
            sm = img.resize((s, s), Image.LANCZOS)
            sheet.paste(sm, (cx + size + 8, cy + 8 + j * 62), sm)
        dr.text((cx, cy + size + 8), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "logo-variants3.png"))
    print("✓ sheet")


if __name__ == "__main__":
    main()
