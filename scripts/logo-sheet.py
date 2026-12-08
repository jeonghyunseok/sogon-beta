#!/usr/bin/env python3
"""
logo-sheet.py — v0.9.8 심볼(말풍선 + 눈 두 개) 확인용 시트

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
BUBBLE = "M50 17c18.8 0 33 13.6 33 30.8 0 10.5-5.4 19.6-14.2 25-1.1 6.2.5 11.6 4.9 16.2-7.4-.3-13.3-2.6-17.6-6.9-1.9.3-3.9.4-6.1.4-18.8 0-33-13.6-33-30.8S31.2 17 50 17z"
EYE_CX = (44.25, 55.75)
EYE_CY = 47
EYE_RX = 5.6
EYE_RY = 6.6
INDIGO = "#5B4BFF"


def eyes(fill=INDIGO):
    return "".join(
        f'<path d="M{cx - EYE_RX} {EYE_CY}a{EYE_RX} {EYE_RY} 0 1 0 {EYE_RX * 2} 0a{EYE_RX} {EYE_RY} 0 1 0 {-EYE_RX * 2} 0z" fill="{fill}"/>'
        for cx in EYE_CX
    )


def grad(gid):
    return (
        f'<linearGradient id="{gid}" x1="14" y1="6" x2="86" y2="96" gradientUnits="userSpaceOnUse">'
        '<stop offset="0" stop-color="#7B68FF"/><stop offset=".6" stop-color="#5B4BFF"/>'
        '<stop offset="1" stop-color="#3B2DC4"/></linearGradient>'
    )


def tile(size, radius=27, scale=1.0, bg=None, gid="g"):
    tx = 50 - 50 * scale
    rect = f'<rect width="100" height="100" rx="{radius}" fill="{bg}"/>' if bg else f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
    defs = "" if bg else f"<defs>{grad(gid)}</defs>"
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">{defs}{rect}'
        f'<g transform="translate({tx} {tx}) scale({scale})"><path d="{BUBBLE}" fill="#FFFFFF"/>{eyes()}</g></svg>'
    )


def mono(size):
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">'
        f'<path d="{BUBBLE}" fill="none" stroke="{INDIGO}" stroke-width="7.2" stroke-linejoin="round"/>'
        f'{eyes()}</svg>'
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
  .word b {{ display:block; font-size:23px; font-weight:700; letter-spacing:-.045em; line-height:1.1; }}
  .word i {{ display:block; font-size:9px; font-weight:700; letter-spacing:.24em; color:#9BA3AF; margin-top:3px; font-style:normal; }}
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
<div class="note">말풍선 하나에 눈 두 개 — 흰 실루엣 안의 인디고 타원눈. 24px 헤더에서도 점으로 읽히고, 512px 아이콘에서도 정교합니다.</div>
</body>'''


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "shots-v098", "logo-sheet.png")
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        page = await b.new_page(viewport={"width": 1180, "height": 700}, device_scale_factor=2)
        await page.set_content(build_html())
        await page.wait_for_timeout(250)
        box = await page.evaluate("() => { const b = document.body; const r = b.getBoundingClientRect(); return { w: Math.ceil(Math.max(r.width, 1180)), h: Math.ceil(b.scrollHeight) }; }")
        await page.set_viewport_size({"width": box["w"], "height": box["h"]})
        await page.screenshot(path=out)
        await b.close()
    print(f"✓ {os.path.relpath(out, ROOT)}")


asyncio.run(main())
