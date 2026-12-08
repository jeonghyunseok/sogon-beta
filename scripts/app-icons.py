#!/usr/bin/env python3
"""
app-icons.py — v0.9.9 심볼(통통한 말풍선 + 둥근 눈 두 개 + 홍조·미소)로
앱 아이콘 · OG 카드 만들기

  icon.svg            (512, 둥근 모서리 118) — 원본 벡터
  icon-192/512.png    (둥근 모서리, 모서리 투명)
  icon-maskable-512   (안전 영역 안쪽, 꽉 찬 인디고 배경)
  apple-touch-icon    (180, 꽉 찬 정사각형)
  og-image.png        (1200×630 공유 카드)

  python3 scripts/app-icons.py

도형은 src/lib/mark.js 와 같은 좌표를 씁니다
(100 그리드 · 말풍선 실루엣 + 둥근 눈 두 개 + 하이라이트 + 홍조 + 미소).
"""
import asyncio
import os

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDIGO = "#5B4BFF"
INDIGO_DEEP = "#3B2DC4"
INDIGO_LIGHT = "#7B68FF"
WHITE = "#FFFFFF"

BUBBLE = (
    "M50 13C67.1 13 81 26.9 81 44C81 57 72.9 68.7 60.6 73.1C58 77.8 53.2 82 47.8 83.9"
    "C45.2 84.8 42.9 84.2 43.2 81.9C42.6 78.5 41 75.6 39.4 73.1C27.2 68.6 19 57 19 44"
    "C19 26.9 32.9 13 50 13Z"
)
# 눈 — src/lib/mark.js 의 EYES 와 같은 좌표
EYE_CX = (43, 57)
EYE_CY = 46.9
EYE_R = 6.1
GLINT = (-1.83, -2.2, 1.7)
BLUSH_CX = (34.6, 65.4)
BLUSH_CY = 55.3
BLUSH_RX, BLUSH_RY, BLUSH_OP = 3.7, 2.0, 0.13
SMILE = "M45.4 56.6c1.47 2.76 3.13 2.76 4.6 0c1.47 2.76 3.13 2.76 4.6 0"


def dot(cx, cy, r, fill, extra=""):
    return (
        f'<path {extra}d="M{cx - r:.2f} {cy - r:.2f}a{r} {r} 0 1 0 {r * 2:.2f} 0'
        f'a{r} {r} 0 1 0 {-r * 2:.2f} 0z" fill="{fill}"/>'
    )


def face(color=INDIGO, glint=True, blush=True, smile=True):
    out = ""
    for i, cx in enumerate(EYE_CX):
        out += dot(cx, EYE_CY, EYE_R, color, f'data-eye="{i}" ')
        if glint:
            out += dot(cx + GLINT[0], EYE_CY + GLINT[1], GLINT[2], WHITE)
    if blush:
        for cx in BLUSH_CX:
            out += (
                f'<path d="M{cx - BLUSH_RX} {BLUSH_CY - BLUSH_RY}a{BLUSH_RX} {BLUSH_RY} 0 1 0 '
                f'{BLUSH_RX * 2} 0a{BLUSH_RX} {BLUSH_RY} 0 1 0 {-BLUSH_RX * 2} 0z" '
                f'fill="{color}" opacity="{BLUSH_OP}"/>'
            )
    if smile:
        out += (
            f'<path d="{SMILE}" fill="none" stroke="{color}" stroke-width="2.3" stroke-linecap="round"/>'
        )
    return out


def gradient(gid, x1=12, y1=4, x2=88, y2=98):
    return (
        f'<linearGradient id="{gid}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{INDIGO_LIGHT}"/>'
        f'<stop offset="0.55" stop-color="{INDIGO}"/>'
        f'<stop offset="1" stop-color="{INDIGO_DEEP}"/></linearGradient>'
    )


def glyph(scale=1.0, color=WHITE):
    tx = 50 - 50 * scale
    ty = 50 - 50 * scale
    return (
        f'<g transform="translate({tx:.3f} {ty:.3f}) scale({scale})">'
        f'<path d="{BUBBLE}" fill="{color}"/>{face()}</g>'
    )


def mark_svg(size, radius=27, scale=1.0, tile=True, bg=None):
    gid = f"g{size}{int(radius)}{int(scale * 100)}{'b' if bg else ''}"
    tile_rect = (
        f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
        if tile and not bg
        else f'<rect width="100" height="100" rx="{radius}" fill="{bg}"/>' if bg else ""
    )
    defs = f"<defs>{gradient(gid)}</defs>" if tile and not bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="{size}" height="{size}">'
        f"{defs}{tile_rect}{glyph(scale)}</svg>"
    )


ICON_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" '
    'role="img" aria-label="소곤">'
    f"<defs>{gradient('sg')}</defs>"
    '<rect width="512" height="512" rx="118" fill="url(#sg)"/>'
    f'<g transform="scale(5.12)">{glyph(1.0)}</g>'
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
        mask = f'''<div style="width:512px;height:512px;background:{INDIGO};display:grid;place-items:center">
          {mark_svg(512, radius=0, scale=0.78)}
        </div>'''
        await shoot(browser, mask, os.path.join(ROOT, "icon-maskable-512.png"), 512, 512)
        # apple-touch — 정사각형, 투명 없음
        apple = f'''<div style="width:180px;height:180px;background:{INDIGO};display:grid;place-items:center">
          {mark_svg(180, radius=0, scale=0.86)}
        </div>'''
        await shoot(browser, apple, os.path.join(ROOT, "apple-touch-icon.png"), 180, 180)

        # OG 카드 — 퓨어 화이트 바탕 · 심볼 · 워드마크
        og = f'''<div style="width:1200px;height:630px;background:#FFFFFF;color:#111827;
            font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;
            padding:68px 80px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;
            position:relative;overflow:hidden">
          <div style="position:absolute;right:-150px;bottom:-170px;width:480px;height:480px;border-radius:50%;
            background:#F5F3FF"></div>
          <div style="display:flex;align-items:center;gap:16px">
            {mark_svg(62, radius=18)}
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
        </div>'''
        await shoot(browser, og, os.path.join(ROOT, "og-image.png"), 1200, 630)
        await browser.close()
    print("✓ icon.svg · icon-192 · icon-512 · maskable · apple-touch · og-image")


if __name__ == "__main__":
    asyncio.run(main())
