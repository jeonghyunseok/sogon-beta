#!/usr/bin/env python3
"""logo-shape-tests.py — 손으로 다듬은 말풍선 경로 비교(임시 실험용)"""
import asyncio
import os
import sys

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDIGO, DEEP, LIGHT = "#5B4BFF", "#3B2DC4", "#7B68FF"

PATHS = {
    "K1": (
        "M50 13C67.1 13 81 26.9 81 44C81 57 72.9 68.7 60.6 73.1C58 77.8 53.2 82 47.8 83.9"
        "C45.2 84.8 42.9 84.2 43.2 81.9C42.6 78.5 41 75.6 39.4 73.1C27.2 68.6 19 57 19 44"
        "C19 26.9 32.9 13 50 13Z"
    ),
    "K2": (
        "M50 13C67.1 13 81 26.9 81 44C81 57.5 72.4 69.3 59.6 73.4C56.4 77.3 51.9 81.4 47.4 83.2"
        "C44.9 84.2 42.6 83.6 42.9 81.3C42.3 77.9 40.7 75.2 39.9 73.3C26.6 68.9 19 57 19 44"
        "C19 26.9 32.9 13 50 13Z"
    ),
}


def face(cy=46.8, r=6.2, gap=13.0, smile_y=56.4, w=9.2, blush_y=54.9, blush_op=0.13):
    out = ""
    for cx in (50 - gap / 2, 50 + gap / 2):
        out += f'<path d="M{cx - r} {cy}a{r} {r} 0 1 0 {r*2} 0a{r} {r} 0 1 0 {-r*2} 0z" fill="{INDIGO}"/>'
        hr = r * 0.28
        out += f'<path d="M{cx - r*0.30 - hr} {cy - r*0.36}a{hr} {hr} 0 1 0 {hr*2} 0a{hr} {hr} 0 1 0 {-hr*2} 0z" fill="#FFFFFF"/>'
    for bx in (35.2, 64.8):
        out += f'<path d="M{bx - 3.7} {blush_y}a3.7 2 0 1 0 7.4 0a3.7 2 0 1 0 -7.4 0z" fill="{INDIGO}" opacity="{blush_op}"/>'
    out += (
        f'<path d="M{50 - w / 2} {smile_y}c{w * 0.16} {w * 0.30} {w * 0.34} {w * 0.30} {w / 2} 0'
        f'c{w * 0.16} {w * 0.30} {w * 0.34} {w * 0.30} {w / 2} 0" '
        f'fill="none" stroke="{INDIGO}" stroke-width="2.3" stroke-linecap="round"/>'
    )
    return out


def grad(gid):
    return (
        f'<linearGradient id="{gid}" x1="14" y1="6" x2="86" y2="96" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{LIGHT}"/><stop offset=".6" stop-color="{INDIGO}"/>'
        f'<stop offset="1" stop-color="{DEEP}"/></linearGradient>'
    )


def tile(size, path, radius=27, gid="g"):
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}">'
        f"<defs>{grad(gid)}</defs>"
        f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
        f'<path d="{path}" fill="#FFFFFF"/>{face()}</svg>'
    )


def mono(size, path):
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">'
        f'<path d="{path}" fill="none" stroke="{INDIGO}" stroke-width="7" stroke-linejoin="round"/>'
        f'{face()}</svg>'
    )


def build():
    rows = []
    for i, (name, p) in enumerate(PATHS.items()):
        cells = "".join(
            f'<div class="cell">{tile(s, p, max(16, round(s*0.26)), gid=f"g{i}{s}")}<div class="cap">{s}</div></div>'
            for s in (160, 96, 64, 40, 30, 24)
        )
        rows.append(
            f'<div class="row"><div class="big">{tile(220, p, gid=f"b{i}")}</div>'
            f'<div class="lock">{tile(44, p, 12, gid=f"l{i}")}'
            f'<span class="word"><b>소곤</b><i>SOGON</i></span></div>'
            f'<div class="meta"><b>{name}</b></div><div class="sizes">{cells}</div>'
            f'<div class="monocell">{mono(54, p)}<div class="cap">mono</div></div></div>'
        )
    return f'''<!doctype html><meta charset="utf-8"><body>
<style>
 body {{ margin:0; background:#fff; padding:24px 28px; width:1300px;
        font-family:Pretendard,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif; }}
 .row {{ display:flex; align-items:center; gap:24px; padding:14px 0; border-top:1px solid #EEF0F4; }}
 .meta {{ width:90px; font-size:12.5px; font-weight:600; }}
 .sizes {{ display:flex; align-items:flex-end; gap:15px; }}
 .cell {{ text-align:center; }}
 .cap {{ font-size:9px; color:#9BA3AF; margin-top:5px; }}
 .lock {{ display:flex; align-items:center; gap:9px; width:140px; }}
 .word b {{ display:block; font-size:19px; letter-spacing:-.04em; line-height:1.1; }}
 .word i {{ display:block; font-size:7px; letter-spacing:.22em; color:#9BA3AF; font-style:normal; font-weight:700; }}
 h1 {{ font-size:14px; margin:0 0 6px; }} p {{ font-size:11px; color:#6B7280; margin:0 0 12px; }}
</style>
<h1>소곤 로고 — 손으로 다듬은 경로</h1><p>꼬리 위치만 다르게.</p>
{''.join(rows)}</body>'''


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "shots-v099", "logo-shape-tests.png")
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        page = await b.new_page(viewport={"width": 1300, "height": 900}, device_scale_factor=2)
        await page.set_content(build())
        await page.wait_for_timeout(250)
        box = await page.evaluate("() => ({w: Math.ceil(Math.max(document.body.scrollWidth,1300)), h: Math.ceil(document.body.scrollHeight)})")
        await page.set_viewport_size({"width": box["w"], "height": box["h"]})
        await page.screenshot(path=out)
        await b.close()
    print("✓", os.path.relpath(out, ROOT))


asyncio.run(main())
