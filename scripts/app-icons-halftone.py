#!/usr/bin/env python3
"""
app-icons-halftone.py — v0.9.11 하프톤 캐릭터로 앱 아이콘 · 파비콘 · OG 카드

  icon.svg              (512, 둥근 모서리) — 촘촘한 망점 벡터
  icon-192.png / icon-512.png   (둥근 모서리, 모서리 투명)
  icon-maskable-512.png (꽉 찬 인디고 바탕 + 안전 영역 76%)
  apple-touch-icon.png  (180, 꽉 찬 정사각형)
  favicon-32.png · favicon-16.png  (성긴 망점 + 굵은 얼굴)
  og-image.png          (1200×630)

  python3 scripts/app-icons-halftone.py

도형·망점·얼굴 좌표의 원본은 scripts/sogon_marks.py 하나입니다.
(icon.svg · PNG 아이콘 · mark.js 가 같은 dot 목록을 씁니다.)
"""
import asyncio
import io
import os
import sys

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402
from sogon_marks import gradient_markup, mark_inner  # noqa: E402

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE


def svg_doc(size, mode="full", radius=26, scale=1.0):
    inner = mark_inner(mode=mode, scale=scale)
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" '
        f'width="{size}" height="{size}" role="img" aria-label="소곤">'
        f"<defs>{gradient_markup('sgTile')}</defs>"
        f'<rect width="1000" height="1000" rx="{radius * 10}" fill="url(#sgTile)"/>'
        f"{inner}</svg>"
    )


OG_HTML = """<div style="width:1200px;height:630px;background:#FFFFFF;color:#111827;
    font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;
    padding:64px 78px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;
    position:relative;overflow:hidden">
  <div style="position:absolute;right:-120px;bottom:-190px;width:560px;height:560px;border-radius:50%;
    background:radial-gradient(circle at 35% 35%, #EFEBFF 0%, #F7F4FF 60%, #FFFFFF 100%)"></div>
  <div style="position:absolute;right:120px;top:-60px;width:230px;height:230px;border-radius:50%;
    background-image:radial-gradient(#DDD6FF 22%, transparent 23%);background-size:16px 16px;opacity:.55"></div>
  <div style="display:flex;align-items:center;gap:16px;position:relative">
    {mark}
    <div style="display:flex;align-items:baseline;gap:12px">
      <span style="font-size:42px;font-weight:800;letter-spacing:-0.045em">소곤</span>
      <span style="font-size:13px;font-weight:800;letter-spacing:0.22em;color:#9BA3AF">SOGON</span>
    </div>
  </div>
  <div style="position:relative">
    <p style="margin:0 0 18px;font-size:50px;line-height:1.18;font-weight:800;letter-spacing:-0.045em">
      녹음 하나면<br>축어록부터 상담일지까지
    </p>
    <p style="margin:0;font-size:21px;line-height:1.6;color:#4B5563">
      로그인 없이 · 음성은 이 기기에서 · 무료 베타
    </p>
  </div>
  <div style="display:flex;align-items:center;gap:24px;font-size:14px;font-weight:650;color:#6B7280">
    <span>무료 베타</span>
    <span style="width:1px;height:13px;background:#D3D7DF"></span>
    <span>상담사를 위한 기록 도구</span>
  </div>
</div>"""


async def shoot(browser, html, path, w, h, transparent=False, scale=1, quantize=0):
    page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=scale)
    await page.set_content(f'<html><body style="margin:0;background:transparent">{html}</body></html>')
    await page.wait_for_timeout(140)
    png = await page.screenshot(omit_background=transparent)
    await page.close()
    img = Image.open(io.BytesIO(png)).convert("RGBA")
    if scale != 1:
        img = img.resize((w, h), Image.LANCZOS)
    if quantize:
        img = img.convert("RGB").quantize(colors=quantize, method=Image.MEDIANCUT)
    img.save(path, optimize=True)
    return path


def main():
    with open(os.path.join(ROOT, "icon.svg"), "w", encoding="utf-8") as fp:
        fp.write(svg_doc(512, mode="full") + "\n")
    print("✓ icon.svg")

    async def run():
        async with async_playwright() as p:
            browser = await p.chromium.launch()

            await shoot(browser, svg_doc(512, "full"),
                        os.path.join(ROOT, "icon-512.png"), 512, 512, transparent=True)
            await shoot(browser, svg_doc(192, "mid"),
                        os.path.join(ROOT, "icon-192.png"), 192, 192, transparent=True)
            await shoot(browser, svg_doc(512, "full", radius=0, scale=0.76),
                        os.path.join(ROOT, "icon-maskable-512.png"), 512, 512, quantize=128)
            await shoot(browser, svg_doc(180, "mid", radius=0, scale=0.86),
                        os.path.join(ROOT, "apple-touch-icon.png"), 180, 180, quantize=128)
            for px, mode in ((32, "compact"), (16, "tiny")):
                await shoot(browser, svg_doc(px, mode),
                            os.path.join(ROOT, f"favicon-{px}.png"), px, px)
            og = OG_HTML.replace("{mark}", svg_doc(62, "full", radius=16))
            await shoot(browser, og, os.path.join(ROOT, "og-image.png"), 1200, 630, scale=1)
            await browser.close()

    asyncio.run(run())
    print("✓ icon-192 · icon-512 · maskable · apple-touch · favicon 32/16 · og-image")


if __name__ == "__main__":
    main()
