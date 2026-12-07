#!/usr/bin/env python3
"""
brand-mark.py — 소곤 로고 마크(손그림 펜 스트로크) 생성 + 검수 시트

한 붓으로 그린 말풍선(삐뚤빼뚤한 테두리 + 꼬리) 안에 손그림 쉼표 하나.
수채 번짐 한 겹. 크기별·테마별로 어떻게 보이는지 시트로 확인합니다.

  python3 scripts/brand-mark.py            # 후보 시트
  python3 scripts/brand-mark.py final      # 최종 마크(icon.svg) 저장
"""
import math
import os
import random

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art-src", "marks")

PAPER = "#FDF8EF"
INK = "#23262F"
WARM = "#E4883C"


def noise(t, seed=0, amp=1.0):
    r = random.Random(seed)
    parts = [(r.uniform(1.3, 2.6), r.uniform(0, 6.28), r.uniform(0.55, 1.0)),
             (r.uniform(3.4, 6.0), r.uniform(0, 6.28), r.uniform(0.2, 0.4))]
    return amp * sum(a * math.sin(f * 2 * math.pi * t + p) for f, p, a in parts) / 1.42


def poly_path(pts):
    return "M" + " L".join(f"{x * 100:.2f} {y * 100:.2f}" for x, y in pts) + " Z"


def stroke_path(pts, widths):
    left, right = [], []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        x2, y2 = pts[min(i + 1, n - 1)]
        x1, y1 = pts[max(i - 1, 0)]
        dx, dy = x2 - x1, y2 - y1
        L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L, dx / L
        w = widths[i] / 2
        left.append((x + nx * w, y + ny * w))
        right.append((x - nx * w, y - ny * w))
    return poly_path(left + right[::-1])


def blob(cx, cy, rx, ry, seed=11, n=160, amp=0.055, rot=0.0, p=0.0):
    r = random.Random(seed)
    k = [(r.randint(2, 4), r.uniform(0, 6.28)) for _ in range(3)]
    pts = []
    for i in range(n):
        t = i / n * 2 * math.pi
        wob = sum(amp / (j + 1.6) * math.sin(f * t + ph) for j, (f, ph) in enumerate(k))
        x = rx * (1 + wob) * math.cos(t)
        y = ry * (1 + wob) * math.sin(t)
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return poly_path(pts)


def ellipse_points(cx, cy, rx, ry, rot, t0, t1, n, seed, wob=0.006):
    pts = []
    for i in range(n):
        t = i / (n - 1)
        a = t0 + (t1 - t0) * t
        jr = 1 + noise(t * 1.7 + 0.2, seed) * wob
        x = rx * jr * math.cos(a)
        y = ry * jr * math.sin(a)
        pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
    return pts


def bubble(rx=0.345, ry=0.315, w=0.082, rot_deg=-13, seed=1, gap_deg=14,
           tail_a=(142, 178), tail_tip=(0.145, 0.905), tail_w=0.075,
           comma_pos=(0.545, 0.435), comma_r=0.056, wash=True, thick_low=0.62,
           tile=True):
    rot = math.radians(rot_deg)
    cx, cy = 0.5, 0.455

    t0 = math.radians(-100)
    t1 = t0 + (2 * math.pi - math.radians(gap_deg))
    pts = ellipse_points(cx, cy, rx, ry, rot, t0, t1, 420, seed)
    widths = []
    n = len(pts)
    for i in range(n):
        t = i / (n - 1)
        a = t0 + (t1 - t0) * t
        # 아래쪽·오른쪽이 두껍고 위쪽이 얇게 (브러시 압력)
        press = 0.78 + 0.32 * (0.5 + 0.5 * math.sin(a - math.pi / 2))
        press *= 1 - 0.45 * (0.5 + 0.5 * math.cos(a * 2 + 1.2))
        edge = min(1.0, (t / 0.06)) * min(1.0, ((1 - t) / 0.05))
        widths.append(w * press * (0.25 + 0.75 * edge) * thick_low / 0.62)
    ring_d = stroke_path(pts, widths)

    # 꼬리 — 테두리 두 점에서 시작해 뾰족하게 빠짐
    a1, a2 = math.radians(tail_a[0]), math.radians(tail_a[1])
    p1 = (cx + rx * math.cos(a1) * math.cos(rot) - ry * math.sin(a1) * math.sin(rot),
          cy + rx * math.cos(a1) * math.sin(rot) + ry * math.sin(a1) * math.cos(rot))
    p2 = (cx + rx * math.cos(a2) * math.cos(rot) - ry * math.sin(a2) * math.sin(rot),
          cy + rx * math.cos(a2) * math.sin(rot) + ry * math.sin(a2) * math.cos(rot))
    tip = tail_tip
    # 꼬리 외곽: p1 → (곡선) → tip → (곡선) → p2
    def curve(p_from, p_to, bow, n=40):
        out = []
        dx, dy = p_to[0] - p_from[0], p_to[1] - p_from[1]
        px, py = -dy, dx
        for i in range(n + 1):
            t = i / n
            b = bow * math.sin(math.pi * t)
            out.append((p_from[0] + dx * t + px * b, p_from[1] + dy * t + py * b))
        return out
    tail_pts = curve(p1, tip, 0.055) + curve(tip, p2, -0.02)[1:]
    tail_d = poly_path(tail_pts)

    # 쉼표 — 머리(원) + 아래로 흐르는 꼬리
    hx, hy = comma_pos
    head = blob(hx, hy, comma_r, comma_r * 0.94, seed=seed + 3, amp=0.03)
    tailfill = []
    ang = math.radians(-118)
    length = comma_r * 2.0
    for i in range(30):
        t = i / 29
        rr = comma_r * (1.02 - 1.0 * t)
        a = ang + 0.9 * t
        tailfill.append((hx + rr * math.cos(a) * 1.05, hy + rr * math.sin(a) * 1.05 + length * 0.42 * t))
    comma_d = head

    defs = (
        '<defs>'
        '<filter id="wf" x="-40%" y="-40%" width="180%" height="180%">'
        '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="9"/>'
        '<feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>'
        '<radialGradient id="pg" cx="30%" cy="12%" r="96%">'
        '<stop offset="0" stop-color="#FFFDF8"/><stop offset="1" stop-color="#FAF2E3"/></radialGradient>'
        '</defs>'
    )
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="512" height="512" role="img" aria-label="소곤 — 상담 축어록">']
    out.append(defs)
    if tile:
        out.append('<rect width="100" height="100" rx="26" fill="url(#pg)"/>')
    if wash:
        out.append(f'<path d="{blob(cx - 0.045, cy + 0.03, rx * 0.92, ry * 0.9, seed=seed + 21, amp=0.09)}" '
                   f'fill="{WARM}" opacity="0.16" filter="url(#wf)"/>')
        out.append(f'<path d="{blob(cx + 0.02, cy + 0.09, rx * 0.72, ry * 0.55, seed=seed + 33, amp=0.12)}" '
                   f'fill="{WARM}" opacity="0.14" filter="url(#wf)"/>')
    out.append(f'<path d="{tail_d}" fill="{INK}"/>')
    out.append(f'<path d="{ring_d}" fill="{INK}"/>')
    out.append(f'<path d="{comma_d}" fill="{INK}"/>')
    out.append(f'<path d="M{(hx - comma_r * 0.55) * 100:.1f} {(hy + comma_r * 0.55) * 100:.1f} '
               f'q{comma_r * 0.35 * 100:.1f} {comma_r * 1.0 * 100:.1f} {-comma_r * 0.15 * 100:.1f} {comma_r * 1.35 * 100:.1f}" '
               f'stroke="{INK}" stroke-width="{comma_r * 0.72 * 100:.1f}" stroke-linecap="round" fill="none"/>')
    out.append("</svg>")
    return "\n".join(out)


VARIANTS = {
    "v1": dict(),
    "v2": dict(rx=0.355, ry=0.300, w=0.070, rot_deg=-6, gap_deg=10, tail_a=(150, 186), tail_tip=(0.185, 0.885)),
    "v3": dict(rx=0.335, ry=0.320, w=0.095, rot_deg=-20, gap_deg=18, tail_a=(136, 172), tail_tip=(0.135, 0.915), comma_r=0.062),
    "v4": dict(rx=0.360, ry=0.310, w=0.078, rot_deg=-10, gap_deg=12, tail_a=(146, 182), tail_tip=(0.165, 0.9), comma_pos=(0.53, 0.44), comma_r=0.05),
}


def sheet():
    os.makedirs(OUT, exist_ok=True)
    rows = []
    for name, kw in VARIANTS.items():
        svg = bubble(**kw)
        with open(os.path.join(OUT, name + ".svg"), "w", encoding="utf-8") as fp:
            fp.write(svg)
        flat = bubble(tile=False, **kw)
        rows.append(f"""<figure>
          <div class="big">{svg}</div>
          <div class="mid">{svg}<span class="w">소곤</span><span class="w2">SOGON</span></div>
          <div class="small">{svg}{svg}{svg}{flat}</div>
          <figcaption>{name}</figcaption></figure>""")
    html = f"""<!doctype html><html><head><meta charset="utf-8"><style>
      body{{margin:0;background:#F2F4F6;font-family:'Noto Sans CJK KR',sans-serif;padding:26px}}
      .grid{{display:grid;grid-template-columns:repeat(2,1fr);gap:20px}}
      figure{{margin:0;background:#fff;border-radius:22px;padding:20px;box-shadow:0 2px 10px rgba(15,23,42,.06)}}
      .big svg{{width:190px;height:190px;border-radius:26px}}
      .mid{{display:flex;align-items:center;gap:10px;margin-top:14px}}
      .mid svg{{width:38px;height:38px;border-radius:10px}}
      .w{{font-size:20px;font-weight:700;letter-spacing:-.02em}}
      .w2{{font-size:10px;letter-spacing:.22em;color:#8B95A1;font-weight:600}}
      .small{{display:flex;align-items:center;gap:12px;margin-top:12px}}
      .small svg{{width:32px;height:32px;border-radius:8px}}
      .small svg:nth-child(2){{width:22px;height:22px;border-radius:6px}}
      .small svg:nth-child(3){{width:16px;height:16px;border-radius:4px}}
      .small svg:nth-child(4){{width:28px;height:28px}}
      figcaption{{margin-top:10px;font-size:12px;color:#8B95A1;letter-spacing:.04em}}
      .dark{{background:#15181E;color:#EDEFF3}}
    </style></head><body><div class="grid">{''.join(rows)}</div></body></html>"""
    with open(os.path.join(OUT, "sheet.html"), "w", encoding="utf-8") as fp:
        fp.write(html)
    print(f"✓ 후보 {len(VARIANTS)}종 → {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    sheet()
