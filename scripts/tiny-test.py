#!/usr/bin/env python3
"""tiny-test.py — 16px 파비콘 변형 비교 (실험용)"""
import asyncio
import io
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import sogon_marks as SM
import halftone as H

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
import os
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
OUT = os.path.join(ROOT, "shots-v0911")

VARIANTS = {
    "T6 그늘 2점": dict(pitch=110, erode=0, eye=84, smile=60, keep=(0.50, 1.0), threshold=0.05, rcap=1.0),
    "T7 그늘 4점": dict(pitch=95, erode=0, eye=84, smile=60, keep=(0.50, 1.0), threshold=0.30),
    "T8 그늘+미소": dict(pitch=105, erode=0, eye=84, smile=64, keep=(0.46, 1.0), threshold=0.18),
    "T1 현재": dict(pitch=120, erode=0, eye=76, smile=0, keep=(0.44, 1.0), threshold=0.14),
    "T2 미소 64": dict(pitch=120, erode=0, eye=76, smile=64, keep=(0.44, 1.0), threshold=0.16),
    "T3 미소 64·비움 넓게": dict(pitch=120, erode=0, eye=76, smile=64, keep=(0.52, 1.0), threshold=0.22),
    "T4 미소 72·성김": dict(pitch=150, erode=0, eye=80, smile=72, keep=(0.50, 1.0), threshold=0.26),
    "T5 미소 64·눈 크게": dict(pitch=130, erode=0, eye=86, smile=64, keep=(0.52, 1.0), threshold=0.20),
}


def doc(size, mode):
    inner = SM.mark_inner(mode=mode)
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="%d" height="%d">'
            '<defs>%s</defs><rect width="1000" height="1000" rx="240" fill="url(#sgTile)"/>%s</svg>'
            % (size, size, SM.gradient_markup("sgTile"), inner))


DOCS = {}
for _name, _params in VARIANTS.items():
    SM.MODES["vtmp"] = _params
    SM._cache = {"m": SM._mask()}
    DOCS[_name] = doc(16, "vtmp")
    print("✓", _name, "dots", len(SM.dot_list("vtmp")))


async def main():
    docs = DOCS
    tiles = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for name, html in docs.items():
            page = await browser.new_page(viewport={"width": 16, "height": 16}, device_scale_factor=8)
            await page.set_content(f'<html><body style="margin:0;background:transparent">{html}</body></html>')
            await page.wait_for_timeout(100)
            png = await page.screenshot(omit_background=True)
            await page.close()
            im = Image.open(io.BytesIO(png)).convert("RGBA").resize((16, 16), Image.LANCZOS)
            big = im.resize((160, 160), Image.NEAREST)
            tiles.append((name, big))
        await browser.close()

    sheet = Image.new("RGB", (len(tiles) * 180 + 20, 230), "#F7F6FB")
    from PIL import ImageDraw, ImageFont
    dr = ImageDraw.Draw(sheet)
    font = ImageFont.truetype("/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf", 13)
    for i, (name, im) in enumerate(tiles):
        bg = Image.new("RGBA", (160, 160), (247, 246, 251, 255))
        bg.alpha_composite(im)
        sheet.paste(bg.convert("RGB"), (20 + i * 180, 20))
        dr.text((20 + i * 180, 190), name, fill="#2A2440", font=font)
    sheet.save(os.path.join(OUT, "tiny-test.png"))
    print("✓ sheet")


asyncio.run(main())
