#!/usr/bin/env python3
"""mark-vector-v0912.py — v0.9.12 캐릭터의 벡터판(icon.svg · 앱 헤더 마크)

3D 클레이 일러스트(candG2)의 형태·색을 그대로 옮긴 벡터 캐릭터입니다.
   · 밝은 크림 타일 위 따뜻한 살구색 '말풍선 인형'
   · 크림색 얼굴 + 큰 순한 눈 두 개 + 볼터치 · 입은 없음
   · 왼쪽 아래 짧은 꼬리 — '소곤소곤' 말풍선이라는 뜻

  python3 scripts/mark-vector-v0912.py

결과: icon.svg (512 뷰박스) · shots-v0912/mark-vector-512.png
mark.js 의 마크는 이 파일이 만든 도형 좌표를 그대로 씁니다.
"""
import asyncio
import os

from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = HERE
SHOTS = os.path.join(ROOT, "shots-v0912")

# ── 색 ─────────────────────────────────────────────────────────────
CREAM_TOP = "#FFF8EE"
CREAM_BOT = "#FFE8CB"
BODY_LIGHT = "#FFC58E"
BODY_MID = "#FFAE73"
BODY_DARK = "#F79457"
FACE_LIGHT = "#FFFDF6"
FACE_DARK = "#FFEFD9"
EYE = "#4A3020"
EYE_DEEP = "#39241A"
BLUSH = "#FFA98F"

# 몸통은 원 + 짧은 꼬리(둥근 캡슐)의 합집합입니다. 같은 그라디언트라 이음매가 보이지 않습니다.
BODY_RECT = (156, 136, 844, 784, 306)   # x0, y0, x1, y1, r — 둥근 사각 말풍선 몸통
TAIL = ((356, 636), (248, 744), 96)    # 시작, 끝, 굵기
FACE = (522, 448, 188, 162)            # cx, cy, rx, ry


def svg(size=512, tile=True, radius=230):
    """캐릭터 SVG 문자열. 좌표계는 1000 그리드."""
    gid = "g1"
    tile_svg = (
        f'<defs>'
        f'<linearGradient id="{gid}" x1="0" y1="0" x2="0" y2="1000" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{CREAM_TOP}"/><stop offset="1" stop-color="{CREAM_BOT}"/>'
        f'</linearGradient>'
        f'<linearGradient id="body" x1="300" y1="180" x2="760" y2="800" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{BODY_LIGHT}"/><stop offset="0.55" stop-color="{BODY_MID}"/>'
        f'<stop offset="1" stop-color="{BODY_DARK}"/></linearGradient>'
        f'<linearGradient id="face" x1="520" y1="305" x2="520" y2="665" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{FACE_LIGHT}"/><stop offset="1" stop-color="{FACE_DARK}"/></linearGradient>'
        f'<radialGradient id="glow" cx="0.5" cy="0.42" r="0.5">'
        f'<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.75"/>'
        f'<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>'
        f'</radialGradient>'
        f'</defs>'
    ) if tile else (
        '<defs>'
        '<linearGradient id="body" x1="300" y1="180" x2="760" y2="800" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{BODY_LIGHT}"/><stop offset="0.55" stop-color="{BODY_MID}"/>'
        f'<stop offset="1" stop-color="{BODY_DARK}"/></linearGradient>'
        '<linearGradient id="face" x1="520" y1="305" x2="520" y2="665" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{FACE_LIGHT}"/><stop offset="1" stop-color="{FACE_DARK}"/></linearGradient>'
        '</defs>'
    )

    tile_rect = (
        f'<rect width="1000" height="1000" rx="{radius}" fill="url(#{gid})"/>'
        f'<ellipse cx="500" cy="430" rx="470" ry="380" fill="url(#glow)"/>'
    ) if tile else ""

    # 바닥 그림자 — 인형이 살짝 떠 보이게
    shadow = (
        '<ellipse cx="524" cy="806" rx="238" ry="30" fill="#E8A467" opacity="0.20"/>'
    ) if tile else ""
    (ax, ay), (bx, by), tw = TAIL
    tail_svg = (
        f'<path d="M{ax} {ay}L{bx} {by}" stroke="url(#body)" stroke-width="{tw}" '
        'stroke-linecap="round" fill="none"/>'
    )

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000" width="{size}" height="{size}">'
        + tile_svg + tile_rect + shadow
        + '<g transform="translate(500 500) scale(0.88) translate(-500 -500)">'
        + tail_svg
        + f'<rect x="{BODY_RECT[0]}" y="{BODY_RECT[1]}" width="{BODY_RECT[2]-BODY_RECT[0]}" height="{BODY_RECT[3]-BODY_RECT[1]}" rx="{BODY_RECT[4]}" fill="url(#body)"/>'
        # 몸통 위쪽 부드러운 하이라이트
        + '<ellipse cx="420" cy="262" rx="230" ry="132" fill="#FFFFFF" opacity="0.10" transform="rotate(-18 420 262)"/>'
        + f'<ellipse cx="{FACE[0]}" cy="{FACE[1]}" rx="{FACE[2]}" ry="{FACE[3]}" fill="url(#face)"/>'
        # 볼터치
        + f'<ellipse cx="372" cy="550" rx="52" ry="32" fill="{BLUSH}" opacity="0.5"/>'
        + f'<ellipse cx="676" cy="546" rx="52" ry="32" fill="{BLUSH}" opacity="0.5"/>'
        # 눈 — 크고 순한 타원, 입 없음
        + f'<ellipse cx="432" cy="468" rx="46" ry="61" fill="{EYE}"/>'
        + f'<ellipse cx="618" cy="468" rx="46" ry="61" fill="{EYE}"/>'
        + '<ellipse cx="418" cy="447" rx="15" ry="18" fill="#FFFFFF" opacity="0.95"/>'
        + '<ellipse cx="604" cy="447" rx="15" ry="18" fill="#FFFFFF" opacity="0.95"/>'
        + f'<ellipse cx="442" cy="490" rx="20" ry="22" fill="{EYE_DEEP}" opacity="0.40"/>'
        + f'<ellipse cx="628" cy="490" rx="20" ry="22" fill="{EYE_DEEP}" opacity="0.40"/>'
        + '</g></svg>'
    )


async def render(svg_text, out, size=512, bg=None):
    libs = os.path.abspath(os.path.join(ROOT, "..", "..", ".sys", "libs", "usr", " lib", "x86_64-linux-gnu").replace(" ", ""))
    if os.path.isdir(libs):
        os.environ["LD_LIBRARY_PATH"] = libs + ":" + libs + "/nss"
    from playwright.async_api import async_playwright
    tmp = os.path.join(SHOTS, "_mark.html")
    with open(tmp, "w", encoding="utf-8") as fp:
        fp.write(f'<!doctype html><html><body style="margin:0;background:{bg or "transparent"}">'
                 f'<div style="width:{size}px;height:{size}px">{svg_text.replace(f"width=\"512\" height=\"512\"", f"width=\"{size}\" height=\"{size}\"")}</div>'
                 "</body></html>")
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        p = await b.new_page(viewport={"width": size, "height": size}, device_scale_factor=2)
        await p.goto("file://" + tmp)
        await p.screenshot(path=out, omit_background=(bg is None))
        await b.close()


def main():
    os.makedirs(SHOTS, exist_ok=True)
    doc = svg(512)
    with open(os.path.join(ROOT, "icon.svg"), "w", encoding="utf-8") as fp:
        fp.write(doc)
    asyncio.run(render(doc, os.path.join(SHOTS, "mark-vector-512.png"), 512))
    print("saved icon.svg ·", os.path.join(SHOTS, "mark-vector-512.png"))


if __name__ == "__main__":
    main()
