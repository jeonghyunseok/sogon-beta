#!/usr/bin/env python3
"""
logo-candidates.py — v0.9.9 로고 후보 시안 비교 시트

  python3 scripts/logo-candidates.py [출력경로]

여러 시안(말풍선 바디 × 눈/표정 조합)을 실제 Chromium 으로 렌더해
한 장에 담습니다. 512 타일 · 160 · 96 · 64 · 40 · 30 · 24px,
그리고 mono(파비콘) 버전까지 같이 놓고 눈으로 고릅니다.

도형은 100 그리드. 최종 확정 도형은 src/lib/mark.js · scripts/app-icons.py
와 같은 좌표를 씁니다.
"""
import asyncio
import math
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


# ── 둥근 실루엣 만들기 ──────────────────────────────────────────
def smooth_closed(points, tension=1.0):
    """Catmull-Rom → 닫힌 cubic Bézier. 점만 주면 매끈한 곡선이 됩니다."""
    n = len(points)
    d = [f"M{points[0][0]:.2f} {points[0][1]:.2f}"]
    for i in range(n):
        p0 = points[(i - 1) % n]
        p1 = points[i]
        p2 = points[(i + 1) % n]
        p3 = points[(i + 2) % n]
        c1 = (p1[0] + (p2[0] - p0[0]) / 6 * tension, p1[1] + (p2[1] - p0[1]) / 6 * tension)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6 * tension, p2[1] - (p3[1] - p1[1]) / 6 * tension)
        d.append(f"C{c1[0]:.2f} {c1[1]:.2f} {c2[0]:.2f} {c2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}")
    d.append("Z")
    return "".join(d)


def bubble(cx=50, cy=46, rx=32.5, ry=30.5, a1=64, a2=112, tail=1.0, plump=1.0):
    """둥근 말풍선 — 아래쪽에 부드러운 꼬리 하나.

    a1..a2 구간(아래쪽)만 꼬리로 바뀝니다. plump 는 위아래를 살짝 눌러
    쿠션처럼 보이게 하는 값입니다.
    """
    pts = []
    # 위에서 시계방향으로 a1 까지
    a = -90
    while a <= a1:
        r = math.radians(a)
        y = cy + ry * math.sin(r) * (plump if math.sin(r) > 0 else 1)
        pts.append((cx + rx * math.cos(r) * math.cos(math.radians(a)) ** 0, y))
        a += 5
    # 꼬리 — 바깥으로 살짝 나갔다가 둥글게 돌아옵니다
    p1 = pts[-1]
    tipx = cx + rx * 0.30
    tipy = cy + ry * (1.10 + 0.42 * tail)
    pts += [
        (p1[0] - rx * 0.10, p1[1] + ry * 0.10),
        (cx + rx * 0.55, cy + ry * (0.96 + 0.10 * tail)),
        (tipx + rx * 0.16, tipy - ry * 0.10),
        (tipx - rx * 0.10, tipy),
        (tipx - rx * 0.26, tipy - ry * 0.14),
        (cx + rx * 0.10, cy + ry * 1.00),
    ]
    # a2 부터 다시 위로
    b = a2
    while b <= 270:
        r = math.radians(b)
        pts.append((cx + rx * math.cos(r), cy + ry * math.sin(r) * (plump if math.sin(r) > 0 else 1)))
        b += 5
    # 중복점 제거
    out = [pts[0]]
    for p in pts[1:]:
        if abs(p[0] - out[-1][0]) > 0.01 or abs(p[1] - out[-1][1]) > 0.01:
            out.append(p)
    return smooth_closed(out)


# ── 눈·표정 ────────────────────────────────────────────────────
def oval_eyes(cx1, cx2, cy, rx, ry, color=INDIGO):
    def one(cx):
        return (
            f'<path d="M{cx - rx} {cy}a{rx} {ry} 0 1 0 {rx * 2} 0a{rx} {ry} 0 1 0 {-rx * 2} 0z" fill="{color}"/>'
        )
    return one(cx1) + one(cx2)


def round_eyes(cx1, cx2, cy, r, color=INDIGO, hi=None):
    out = ""
    for cx in (cx1, cx2):
        out += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}"/>'
        if hi:
            out += f'<circle cx="{cx - r * 0.30}" cy="{cy - r * 0.34}" r="{r * hi}" fill="#FFFFFF"/>'
    return out


def squircle_eyes(cx1, cx2, cy, s, color=INDIGO, hi=None):
    r = s * 0.42
    out = ""
    for cx in (cx1, cx2):
        out += (
            f'<rect x="{cx - s / 2}" y="{cy - s / 2}" width="{s}" height="{s}" rx="{r}" fill="{color}"/>'
        )
        if hi:
            out += f'<circle cx="{cx - s * 0.14}" cy="{cy - s * 0.16}" r="{s * hi}" fill="#FFFFFF"/>'
    return out


def smile(cy, w=9.5, color=INDIGO, sw=2.4):
    return (
        f'<path d="M{50 - w / 2} {cy}c{w * 0.16} {w * 0.30} {w * 0.34} {w * 0.30} {w / 2} 0'
        f'c{w * 0.16} {w * 0.30} {w * 0.34} {w * 0.30} {w / 2} 0" '
        f'fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round"/>'
    )


def blush(y, color=INDIGO, op=0.16):
    return (
        f'<ellipse cx="37.6" cy="{y}" rx="3.5" ry="2.1" fill="{color}" opacity="{op}"/>'
        f'<ellipse cx="62.4" cy="{y}" rx="3.5" ry="2.1" fill="{color}" opacity="{op}"/>'
    )


def happy_eyes(cx1, cx2, cy, w=9, color=INDIGO, sw=2.6):
    out = ""
    for cx in (cx1, cx2):
        out += (
            f'<path d="M{cx - w / 2} {cy + w * 0.16}c{w * 0.12} {-w * 0.34} {w * 0.38} {-w * 0.34} {w / 2} 0" '
            f'fill="none" stroke="{color}" stroke-width="{sw}" stroke-linecap="round"/>'
        )
    return out


# ── 시안 정의 ──────────────────────────────────────────────────
CANDS = []


def cand(name, bubble_path, face, note, tile_grad=True):
    CANDS.append({"name": name, "bubble": bubble_path, "face": face, "note": note})


# 1) v0.9.8 기준 — 지금 쓰는 도형
OLD_BUBBLE = (
    "M50 17c18.8 0 33 13.6 33 30.8 0 10.5-5.4 19.6-14.2 25-1.1 6.2.5 11.6 4.9 16.2"
    "-7.4-.3-13.3-2.6-17.6-6.9-1.9.3-3.9.4-6.1.4-18.8 0-33-13.6-33-30.8S31.2 17 50 17z"
)
cand("1 · v0.9.8 기준", OLD_BUBBLE, oval_eyes(44.25, 55.75, 47, 5.6, 6.6), "지금 도형 · 타원눈")

# 2) 통통 바디 + 낮춘 둥근 눈
B2 = bubble(rx=32.5, ry=30.5)
cand("2 · 통통 + 둥근 눈", B2, round_eyes(44.2, 55.8, 49, 5.6), "바디만 더 둥글게 · 눈 살짝 아래")

# 3) 통통 + 둥근 눈 + 하이라이트
cand("3 · 통통 + 눈 하이라이트", B2, round_eyes(44.2, 55.8, 49, 5.8, hi=0.30), "눈 속 점 하나")

# 4) 통통 + 하이라이트 + 홍조
cand("4 · + 홍조", B2, round_eyes(44.2, 55.8, 48.6, 5.8, hi=0.30) + blush(56.4), "볼에 은은한 홍조")

# 5) 통통 + 하이라이트 + 미소
cand("5 · + 미소", B2, round_eyes(44.2, 55.8, 48.2, 5.8, hi=0.30) + smile(57.4), "입꼬리 하나")

# 6) 통통 + 하이라이트 + 미소 + 홍조
cand("6 · + 미소 + 홍조", B2, round_eyes(44.2, 55.8, 48.0, 5.8, hi=0.30) + blush(56.2) + smile(57.6), "가장 표정이 많은 안")

# 7) 각진 눈(스쿼클) + 하이라이트
cand("7 · 스쿼클 눈", B2, squircle_eyes(44.0, 56.0, 48.6, 11.0, hi=0.24), "네모난 눈 · 또렷함")

# 8) 웃는 눈(아치)
cand("8 · 웃는 눈", B2, happy_eyes(43.8, 56.2, 48.0, 10.5) + smile(57.0), "감은 눈 · 웃는 표정")

# 9) 더 통통(가로로 넓은 쿠션) + 미소 + 홍조
B3 = bubble(rx=34, ry=29.5, plump=1.06)
cand("9 · 넓은 쿠션", B3, round_eyes(43.6, 56.4, 47.6, 5.9, hi=0.30) + blush(55.6) + smile(56.6), "가로로 넓고 납작")


def grad(gid):
    return (
        f'<linearGradient id="{gid}" x1="14" y1="6" x2="86" y2="96" gradientUnits="userSpaceOnUse">'
        f'<stop offset="0" stop-color="{INDIGO_LIGHT}"/><stop offset=".6" stop-color="{INDIGO}"/>'
        f'<stop offset="1" stop-color="{INDIGO_DEEP}"/></linearGradient>'
    )


def tile(size, c, radius=27):
    gid = f"g{id(c)}"
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}">'
        f"<defs>{grad(gid)}</defs>"
        f'<rect width="100" height="100" rx="{radius}" fill="url(#{gid})"/>'
        f'<path d="{c["bubble"]}" fill="#FFFFFF"/>{c["face"]}</svg>'
    )


def mono(size, c):
    return (
        f'<svg viewBox="0 0 100 100" width="{size}" height="{size}" fill="none">'
        f'<path d="{c["bubble"]}" fill="none" stroke="{INDIGO}" stroke-width="7" stroke-linejoin="round"/>'
        f'{c["face"]}</svg>'
    )


def build_html():
    rows = []
    for i, c in enumerate(CANDS):
        small = "".join(
            f'<div class="cell">{tile(s, c, radius=max(18, round(s * 0.26)))}<div class="cap">{s}</div></div>'
            for s in (160, 96, 64, 40, 30, 24)
        )
        rows.append(
            f'<div class="row"><div class="big">{tile(112, c)}</div>'
            f'<div class="mono">{mono(44, c)}<div class="cap">mono</div></div>'
            f'<div class="meta"><b>{c["name"]}</b><i>{c["note"]}</i></div>'
            f'<div class="sizes">{small}</div></div>'
        )
    return f'''<!doctype html><meta charset="utf-8"><body>
<style>
  body {{ margin:0; background:#FFFFFF; color:#111827; padding:26px 30px 30px; width:1240px;
         font-family:Pretendard,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif; }}
  h1 {{ font-size:15px; letter-spacing:-.02em; margin:0 0 4px; }}
  p {{ margin:0 0 16px; font-size:11px; color:#6B7280; }}
  .row {{ display:flex; align-items:center; gap:20px; padding:12px 0; border-top:1px solid #EEF0F4; }}
  .meta {{ width:190px; }}
  .meta b {{ display:block; font-size:12.5px; }}
  .meta i {{ display:block; font-size:10.5px; color:#9BA3AF; font-style:normal; margin-top:3px; }}
  .sizes {{ display:flex; align-items:flex-end; gap:16px; }}
  .cell {{ text-align:center; }}
  .cap {{ font-size:9px; color:#9BA3AF; margin-top:5px; }}
  .mono {{ text-align:center; }}
  .big {{ line-height:0; }}
</style>
<h1>소곤 로고 — v0.9.9 후보 9종</h1>
<p>위에서부터 시안. 작은 크기는 실제 표시 크기(160 · 96 · 64 · 40 · 30 · 24px)입니다.</p>
{''.join(rows)}
</body>'''


async def main():
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "shots-v099", "logo-sheet-candidates.png")
    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        page = await b.new_page(viewport={"width": 1240, "height": 900}, device_scale_factor=2)
        await page.set_content(build_html())
        await page.wait_for_timeout(250)
        box = await page.evaluate(
            "() => { const b = document.body; return { w: Math.ceil(Math.max(b.scrollWidth, 1240)), h: Math.ceil(b.scrollHeight) }; }"
        )
        await page.set_viewport_size({"width": box["w"], "height": box["h"]})
        await page.screenshot(path=out)
        await b.close()
    print(f"✓ {os.path.relpath(out, ROOT)}")


asyncio.run(main())
