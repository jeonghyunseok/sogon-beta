#!/usr/bin/env python3
"""
logo-sheet.py — v0.9.9 심볼(통통한 말풍선 + 둥근 눈 두 개) 확인용 시트

  python3 scripts/logo-sheet.py [출력경로]

  24 · 30 · 40 · 64 · 96 · 160px 타일, 512 앱 아이콘, maskable,
  헤더 락업(마크 + 워드마크), 단색(mono) 파비콘까지 한 장에 담습니다.
  도형 좌표는 src/lib/mark.js · scripts/app-icons.py 와 같습니다.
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
BUBBLE = (
    "M50 13C67.1 13 81 26.9 81 44C81 57 72.9 68.7 60.6 73.1C58 77.8 53.2 82 47.8 83.9"
    "C45.2 84.8 42.9 84.2 43.2 81.9C42.6 78.5 41 75.6 39.4 73.1C27.2 68.6 19 57 19 44"
    "C19 26.9 32.9 13 50 13Z"
)
EYE_CX = (43, 57)
EYE_CY = 46.9
EYE_R = 6.1
GLINT = (-1.83, -2.2, 1.7)
BLUSH_CX = (34.6, 65.4)
BLUSH_CY = 55.3
BLUSH_RX, BLUSH_RY, BLUSH_OP = 3.7, 2.0, 0.13
SMILE = "M45.4 56.6c1.47 2.76 3.13 2.76 4.6 0c1.47 2.76 3.13 2.76 4.6 0"
INDIGO = "#5B4BFF"


def dot(cx, cy, r, fill):
    return (
        f'<path d="M{cx - r:.2f} {cy - r:.2f}a{r} {r} 0 1 0 {r * 2:.2f} 0'
        f'a{r} {r} 0 1 0 {-r * 2:.2f} 0z" fill="{fill}"/>'
    )


def face(color=INDIGO, glint=True, blush=True, smile=True):
    out = ""
    for cx in EYE_CX:
        out += dot(cx, EYE_CY, EYE_R, color)
        if glint:
            out += dot(cx + GLINT[0], EYE_CY + GLINT[1], GLINT[2], "#FFFFFF")
    if blush:
        for cx in BLUSH_CX:
            out += (
                f'<path d="M{cx - BLUSH_RX} {BLUSH_CY - BLUSH_RY}a{BLUSH_RX} {BLUSH_RY} 0 1 0 '
                f'{BLUSH_RX * 2} 0a{BLUSH_RX} {BLUSH_RY} 0 1 0 {-BLUSH_RX * 2} 0z" '
                f'fill="{color}" opacity="{BLUSH_OP}"/>'
            )
    if smile:
        out += f'<path d="{SMILE}" fill="none" stroke="{color}" stroke-width="2.3" stroke-linecap="round"/>'
    return out


def grad(gid):
    return (
        f'<linearGradient id="{gid}" x1="14" y1="6" x2="86" y2="96" gradientUnits="userSpaceOnUse">'
        '<stop offset="0" stop-color="#7B68FF"/><stop offset=".6" stop-color="#5B4BFF"/>'
        '<stop offset="1" stop-color="#3B2DC4"/></linearGradient>'
    )


def tile(size, radius=27, scale=1.0, bg=None, gid="g"):
    tx = 50 - 50 * scale
    rect = (
        f'<rect width="100" height="100" rx="{radius}" fill="{bg}"/>'
        if bg
        else f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
    )
    defs = "" if bg else f"<defs>{grad(gid)}</defs>"
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">{defs}{rect}'
        f'<g transform="translate({tx} {tx}) scale({scale})"><path d="{BUBBLE}" fill="#FFFFFF"/>{face()}</g></svg>'
    )


def mono(size):
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">'
        f'<path d="{BUBBLE}" fill="none" stroke="{INDIGO}" stroke-width="7" stroke-linejoin="round"/>'
        f'{face(glint=False)}</svg>'
    )


def build_html():
    small = "".join(
        f'<div class="cell"><div class="row">{tile(s, gid=f"t{s}")}</div><div class="cap">{s}</div></div>'
        for s in (24, 30, 40, 64, 96, 160)
    )
    return f'''<!doctype html><meta charset="utf-8"><body>
<style>
  body {{ margin:0; background:#FFFFFF; color:#111827; padding:28px 32px; width:1180px;
         font-family:Pretendard,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif; }}
  .head {{ display:flex; align-items:center; gap:12px; }}
  .word b {{ display:block; font-size:23px; font-weight:800; letter-spacing:-.045em; line-height:1.1; }}
  .word i {{ display:block; font-size:9px; font-weight:800; letter-spacing:.24em; color:#9BA3AF; margin-top:3px; font-style:normal; }}
  .right {{ margin-left:auto; display:flex; gap:20px; align-items:flex-start; }}
  .cell {{ display:inline-block; text-align:center; vertical-align:bottom; margin-right:22px; }}
  .cap {{ font-size:10px; color:#6B7280; margin-top:6px; }}
  hr {{ border:0; border-top:1px solid #E6E8EC; margin:22px 0 20px; }}
  .note {{ margin-top:10px; font-size:11px; color:#6B7280; }}
  .lab {{ font-size:10px; color:#6B7280; margin-top:6px; }}
</style>
<div class="head">
  {tile(56, gid="head")}
  <div class="word"><b>소곤</b><i>SOGON</i></div>
  <div class="right">
    <div style="text-align:center">{tile(112, gid="app")}<div class="lab">앱 아이콘 512</div></div>
    <div style="text-align:center">{tile(112, radius=0, scale=0.78, bg=INDIGO, gid="mask")}<div class="lab">maskable</div></div>
    <div style="text-align:center">{mono(56)}<div class="lab">mono · 파비콘</div></div>
  </div>
</div>
<hr>
<div style="white-space:nowrap">{small}</div>
<div class="note">통통한 말풍선 하나에 둥근 눈 두 개 — 눈 속 하이라이트와 옅은 홍조·미소. 24px 헤더에서도 두 점으로 읽히고, 512px 아이콘에서는 표정이 살아 있습니다.</div>
</body>'''


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "shots-v099", "logo-sheet.png")
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        page = await b.new_page(viewport={"width": 1180, "height": 700}, device_scale_factor=2)
        await page.set_content(build_html())
        await page.wait_for_timeout(250)
        box = await page.evaluate(
            "() => { const b = document.body; const r = b.getBoundingClientRect(); return { w: Math.ceil(Math.max(r.width, 1180)), h: Math.ceil(b.scrollHeight) }; }"
        )
        await page.set_viewport_size({"width": box["w"], "height": box["h"]})
        await page.screenshot(path=out)
        await b.close()
    print(f"✓ {os.path.relpath(out, ROOT)}")


asyncio.run(main())
