#!/usr/bin/env python3
"""
app-icons.py — v0.9.10 심볼(웃는 말풍선 + 작은 말풍선)로
앱 아이콘 · 파비콘 · OG 카드 만들기

  icon.svg              (512, 둥근 모서리 118) — 원본 벡터
  icon-192/512.png      (둥근 모서리, 모서리 투명)
  icon-maskable-512.png (안전 영역 안쪽, 꽉 찬 인디고 배경)
  apple-touch-icon.png  (180, 꽉 찬 정사각형)
  favicon-32.png · favicon-16.png
  og-image.png          (1200×630 공유 카드)

  python3 scripts/app-icons.py

도형은 src/lib/mark.js 와 같은 좌표를 씁니다
(100 그리드 · 말풍선 실루엣 + 작은 말풍선 + 점눈 두 개 + 미소).
"""
import asyncio
import os
import sys

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDIGO = "#5B4BFF"
INDIGO_DEEP = "#3B2DC4"
INDIGO_LIGHT = "#7B68FF"
CREAM = "#FFF7EC"
PEACH = "#FFD2BC"
INK = "#3B2DC4"

BUBBLE = (
    "M34 26H60A23 23 0 0 1 83 49V51A23 23 0 0 1 60 74H45"
    "L36.5 83.2C34.6 85.2 31.6 84.2 31.9 81.6L33 74H34A23 23 0 0 1 11 51V49A23 23 0 0 1 34 26Z"
)
SMALL = (78, 22, 9.6)
EYES = (39, 46, 55, 46, 3.7)
SMILE = "M42.9 56.6c1.5 3.3 6.7 3.3 8.2 0"


def dot(cx, cy, r, fill, extra=""):
    return (
        f'<path {extra}d="M{cx - r:.2f} {cy - r:.2f}a{r} {r} 0 1 0 {r * 2:.2f} 0'
        f'a{r} {r} 0 1 0 {-r * 2:.2f} 0z" fill="{fill}"/>'
    )


def face(mono=False, color=None):
    ink = color or (INK if not mono else "currentColor")
    cx1, cy, cx2, _, r = EYES
    out = dot(cx1, cy, r, ink) + dot(cx2, cy, r, ink)
    out += f'<path d="{SMILE}" fill="none" stroke="{ink}" stroke-width="3.1" stroke-linecap="round"/>'
    return out


def gradient(gid, x1=12, y1=4, x2=86, y2=98):
    return (
        f'<linearGradient id="{gid}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{INDIGO_LIGHT}"/>'
        f'<stop offset="0.55" stop-color="{INDIGO}"/>'
        f'<stop offset="1" stop-color="{INDIGO_DEEP}"/></linearGradient>'
    )


def small_bubble(color=PEACH):
    cx, cy, r = SMALL
    return f'<path d="M{cx} {cy - r}A{r} {r} 0 1 1 {cx} {cy + r}A{r} {r} 0 1 1 {cx} {cy - r}Z" fill="{color}"/>'


def glyph(scale=1.0, mono=False):
    tx = 50 - 50 * scale
    ty = 50 - 50 * scale
    if mono:
        inner = (
            f'<path d="{BUBBLE}" fill="none" stroke="currentColor" stroke-width="6.6" stroke-linejoin="round"/>'
            + dot(*SMALL, "none", 'stroke="currentColor" stroke-width="4" ')
            + face(mono=True)
        )
    else:
        inner = small_bubble() + f'<path d="{BUBBLE}" fill="{CREAM}"/>' + face()
    return f'<g transform="translate({tx + 100 * scale * 0.03:.3f} {ty + 100 * scale * 0.03:.3f}) scale({scale * 0.94:.3f})">{inner}</g>'


def mark_svg(size, radius=26, scale=1.0, tile=True, bg=None):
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
    await page.wait_for_timeout(150)
    await page.screenshot(path=path, omit_background=transparent)
    await page.close()


async def main():
    with open(os.path.join(ROOT, "icon.svg"), "w", encoding="utf-8") as fp:
        fp.write(ICON_SVG + "\n")

    async with async_playwright() as p:
        browser = await p.chromium.launch()
        # 둥근 모서리 아이콘 — 모서리는 투명
        for px in (192, 512):
            await shoot(
                browser,
                mark_svg(px, radius=26),
                os.path.join(ROOT, f"icon-{px}.png"),
                px,
                px,
                transparent=True,
            )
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
        # 파비콘 32 · 16 — 작은 크기는 선을 조금 굵게(단색 타일)
        for px in (32, 16):
            await shoot(
                browser,
                mark_svg(px, radius=24, scale=1.0),
                os.path.join(ROOT, f"favicon-{px}.png"),
                px,
                px,
                transparent=False,
            )

        # OG 카드 — 퓨어 화이트 바탕 · 심볼 · 워드마크
        og = f'''<div style="width:1200px;height:630px;background:#FFFFFF;color:#111827;
            font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Pretendard','Noto Sans KR',sans-serif;
            padding:68px 80px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;
            position:relative;overflow:hidden">
          <div style="position:absolute;right:-150px;bottom:-170px;width:480px;height:480px;border-radius:50%;
            background:#F5F3FF"></div>
          <div style="display:flex;align-items:center;gap:16px">
            {mark_svg(62, radius=16)}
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
    print("✓ icon.svg · icon-192 · icon-512 · maskable · apple-touch · favicon 32/16 · og-image")


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
