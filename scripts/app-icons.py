#!/usr/bin/env python3
"""
app-icons.py — v0.9.6 심볼로 앱 아이콘 · OG 카드 만들기

  icon.svg            (512, 둥근 모서리 118) — 원본 벡터
  icon-192/512.png    (둥근 모서리, 모서리 투명)
  icon-maskable-512   (안전 영역 안쪽, 꽉 찬 포레스트 배경)
  apple-touch-icon    (180, 꽉 찬 정사각형)
  og-image.png        (1200×630 공유 카드)

  python3 scripts/app-icons.py

도형은 src/lib/mark.js 와 같은 좌표를 씁니다
(100 그리드 · 말풍선 실루엣 + 감싸는 호 + 목소리 점).
"""
import asyncio
import os

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOREST = "#1E5E4B"
FOREST_DEEP = "#123A2E"
FOREST_LIGHT = "#2C7A5F"
IVORY = "#FBFBF7"

BUBBLE = "M50 17.5c18.2 0 32 12.9 32 28.4S68.2 74.3 50 74.3h-3.4L31.4 85.2V70.8C24.6 66.9 18 58 18 45.9 18 30.4 31.8 17.5 50 17.5z"
ARC = "M61 35.6c-12.4-4.1-24 2.7-24 11.9 0 9.1 11.6 16 24 11.9"


def gradient(gid):
    return (
        f'<linearGradient id="{gid}" x1="12" y1="4" x2="88" y2="98" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{FOREST_LIGHT}"/>'
        f'<stop offset="0.55" stop-color="{FOREST}"/>'
        f'<stop offset="1" stop-color="{FOREST_DEEP}"/></linearGradient>'
    )


def glyph(scale=1.0, color=IVORY, ink=FOREST):
    tx = 50 - 50 * scale
    ty = 50 - 50 * scale
    return (
        f'<g transform="translate({tx:.3f} {ty:.3f}) scale({scale})">'
        f'<path d="{BUBBLE}" fill="{color}"/>'
        f'<path d="{ARC}" fill="none" stroke="{ink}" stroke-width="6.4" stroke-linecap="round"/>'
        f'<circle cx="49.5" cy="47.6" r="5.3" fill="{ink}"/></g>'
    )


def mark_svg(size, radius=27, scale=1.0, tile=True, bg=None, stroke=True):
    gid = f"g{size}{int(radius)}{int(scale * 100)}"
    tile_rect = (
        f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
        if tile and not bg
        else f'<rect width="100" height="100" rx="{radius}" fill="{bg}"/>' if bg else ""
    )
    edge = (
        f'<rect x="0.6" y="0.6" width="98.8" height="98.8" rx="{radius - 0.6}" '
        f'fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2"/>'
        if stroke
        else ""
    )
    defs = f"<defs>{gradient(gid)}</defs>" if tile and not bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="{size}" height="{size}">'
        f"{defs}{tile_rect}{edge}{glyph(scale)}</svg>"
    )


ICON_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" '
    'role="img" aria-label="소곤">'
    f"<defs>{gradient('sg')}</defs>"
    '<rect width="512" height="512" rx="118" fill="url(#sg)"/>'
    f'<g transform="translate(0 0) scale(5.12)">{glyph(1.0)}</g>'
    "</svg>"
)


async def shoot(browser, html, path, width, height, transparent=False):
    page = await browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
    await page.set_content(f'<html><body style="margin:0;background:transparent">{html}</body></html>')
    await page.wait_for_timeout(120)
    await page.screenshot(path=path, omit_background=transparent)
    await page.close()


async def main():
    with open(os.path.join(ROOT, "icon.svg"), "w", encoding="utf-8") as fp:
        fp.write(ICON_SVG + "\n")

    async with async_playwright() as p:
        browser = await p.chromium.launch()
        # 둥근 모서리 아이콘 — 모서리는 투명
        for px in (192, 512):
            await shoot(browser, mark_svg(px, radius=27), os.path.join(ROOT, f"icon-{px}.png"), px, px, transparent=True)
        # maskable — 꽉 찬 배경 + 안전 영역(80%) 안의 심볼
        mask = f'''<div style="width:512px;height:512px;background:{FOREST};display:grid;place-items:center">
          {mark_svg(512, radius=0, scale=0.76, stroke=False)}
        </div>'''
        await shoot(browser, mask, os.path.join(ROOT, "icon-maskable-512.png"), 512, 512)
        # apple-touch — 정사각형, 투명 없음
        apple = f'''<div style="width:180px;height:180px;background:{FOREST};display:grid;place-items:center">
          {mark_svg(180, radius=0, scale=0.86, stroke=False)}
        </div>'''
        await shoot(browser, apple, os.path.join(ROOT, "apple-touch-icon.png"), 180, 180)

        # OG 카드 — 웜 오프화이트 바탕 · 심볼 · 워드마크
        og = f'''<div style="width:1200px;height:630px;background:#FAF9F6;color:#18181B;
            font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;
            padding:72px 84px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;
            position:relative;overflow:hidden">
          <div style="position:absolute;right:-160px;bottom:-180px;width:520px;height:520px;border-radius:50%;
            background:#F1F7F4"></div>
          <div style="display:flex;align-items:center;gap:16px">
            {mark_svg(64, radius=18)}
            <div style="display:flex;align-items:baseline;gap:12px">
              <span style="font-size:44px;font-weight:700;letter-spacing:-0.045em">소곤</span>
              <span style="font-size:14px;font-weight:700;letter-spacing:0.22em;color:#A6A49B">SOGON</span>
            </div>
          </div>
          <div style="position:relative">
            <p style="margin:0 0 20px;font-size:52px;line-height:1.2;font-weight:700;letter-spacing:-0.045em">
              녹음 하나면<br>축어록부터 상담일지까지
            </p>
            <p style="margin:0;font-size:22px;line-height:1.6;color:#57554F">
              로그인 없이 · 음성은 이 기기에서 · 개인정보를 먼저 가린 뒤 정리
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:28px;font-size:15px;font-weight:600;color:#77756D">
            <span>무료 베타</span>
            <span style="width:1px;height:14px;background:#D5D3C9"></span>
            <span>상담사를 위한 기록 도구</span>
          </div>
        </div>'''
        await shoot(browser, og, os.path.join(ROOT, "og-image.png"), 1200, 630)
        await browser.close()
    print("✓ icon.svg · icon-192 · icon-512 · maskable · apple-touch · og-image")


if __name__ == "__main__":
    asyncio.run(main())
