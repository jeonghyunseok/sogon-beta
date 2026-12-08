#!/usr/bin/env python3
"""
halftone.py — 소곤 하프톤(망점) 렌더 엔진

v0.9.11. 실제 인쇄 망점처럼 '점의 지름'으로 명암을 만듭니다.
  · 도형은 SVG 패스로 그리고(브라우저 렌더 → 마스크), 명암은 점 격자로 찍습니다.
  · 점 하나의 지름 = 격자 간격 × √(그 자리의 먹 농도) → 회색조 없이 점만으로 그라데이션.
  · 큰 아이콘은 촘촘한 망점, 16~32px 파비콘은 성긴 망점 + 굵은 얼굴로 따로 찍습니다.

이 파일은 그림을 그리지 않고 '도구'만 제공합니다. 실제 시안은
scripts/logo-halftone-lab.py, 최종 아이콘은 scripts/app-icons-halftone.py 가 씁니다.
"""
import asyncio
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402


# ── 색 ────────────────────────────────────────────────────────────────
INDIGO = "#5B4BFF"
INDIGO_DEEP = "#3B2DC4"
INDIGO_DEEPEST = "#2A1F9E"
INDIGO_LIGHT = "#7B68FF"
CREAM = "#FFF7EC"
PEACH = "#FFD2BC"
PAPER = "#F3F0FF"      # 아주 옅은 라벤더 종이
INK = "#2A1F9E"


def rgb(hex_color):
    h = hex_color.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


# ── 마스크 렌더 (SVG → 알파) ─────────────────────────────────────────
async def _shoot_masks(browser, jobs):
    """jobs: [(key, svg_inner, size, viewbox)] → {key: float32 (size,size)}"""
    out = {}
    for key, inner, size, viewbox in jobs:
        page = await browser.new_page(viewport={"width": size, "height": size}, device_scale_factor=1)
        html = (
            '<html><body style="margin:0;background:transparent">'
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="{viewbox}" '
            f'style="display:block">{inner}</svg></body></html>'
        )
        await page.set_content(html)
        await page.wait_for_timeout(60)
        png = await page.screenshot(omit_background=True)
        await page.close()
        import io
        img = Image.open(io.BytesIO(png)).convert("RGBA")
        out[key] = np.asarray(img)[:, :, 3].astype(np.float32) / 255.0
    return out


def masks(shapes, size, ss=3, viewbox="0 0 1000 1000"):
    """
    shapes: {key: [path_d, ...]} — 같은 key 의 패스는 하나로 합쳐집니다.
    반환: {key: float32 (size*ss, size*ss)} 알파 마스크
    """
    px = int(size * ss)

    async def run():
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            jobs = []
            for key, paths in shapes.items():
                inner = "".join(f'<path d="{d}" fill="#fff"/>' for d in paths)
                jobs.append((key, inner, px, viewbox))
            res = await _shoot_masks(browser, jobs)
            await browser.close()
            return res

    return asyncio.run(run())


# ── 농도장 ───────────────────────────────────────────────────────────
def erode_mask(mask, radius_px):
    """마스크를 안쪽으로 radius_px 만큼 깎습니다(점이 테두리를 넘지 않게)."""
    if radius_px <= 0:
        return mask
    px = int(round(radius_px))
    img = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    k = px * 2 + 1
    out = np.asarray(img.filter(ImageFilter.MinFilter(k))).astype(np.float32) / 255.0
    return out


def edge_band(mask, radius_px):
    """실루엣 안쪽 테두리 띠 (0..1). 안쪽일수록 1."""
    img = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    blur = np.asarray(img.filter(ImageFilter.GaussianBlur(radius_px))).astype(np.float32) / 255.0
    band = np.clip(mask - blur * 0.98, 0, 1)
    return band / max(band.max(), 1e-6)


def radial_field(shape, cx=0.5, cy=0.5, power=1.0):
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx = xx / (w - 1)
    ny = yy / (h - 1)
    d = np.sqrt((nx - cx) ** 2 + (ny - cy) ** 2)
    m = d.max()
    return np.clip(d / m, 0, 1) ** power


def linear_field(shape, dx=1.0, dy=1.0, power=1.0):
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx, ny = xx / (w - 1), yy / (h - 1)
    v = (nx * dx + ny * dy)
    v = (v - v.min()) / (v.max() - v.min())
    return v ** power


def smoothstep(lo, hi, x):
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# ── 망점 ─────────────────────────────────────────────────────────────
def dot_layer(size, mask, density, pitch, color, angle=15.0, rmax=0.62, rmin=0.0,
              threshold=0.045, ss=3, jitter=0.0, seed=7, erode=0.0):
    """
    size: 최종 px, mask/density: (size*ss, size*ss) float
    pitch: 최종 px 기준 격자 간격(점 중심 사이)
    반환: RGBA PIL (size*ss, size*ss)
    """
    px = int(size * ss)
    layer = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    dr = ImageDraw.Draw(layer)
    fill = rgb(color) + (255,)

    step = pitch * ss
    gate = erode_mask(mask, erode * ss) if erode else mask
    a = math.radians(angle)
    ca, sa = math.cos(a), math.sin(a)
    h = w = px
    diag = int(math.hypot(w, h) / step) + 2
    rng = np.random.default_rng(seed)

    for i in range(-diag, diag):
        for j in range(-diag, diag):
            u = i * step + (step * 0.5 if j % 2 else 0.0)
            v = j * step
            x = u * ca - v * sa + w / 2
            y = u * sa + v * ca + h / 2
            if not (0 <= x < w - 1 and 0 <= y < h - 1):
                continue
            if jitter:
                x += float(rng.uniform(-1, 1)) * jitter * step * 0.18
                y += float(rng.uniform(-1, 1)) * jitter * step * 0.18
            ix, iy = int(x), int(y)
            if gate[iy, ix] < 0.55:
                continue
            d = float(density[iy, ix])
            if d < threshold:
                continue
            r = step * (rmin + (rmax - rmin) * math.sqrt(min(d, 1.0)))
            if r <= step * 0.055:
                continue
            dr.ellipse([x - r, y - r, x + r, y + r], fill=fill)
    return layer


def apply_mask(layer, mask):
    """레이어 알파에 마스크를 곱합니다(안티에일리어스 살짝)."""
    arr = np.asarray(layer).astype(np.float32)
    m = np.clip(mask, 0, 1)[:, :, None]
    arr[:, :, 3] = arr[:, :, 3] * m[:, :, 0]
    return Image.fromarray(arr.astype(np.uint8), "RGBA")


# ── 바탕 ─────────────────────────────────────────────────────────────
def gradient_tile(size, radius, c1, c2, c3=None, x1=0.12, y1=0.04, x2=0.86, y2=0.98, ss=3):
    px = int(size * ss)
    h = w = px
    yy, xx = np.mgrid[0:h, 0:w]
    nx, ny = xx / (w - 1), yy / (h - 1)
    # 대각선 투영
    vx, vy = x2 - x1, y2 - y1
    t = ((nx - x1) * vx + (ny - y1) * vy) / (vx * vx + vy * vy)
    t = np.clip(t, 0, 1)[:, :, None]
    a = np.array(rgb(c1), dtype=np.float32)
    b = np.array(rgb(c2), dtype=np.float32)
    if c3:
        c = np.array(rgb(c3), dtype=np.float32)
        half = np.clip(t * 2, 0, 1)
        upper = np.clip(t * 2 - 1, 0, 1)
        col = a * (1 - half) + b * half
        col = col * (1 - upper) + c * upper
    else:
        col = a * (1 - t) + b * t
    img = np.concatenate([np.broadcast_to(col, (h, w, 3)), np.full((h, w, 1), 255)], axis=2)
    tile = Image.fromarray(img.astype(np.uint8), "RGBA")
    # 둥근 모서리
    r = radius / 100.0 * px
    m = Image.new("L", (px, px), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, px - 1, px - 1], radius=r, fill=255)
    tile.putalpha(m)
    return tile


def solid_tile(size, radius, color, ss=3):
    return gradient_tile(size, radius, color, color, ss=ss)


def circle_mask(size, r_frac=0.5, ss=3):
    px = int(size * ss)
    m = Image.new("L", (px, px), 0)
    r = px * r_frac
    ImageDraw.Draw(m).ellipse([px / 2 - r, px / 2 - r, px / 2 + r, px / 2 + r], fill=255)
    return np.asarray(m).astype(np.float32) / 255.0


def blush_keepout(shape, cx, cy, r, strength=0.88):
    """얼굴 주변은 망점을 비워 표정이 묻히지 않게 합니다."""
    h, w = shape
    yy, xx = np.mgrid[0:h, 0:w]
    nx, ny = xx / (w - 1), yy / (h - 1)
    d = np.sqrt(((nx - cx) * 1.0) ** 2 + ((ny - cy) * 1.15) ** 2)
    return 1.0 - strength * np.clip(1 - H_smooth(d, r * 0.55, r), 0, 1)


def H_smooth(x, lo, hi):
    t = np.clip((x - lo) / max(hi - lo, 1e-6), 0, 1)
    return t * t * (3 - 2 * t)


def circle(cx, cy, r, fill, extra=""):
    return (f'<circle {extra}cx="{cx:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="{fill}"/>')


def path_dot(cx, cy, r, fill, extra=""):
    return (f'<path {extra}d="M{cx - r:.2f} {cy - r:.2f}a{r:.2f} {r:.2f} 0 1 0 {r * 2:.2f} 0'
            f'a{r:.2f} {r:.2f} 0 1 0 {-r * 2:.2f} 0z" fill="{fill}"/>')


def downsample(img, size):
    return img.resize((size, size), Image.LANCZOS)


def save(img, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    return path
