#!/usr/bin/env python3
"""
art-build.py — 손그림 일러스트 원본(흰 배경 PNG) → 투명 WebP/PNG 캐릭터 에셋

`images` 명령으로 뽑은 흰 배경 일러스트에서 배경을 지우고,
캐릭터 윤곽에 맞춰 잘라 512px WebP(알파)로 저장합니다.

  python3 scripts/art-build.py                 # art-src/*.png 전체
  python3 scripts/art-build.py art-src/x.png   # 한 장만

출력: art-src/out/<name>.webp, art-src/out/<name>.png(투명 검수용)
"""
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "art-src")
OUT_DIR = os.path.join(SRC_DIR, "out")

T_LOW = 11.0     # 이보다 흰색에 가까우면 배경 후보
T_HIGH = 34.0    # 이보다 멀면 확실한 전경
EDGE_PX = 2      # 가장자리 부드럽게
SIZE = 560       # 긴 변 기준 출력 크기


def cutout(path):
    bgr = cv2.imread(path, cv2.IMREAD_COLOR)
    if bgr is None:
        raise SystemExit(f"이미지를 읽을 수 없습니다: {path}")
    h, w = bgr.shape[:2]

    # 배경색: 테두리 띠의 중앙값 (종이 오프화이트)
    band = np.concatenate([
        bgr[:12].reshape(-1, 3), bgr[-12:].reshape(-1, 3),
        bgr[:, :12].reshape(-1, 3), bgr[:, -12:].reshape(-1, 3),
    ])
    bg = np.median(band, axis=0)

    diff = np.abs(bgr.astype(np.float32) - bg).max(axis=2)

    # 흰색 후보 영역 중 테두리와 연결된 것만 배경으로 인정(눈·배의 흰색 보존)
    cand = (diff < T_LOW).astype(np.uint8)
    num, labels = cv2.connectedComponents(cand, connectivity=4)
    border_labels = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
    border_labels.discard(0)
    bg_mask = np.isin(labels, list(border_labels)).astype(np.uint8)

    # 전경 = 배경이 아닌 모든 것 + 흰색 후보 중 테두리와 끊긴 내부
    fg = (bg_mask == 0).astype(np.uint8)

    # 구멍(배경이 아닌데 둘러싸인 흰색) 채우기: 아주 큰 연결요소만 유지
    num2, lab2, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)
    keep = np.zeros_like(fg)
    for i in range(1, num2):
        if stats[i, cv2.CC_STAT_AREA] > 120:  # 먼지·점 제거
            keep[lab2 == i] = 1
    fg = keep

    # 경계 부드럽게: 확실한 배경/전경 사이 띠에만 알파 램프
    alpha = (fg * 255).astype(np.float32)
    ramp = np.clip((diff - T_LOW) / (T_HIGH - T_LOW), 0, 1) * 255.0
    edge = cv2.dilate(fg, np.ones((EDGE_PX * 2 + 1,) * 2, np.uint8)) - fg
    edge = (edge > 0) & (bg_mask > 0)
    alpha[edge] = np.maximum(alpha[edge] * 0 + ramp[edge], 0)
    # 전경 안쪽은 항상 불투명
    alpha[fg > 0] = 255
    alpha = cv2.GaussianBlur(alpha, (0, 0), 0.6)

    rgba = np.dstack([bgr.astype(np.float32), alpha])
    # 흰색 번짐 제거(unpremultiply): 반투명 가장자리의 색을 진하게
    a = rgba[..., 3:4] / 255.0
    safe = np.where(a < 0.02, 1.0, a)
    rgb = (rgba[..., :3] - 255.0 * (1.0 - safe)) / safe
    rgba[..., :3] = np.clip(rgb, 0, 255)
    rgba[..., :3] = np.where(a < 0.02, 0, rgba[..., :3])

    rgba = rgba.astype(np.uint8)

    ys, xs = np.where(rgba[..., 3] > 8)
    y0, y1 = ys.min(), ys.max() + 1
    x0, x1 = xs.min(), xs.max() + 1
    # 정사각형으로 맞춰 캐릭터가 흔들리지 않게 (여유 6%)
    cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    side = max(y1 - y0, x1 - x0) * 1.06
    half = side / 2
    pad = int(max(half - cy, half - (h - cy), half - cx, half - (w - cx), 0)) + 4
    canvas = cv2.copyMakeBorder(rgba, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    cy += pad; cx += pad
    y0, y1 = int(round(cy - half)), int(round(cy + half))
    x0, x1 = int(round(cx - half)), int(round(cx + half))
    crop = canvas[y0:y1, x0:x1]

    scale = SIZE / crop.shape[0]
    crop = cv2.resize(crop, (SIZE, SIZE), interpolation=cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC)
    return crop


def main():
    args = sys.argv[1:]
    files = args or [os.path.join(SRC_DIR, f) for f in sorted(os.listdir(SRC_DIR))
                     if f.lower().endswith(".png")]
    os.makedirs(OUT_DIR, exist_ok=True)
    for path in files:
        art = cutout(path)
        name = os.path.splitext(os.path.basename(path))[0]
        out_webp = os.path.join(OUT_DIR, name + ".webp")
        out_png = os.path.join(OUT_DIR, name + ".png")
        cv2.imwrite(out_png, art)
        cv2.imwrite(out_webp, art, [cv2.IMWRITE_WEBP_QUALITY, 92])
        print(f"✓ {name}: png {os.path.getsize(out_png) / 1024:.0f}KB · "
              f"webp {os.path.getsize(out_webp) / 1024:.0f}KB")


if __name__ == "__main__":
    main()
