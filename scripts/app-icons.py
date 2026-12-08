#!/usr/bin/env python3
"""
app-icons.py — v0.9.4 모던 심볼로 앱 아이콘 · OG 카드 만들기

  icon.svg            (512, 둥근 모서리 118) — 원본 벡터
  icon-192/512.png    (둥근 모서리, 모서리 투명)
  icon-maskable-512   (안전 영역 안쪽, 꽉 찬 블루 배경)
  apple-touch-icon    (180, 꽉 찬 정사각형)
  og-image.png        (1200×630 공유 카드)

  python3 scripts/app-icons.py

도형은 src/lib/mark.js 와 같은 좌표를 씁니다(100 그리드 · 바 x=27/44.5/62, w=11).
"""
import asyncio
import os

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BLUE = "#3182F6"
BLUE_DEEP = "#1B64DA"
BLUE_LIGHT = "#6FB0FF"


def mark_svg(size, radius=28, full_bleed=False, glyph_scale=1.0, tile=True):
    """100 그리드 심볼 — 필요하면 확대·축소해 안전 영역 안에 넣습니다."""
    gid = f"g{size}{int(radius)}{int(glyph_scale*100)}"
    s = glyph_scale
    tx = 50 - 50 * s
    ty = 50 - 50 * s
    tile_rect = (
        f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
        if tile else ""
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="{size}" height="{size}">
  <defs>
    <linearGradient id="{gid}" x1="14" y1="6" x2="88" y2="96" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="{BLUE_LIGHT}"/>
      <stop offset="0.55" stop-color="{BLUE}"/>
      <stop offset="1" stop-color="{BLUE_DEEP}"/>
    </linearGradient>
  </defs>
  {tile_rect}
  <g transform="translate({tx:.3f} {ty:.3f}) scale({s})">
    <rect x="27" y="37" width="11" height="26" rx="5.5" fill="#FFFFFF" opacity="0.72"/>
    <rect x="44.5" y="25" width="11" height="50" rx="5.5" fill="#FFFFFF"/>
    <rect x="62" y="37" width="11" height="26" rx="5.5" fill="#FFFFFF" opacity="0.72"/>
  </g>
</svg>'''


ICON_SVG = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="소곤">
  <defs>
    <linearGradient id="sg" x1="72" y1="30" x2="450" y2="492" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="{BLUE_LIGHT}"/>
      <stop offset="0.55" stop-color="{BLUE}"/>
      <stop offset="1" stop-color="{BLUE_DEEP}"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="118" fill="url(#sg)"/>
  <rect width="512" height="512" rx="118" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="6"/>
  <g fill="#FFFFFF">
    <rect x="158" y="219" width="56" height="133" rx="28" opacity="0.72"/>
    <rect x="228" y="153" width="56" height="256" rx="28"/>
    <rect x="298" y="219" width="56" height="133" rx="28" opacity="0.72"/>
  </g>
</svg>'''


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
            await shoot(browser, mark_svg(px, radius=28), os.path.join(ROOT, f"icon-{px}.png"), px, px, transparent=True)
        # maskable — 꽉 찬 배경 + 안전 영역(80%) 안의 심볼
        mask = f'''<div style="width:512px;height:512px;background:{BLUE};display:grid;place-items:center">
          {mark_svg(410, radius=28, tile=True)}
        </div>'''
        await shoot(browser, mask, os.path.join(ROOT, "icon-maskable-512.png"), 512, 512)
        # apple-touch — 정사각형, 투명 없음
        apple = f'''<div style="width:180px;height:180px;background:{BLUE};display:grid;place-items:center">
          {mark_svg(180, radius=0)}
        </div>'''
        await shoot(browser, apple, os.path.join(ROOT, "apple-touch-icon.png"), 180, 180)

        # OG 카드 — 맑은 화이트 바탕 · 심볼 · 워드마크
        og = f'''<div style="width:1200px;height:630px;background:#F9FAFB;color:#191F28;
            font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;
            padding:84px 92px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;
            position:relative;overflow:hidden">
          <div style="position:absolute;right:-140px;top:-120px;width:520px;height:520px;border-radius:50%;background:radial-gradient(circle at 40% 40%, rgba(49,130,246,0.14), rgba(49,130,246,0) 70%)"></div>
          <div style="display:flex;align-items:center;gap:22px">
            {mark_svg(96, radius=28)}
            <div style="display:flex;align-items:baseline;gap:16px">
              <span style="font-size:66px;font-weight:800;letter-spacing:-0.04em">소곤</span>
              <span style="font-size:22px;font-weight:700;letter-spacing:0.28em;color:#8B95A1">SOGON</span>
            </div>
          </div>
          <div>
            <p style="margin:0 0 18px;font-size:55px;line-height:1.22;font-weight:800;letter-spacing:-0.045em">
              녹음 하나면<br>축어록부터 상담일지까지
            </p>
            <p style="margin:0;font-size:25px;line-height:1.6;color:#4E5968">
              로그인 없이 · 음성은 이 기기에서 · 개인정보를 먼저 가린 뒤 정리
            </p>
          </div>
          <div style="display:flex;align-items:center;gap:10px;font-size:20px;font-weight:700;color:#1B64DA">
            <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:{BLUE}"></span>
            무료 베타 · 상담사를 위한 기록 도구
          </div>
        </div>'''
        await shoot(browser, og, os.path.join(ROOT, "og-image.png"), 1200, 630)
        await browser.close()
    print("✓ icon.svg · icon-192 · icon-512 · maskable · apple-touch · og-image")


if __name__ == "__main__":
    asyncio.run(main())
