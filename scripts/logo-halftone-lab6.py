#!/usr/bin/env python3
"""logo-halftone-lab6.py — v0.9.11 6차: 최종 다듬기 (꼬리·전체 망점·타일 망점)"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v0911")

ORB = "M500 150C700 150 850 300 850 500C850 700 700 830 500 830C300 830 150 700 150 500C150 300 300 150 500 150Z"
TAIL_BIG = "M286 712L226 892Q216 916 244 918Q258 919 268 904L454 712Z"
EYE_R = 46
EYES = ((392, 432), (608, 432))
DEEP = (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST)


def face(size, ss, eye_r=EYE_R, color=H.INK, smile_w=32, smile=True):
    import math
    px = int(size * ss)
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    k = px / 1000.0
    fill = H.rgb(color) + (255,)
    for cx, cy in EYES:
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


def shade(mask, base=0.02, gain=0.98):
    f = H.smoothstep(0.28, 1.02, H.linear_field(mask.shape, 0.55, 0.45))
    return np.clip(base + gain * f, 0, 1)


def logo(size, spec, ss=3):
    px = int(size * ss)
    m = H.masks({"body": [ORB, TAIL_BIG]}, size, ss=ss)["body"]
    img = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    tile = H.gradient_tile(size, 26, *spec["tile_cols"], ss=ss)
    img = Image.alpha_composite(img, tile)

    if spec.get("tile_screen"):
        td = H.linear_field(m.shape, -0.85, -0.65) ** 1.3
        tt = H.dot_layer(size, np.ones_like(m), td * 0.55, size * 0.020, H.INDIGO_LIGHT,
                         angle=15, ss=ss, rmax=0.55, threshold=0.04)
        img = Image.alpha_composite(img, H.apply_mask(tt, np.asarray(tile)[:, :, 3].astype(np.float32) / 255.0))

    fill = Image.new("RGBA", (px, px), H.rgb(H.CREAM) + (255,))
    img = Image.alpha_composite(img, H.apply_mask(fill, m))

    dens = shade(m, base=spec.get("base", 0.02), gain=0.98)
    dens *= H.blush_keepout(m.shape, 0.5, 0.50, 0.31, 0.94)
    dots = H.dot_layer(size, m, dens, spec["pitch"], H.INDIGO_DEEP, angle=15, ss=ss,
                       rmax=0.78, threshold=0.05, erode=size * 0.010)
    img = Image.alpha_composite(img, H.apply_mask(dots, m))

    col, cx, cy, r = spec.get("accent", (H.PEACH, 812, 186, 76))
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    k = px / 1000.0
    ImageDraw.Draw(layer).ellipse([(cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k],
                                  fill=H.rgb(col) + (255,))
    img = Image.alpha_composite(img, layer)
    img = Image.alpha_composite(img, face(size, ss, eye_r=spec.get("eye_r", EYE_R),
                                          smile_w=spec.get("smile_w", 32), smile=spec.get("smile", True)))
    return H.downsample(img, size)


def main():
    big = 420
    V = {
        "1 · 기본": dict(tile_cols=DEEP, pitch=big * 0.019),
        "2 · 전체 망점(base .10)": dict(tile_cols=DEEP, pitch=big * 0.019, base=0.10),
        "3 · 타일 망점": dict(tile_cols=DEEP, pitch=big * 0.019, tile_screen=True),
        "4 · 둘 다": dict(tile_cols=DEEP, pitch=big * 0.019, base=0.08, tile_screen=True),
    }
    font = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", 20)
    cells = []
    for name, spec in V.items():
        img = logo(big, spec)
        s64 = logo(64, {**spec, "pitch": 64 * 0.075, "eye_r": 54, "smile_w": 42})
        s32 = logo(32, {**spec, "pitch": 32 * 0.085, "eye_r": 62, "smile_w": 52})
        s16 = logo(16, {**spec, "pitch": 16 * 0.13, "eye_r": 74, "smile": False})
        cells.append((name, img, s64, s32, s16))
        print("✓", name)

    pad = 32
    sheet = Image.new("RGB", (pad * 2 + (big + 40) * 2, pad * 2 + (big + 70) * 2), "#F7F6FB")
    dr = ImageDraw.Draw(sheet)
    for i, (name, img, s64, s32, s16) in enumerate(cells):
        cx = pad + (i % 2) * (big + 40)
        cy = pad + (i // 2) * (big + 70)
        sheet.paste(img, (cx, cy), img)
        sheet.paste(s64, (cx + big + 14, cy + 24), s64)
        sheet.paste(s32, (cx + big + 90, cy + 40), s32)
        sheet.paste(s16, (cx + big + 134, cy + 48), s16)
        dr.text((cx, cy + big + 10), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "logo-variants6.png"))
    print("✓ sheet")


if __name__ == "__main__":
    main()
