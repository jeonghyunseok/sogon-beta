#!/usr/bin/env python3
"""logo-halftone-lab2.py — v0.9.11 2차: 명암 구조·꼬리·타일 비교 (실험용)"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402
from importlib import import_module

LAB = import_module("logo-halftone-lab") if False else None  # placeholder

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v0911")

PILL = (
    "M380 200H620A250 250 0 0 1 870 450V500A250 250 0 0 1 620 750H380"
    "A250 250 0 0 1 130 500V450A250 250 0 0 1 380 200Z"
)
TAIL = "M352 716C312 786 280 850 270 876C263 894 286 906 299 890C326 852 372 776 404 736Z"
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


def shade(mask, kind="corner", edge=0.0, base=0.02, gain=0.98, power=1.0):
    if kind == "corner":
        f = H.smoothstep(0.30, 1.02, H.linear_field(mask.shape, 0.55, 0.45)) ** power
    elif kind == "bottomleft":
        f = H.smoothstep(0.30, 1.02, H.linear_field(mask.shape, -0.55, 0.45)) ** power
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

    fill = Image.new("RGBA", (px, px), H.rgb(spec.get("body_fill", H.CREAM)) + (255,))
    img = Image.alpha_composite(img, H.apply_mask(fill, m))

    dens = shade(m, spec.get("shade", "corner"), edge=spec.get("edge", 0.0),
                 base=spec.get("base", 0.02), gain=spec.get("gain", 0.98),
                 power=spec.get("power", 1.0))
    dens *= H.blush_keepout(m.shape, 0.5, 0.50, spec.get("keepout_r", 0.30), spec.get("keepout_s", 0.90))
    pitch = spec.get("pitch", size * 0.019)
    dots = H.dot_layer(size, m, dens, pitch, spec.get("ink", H.INDIGO_DEEP),
                       angle=spec.get("angle", 15), ss=ss, rmax=spec.get("rmax", 0.78),
                       rmin=spec.get("rmin", 0.0), erode=spec.get("erode", 0.0))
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
                                              color=spec.get("face_color", H.INK)))
    return H.downsample(img, size)


TILE_GRAD = (H.INDIGO_LIGHT, H.INDIGO, H.INDIGO_DEEP)
TILE_DEEP = (H.INDIGO, H.INDIGO_DEEP, H.INDIGO_DEEPEST)


def variants():
    V = {}
    V["1 · 그라데 타일"] = dict(tile_cols=TILE_GRAD, rmax=0.78)
    V["2 · 딥 타일"] = dict(tile_cols=TILE_DEEP, rmax=0.78)
    V["3 · 밝은 망점"] = dict(tile_cols=TILE_DEEP, rmax=0.78, ink=H.INDIGO)
    V["4 · 왼아래 그늘"] = dict(tile_cols=TILE_DEEP, rmax=0.78, shade="bottomleft")
    V["5 · 구체 음영"] = dict(tile_cols=TILE_DEEP, rmax=0.78, shade="sphere", gain=0.95)
    V["6 · 성긴 망점"] = dict(tile_cols=TILE_DEEP, rmax=0.80, pitch_mult=0.026)
    return V


def main():
    size = 320
    cells = []
    for name, s in variants().items():
        spec = dict(s)
        pm = spec.pop("pitch_mult", 0.019)
        spec["pitch"] = size * pm
        spec.setdefault("accent", (H.PEACH, 812, 186, 76))
        spec.setdefault("keepout_r", 0.30)
        spec.setdefault("keepout_s", 0.92)
        img = logo(size, [PILL, TAIL], spec)
        cells.append((name, img))
        print("✓", name)

    font = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", 19)
    pad, cell = 30, size + 44
    W = pad * 2 + cell * 3
    Hh = pad * 2 + (cell + 34) * 2
    sheet = Image.new("RGB", (W, Hh), "#F7F6FB")
    dr = ImageDraw.Draw(sheet)
    for i, (name, img) in enumerate(cells):
        cx = pad + (i % 3) * cell
        cy = pad + (i // 3) * (cell + 34)
        sheet.paste(img, (cx, cy), img)
        sm = img.resize((56, 56), Image.LANCZOS)
        sheet.paste(sm, (cx + size + 8, cy + 20), sm)
        sm2 = img.resize((24, 24), Image.LANCZOS)
        sheet.paste(sm2, (cx + size + 20, cy + 90), sm2)
        dr.text((cx, cy + size + 8), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "logo-variants2.png"))
    print("✓ sheet")


if __name__ == "__main__":
    main()
