#!/usr/bin/env python3
"""
sogon_marks.py — 소곤 v0.9.11 하프톤 캐릭터의 단일 원본(도형 · 망점 · 얼굴)

  python3 scripts/sogon_marks.py            # src/lib/mark.js 를 다시 씁니다

같은 좌표(1000 그리드)를 icon.svg · PNG 아이콘 · mark.js 가 함께 씁니다.
망점은 '점 지름 = 격자 간격 × √(먹 농도)' 로 계산합니다(실제 인쇄 망점과 같은 규칙).
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import halftone as H  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ── 도형 (1000 그리드) ────────────────────────────────────────────────
BODY = "M500 150C700 150 850 300 850 500C850 700 700 830 500 830C300 830 150 700 150 500C150 300 300 150 500 150Z"
TAIL = "M286 712L226 892Q216 916 244 918Q258 919 268 904L454 712Z"
EYES = ((392, 432, 46), (608, 432, 46))
SMILE = "M446 512C468 552 532 552 554 512"
ACCENT = (812, 186, 76)

INK = "#2A1F9E"
CREAM = "#FFF7EC"
PEACH = "#FFD2BC"
GRAD_STOPS = (("0", "#5B4BFF"), ("0.5", "#3B2DC4"), ("1", "#2A1F9E"))

MODES = {
    #            격자 간격   테두리 물림  눈 반지름  미소 두께  얼굴 비움(반경,강도)  임계
    "full":    dict(pitch=19,  erode=10, eye=46, smile=32, keep=(0.31, 0.94), threshold=0.05),
    "mid":     dict(pitch=30,  erode=6,  eye=50, smile=36, keep=(0.33, 0.96), threshold=0.06),
    "compact": dict(pitch=80,  erode=0,  eye=62, smile=46, keep=(0.38, 1.00), threshold=0.10),
    "tiny":    dict(pitch=105, erode=0,  eye=84, smile=64, keep=(0.46, 1.00), threshold=0.18),
    # mark.js — 헤더(36~48px)
    "mark":    dict(pitch=58,  erode=8,  eye=46, smile=32, keep=(0.31, 0.94), threshold=0.05),
    "markS":   dict(pitch=104, erode=0,  eye=62, smile=44, keep=(0.38, 1.00), threshold=0.10),
}

_cache = {}


def _mask():
    if "m" not in _cache:
        _cache["m"] = H.masks({"body": [BODY, TAIL]}, 1000, ss=1)["body"]
    return _cache["m"]


def _density(mode):
    key = "d" + mode
    if key in _cache:
        return _cache[key]
    p = MODES[mode]
    m = _mask()
    f = H.smoothstep(0.28, 1.02, H.linear_field(m.shape, 0.55, 0.45))
    d = np.clip(0.02 + 0.98 * f, 0, 1)
    d = d * H.blush_keepout(m.shape, 0.5, 0.50, p["keep"][0], p["keep"][1])
    _cache[key] = d
    return d


def dot_list(mode="full"):
    """[(x, y, r)] — 1000 그리드."""
    key = "dots" + mode
    if key in _cache:
        return _cache[key]
    p = MODES[mode]
    m = _mask()
    d = _density(mode)
    gate = H.erode_mask(m, p["erode"]) if p["erode"] else m
    pitch = p["pitch"]
    step = pitch
    a = np.radians(15)
    ca, sa = np.cos(a), np.sin(a)
    diag = int(1000 / step * 1.5) + 2
    dots = []
    for j in range(-diag, diag):
        for i in range(-diag, diag):
            u = i * step + (step * 0.5 if j % 2 else 0.0)
            v = j * step
            x = u * ca - v * sa + 500
            y = u * sa + v * ca + 500
            if not (0 <= x < 999 and 0 <= y < 999):
                continue
            ix, iy = int(x), int(y)
            if gate[iy, ix] < 0.55:
                continue
            dens = float(d[iy, ix])
            if dens < p["threshold"]:
                continue
            r = pitch * 0.78 * np.sqrt(min(dens, 1.0))
            if r <= pitch * 0.055:
                continue
            dots.append((round(x, 1), round(y, 1), round(r, 2)))
    _cache[key] = dots
    return dots


def dots_path(mode="full", fill=INK):
    parts = []
    for x, y, r in dot_list(mode):
        parts.append(f"M{x - r:.1f} {y - r:.1f}a{r:.2f} {r:.2f} 0 1 0 {r * 2:.2f} 0a{r:.2f} {r:.2f} 0 1 0 {-r * 2:.2f} 0z")
    return f'<path d="{"".join(parts)}" fill="{fill}"/>'


def gradient_markup(gid="sgTile"):
    stops = "".join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in GRAD_STOPS)
    return (f'<linearGradient id="{gid}" x1="120" y1="40" x2="860" y2="980" '
            f'gradientUnits="userSpaceOnUse">{stops}</linearGradient>')


def face_markup(mode="full", ink=INK):
    p = MODES[mode]
    out = "".join(H.path_dot(cx, cy, p["eye"], ink, 'data-eye="i" ') for cx, cy, _ in EYES)
    if p["smile"]:
        out += (f'<path d="{SMILE}" fill="none" stroke="{ink}" stroke-width="{p["smile"]}" '
                'stroke-linecap="round"/>')
    return out


def mark_inner(mode="full", scale=1.0, fill_body=CREAM, ink=INK, accent=PEACH):
    """타일을 뺀 심볼 — 점 망점 + 본체 + 얼굴 + 작은 말풍선."""
    g_open = ""
    g_close = ""
    if scale != 1.0:
        tx = 500 - 500 * scale
        g_open = f'<g transform="translate({tx:.2f} {tx:.2f}) scale({scale:.3f})">'
        g_close = "</g>"
    body = (f'<path d="{BODY}" fill="{fill_body}"/><path d="{TAIL}" fill="{fill_body}"/>')
    acc = (f'<path d="M{ACCENT[0]} {ACCENT[1] - ACCENT[2]}A{ACCENT[2]} {ACCENT[2]} 0 1 1 {ACCENT[0]} '
           f'{ACCENT[1] + ACCENT[2]}A{ACCENT[2]} {ACCENT[2]} 0 1 1 {ACCENT[0]} {ACCENT[1] - ACCENT[2]}Z" '
           f'fill="{accent}"/>')
    return f"{g_open}{acc}{body}{dots_path(mode, ink)}{face_markup(mode, ink)}{g_close}"


def glyph_outline(width=54, color="currentColor"):
    """단색(mono) 자리 — 점 대신 실루엣 테두리."""
    return (
        f'<path d="{BODY}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round"/>'
        f'<path d="{TAIL}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linejoin="round"/>'
        + "".join(H.path_dot(cx, cy, MODES["full"]["eye"], color) for cx, cy, _ in EYES)
        + f'<path d="{SMILE}" fill="none" stroke="{color}" stroke-width="32" stroke-linecap="round"/>'
    )


def mark_svg_viewbox(size, mode="full", tile=True, mono=False):
    if mono:
        return (f'<svg viewBox="0 0 1000 1000" width="{size}" height="{size}" aria-hidden="true">{glyph_outline()}</svg>')
    return (f'<svg viewBox="0 0 1000 1000" width="{size}" height="{size}" aria-hidden="true">'
            f'{mark_inner(mode)}</svg>')


# ── mark.js 생성 ─────────────────────────────────────────────────────
JS_HEAD = '''/**
 * 소곤(Sogon) 심볼 — 하프톤(망점) 캐릭터 · v0.9.11
 * ------------------------------------------------------------------
 * v0.9.10 의 매끈한 말풍선을 하프톤 인쇄 질감으로 다시 그렸습니다.
 *   · 둥근 몸통 + 왼쪽 아래 짧은 꼬리 — '말풍선 캐릭터'로 읽힙니다.
 *   · 명암을 회색조가 아니라 망점으로: 점 지름 = 격자 간격 × √(먹 농도).
 *     오른쪽 아래로 갈수록 점이 커지고, 끝에서는 점이 붙어 잉크 덩어리가 됩니다.
 *   · 점은 미리 계산해 둔 목록(DOTS_*)으로만 그립니다 — 화면마다 200개 남짓.
 *   · 작은 크기(28px 미만)는 성긴 망점 + 굵은 눈으로 바꿔 끼웁니다.
 *   · 눈 하이라이트·홍조·물결 입은 v0.9.9 에서 뺀 그대로 넣지 않았습니다.
 * icon.svg·PNG 아이콘과 같은 좌표계(1000 그리드)를 씁니다.
 */

export const BRAND_COLORS = {
  indigo: '#5B4BFF',
  indigoDeep: '#3B2DC4',
  indigoDeepest: '#2A1F9E',
  indigoLight: '#7B68FF',
  cream: '#FFF7EC',
  peach: '#FFD2BC',
  ink: '#2A1F9E',
  white: '#FFFFFF',
};

'''

JS_BODY = '''
const GRAD = '__GRAD__';

const BODY = '__BODY__';
const TAIL = '__TAIL__';
const SMILE = '__SMILE__';
const EYES = __EYES__;

/** 미리 계산한 망점 — [x, y, 지름] (1000 그리드) */
const DOTS = [__DOTS__];

const ACCENT = __ACCENT__;

let seq = 0;

function dotsSVG(list, ink) {
  let d = '';
  for (let i = 0; i < list.length; i += 3) {
    const x = list[i], y = list[i + 1], r = list[i + 2] / 2;
    d += 'M' + (x - r).toFixed(1) + ' ' + (y - r).toFixed(1)
      + 'a' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 1 0 ' + (r * 2).toFixed(2) + ' 0'
      + 'a' + r.toFixed(2) + ' ' + r.toFixed(2) + ' 0 1 0 ' + (-r * 2).toFixed(2) + ' 0z';
  }
  return '<path d="' + d + '" fill="' + ink + '"/>';
}

function faceSVG(small, ink) {
  const r = small ? 54 : 46;
  let out = '';
  for (let i = 0; i < EYES.length; i += 2) {
    const cx = EYES[i], cy = EYES[i + 1];
    out += '<path d="M' + (cx - r) + ' ' + (cy - r) + 'a' + r + ' ' + r + ' 0 1 0 ' + r * 2 + ' 0'
      + 'a' + r + ' ' + r + ' 0 1 0 ' + -r * 2 + ' 0z" fill="' + ink + '"/>';
  }
  out += '<path d="' + SMILE + '" fill="none" stroke="' + ink + '" stroke-width="'
    + (small ? 42 : 32) + '" stroke-linecap="round"/>';
  return out;
}

function accentSVG() {
  const cx = ACCENT[0], cy = ACCENT[1], r = ACCENT[2];
  return '<path d="M' + cx + ' ' + (cy - r) + 'A' + r + ' ' + r + ' 0 1 1 ' + cx + ' ' + (cy + r)
    + 'A' + r + ' ' + r + ' 0 1 1 ' + cx + ' ' + (cy - r) + 'Z" fill="' + BRAND_COLORS.peach + '"/>';
}

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 심볼만(밝은 배경 자리)
 *   mono=true 이면 한 색 윤곽선(점 대신 실루엣)
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 26 } = opt;
  const id = 'sg' + (++seq);
  const small = size < 34;

  if (mono) {
    const inner = '<path d="' + BODY + '" fill="none" stroke="currentColor" stroke-width="54" stroke-linejoin="round"/>'
      + '<path d="' + TAIL + '" fill="none" stroke="currentColor" stroke-width="54" stroke-linejoin="round"/>'
      + faceSVG(small, 'currentColor');
    const t = tile ? '<rect width="1000" height="1000" rx="' + radius * 10 + '" fill="currentColor" opacity="0.08"/>' : '';
    return '<svg viewBox="0 0 1000 1000" width="' + size + '" height="' + size + '" fill="none" aria-hidden="true" focusable="false">'
      + t + inner + '</svg>';
  }

  const tileSVG = tile
    ? '<defs>' + GRAD.replace('{gid}', id) + '</defs><rect width="1000" height="1000" rx="' + radius * 10 + '" fill="url(#' + id + ')"/>'
    : '';
  return '<svg viewBox="0 0 1000 1000" width="' + size + '" height="' + size + '" fill="none" aria-hidden="true" focusable="false" data-halftone="' + (small ? 'coarse' : 'fine') + '">'
    + tileSVG + accentSVG()
    + '<path d="' + BODY + '" fill="' + BRAND_COLORS.cream + '"/>'
    + '<path d="' + TAIL + '" fill="' + BRAND_COLORS.cream + '"/>'
    + dotsSVG(DOTS, BRAND_COLORS.ink)
    + faceSVG(small, BRAND_COLORS.ink)
    + '</svg>';
}

/** 파비콘용 — 타일 없이 윤곽선, 현재 색. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
'''


def write_mark_js(path=None):
    path = path or os.path.join(ROOT, "src", "lib", "mark.js")
    full = dot_list("mid")
    def flat(lst):
        out = []
        for x, y, r in lst:
            out += [f"{x:g}", f"{y:g}", f"{r * 2:.2f}"]
        return ",".join(out)
    body = JS_BODY
    for token, value in (
        ("__GRAD__", '<linearGradient id=\"{gid}\" x1=\"120\" y1=\"40\" x2=\"860\" y2=\"980\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#5B4BFF\"/><stop offset=\"0.5\" stop-color=\"#3B2DC4\"/><stop offset=\"1\" stop-color=\"#2A1F9E\"/></linearGradient>'),
        ("__BODY__", BODY),
        ("__TAIL__", TAIL),
        ("__SMILE__", SMILE),
        ("__EYES__", json.dumps([c for cx, cy, _ in EYES for c in (cx, cy)])),
        ("__DOTS__", flat(full)),
        ("__ACCENT__", json.dumps(list(ACCENT))),
    ):
        body = body.replace(token, value)
    with open(path, "w", encoding="utf-8") as fp:
        fp.write(JS_HEAD + body.lstrip("\n"))
    kb = os.path.getsize(path) / 1024
    print(f"✓ {os.path.relpath(path, ROOT)} ({kb:.1f} KB, dots {len(full)})")


if __name__ == "__main__":
    write_mark_js()
