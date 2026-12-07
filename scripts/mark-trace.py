#!/usr/bin/env python3
"""
mark-trace.py — 생성한 잉크 마크(PNG)를 알파 → 벡터 패스(SVG)로 변환

`images` 로 뽑은 흰 배경 잉크 마크에서 배경을 지우고, 윤곽을 따라
SVG path(d)로 바꿉니다. 결과는 0~100 좌표계이며, 잉크색은 나중에 입혀요.

  python3 scripts/mark-trace.py art-src/mark-c4.png [art-src/mark-c3.png ...]
"""
import json
import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art-src", "marks")


def trace(path, eps=0.9, min_area=40, box=100.0, pad=2.0):
    img = cv2.imread(path, cv2.IMREAD_GRAYSCALE)
    h, w = img.shape
    # 잉크 = 어두운 부분
    alpha = np.clip((235 - img.astype(np.int16)) * (255 / 205), 0, 255).astype(np.uint8)
    _, binm = cv2.threshold(alpha, 90, 255, cv2.THRESH_BINARY)

    ys, xs = np.where(binm > 0)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    binm = binm[y0:y1, x0:x1]
    bh, bw = binm.shape
    side = max(bh, bw)
    canvas = np.zeros((side, side), np.uint8)
    oy, ox = (side - bh) // 2, (side - bw) // 2
    canvas[oy:oy + bh, ox:ox + bw] = binm

    contours, hier = cv2.findContours(canvas, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    hier = hier[0]
    parts = []
    for i, c in enumerate(contours):
        if cv2.contourArea(c) < min_area:
            continue
        ap = cv2.approxPolyDP(c, eps, True)
        if len(ap) < 3:
            continue
        pts = []
        for p in ap[:, 0, :]:
            X = (p[0] / side) * (box - 2 * pad) + pad
            Y = (p[1] / side) * (box - 2 * pad) + pad
            pts.append(f"{X:.2f} {Y:.2f}")
        parts.append("M" + " L".join(pts) + " Z")
    return " ".join(parts), canvas


def main():
    files = sys.argv[1:] or [os.path.join(ROOT, "art-src", "mark-c4.png")]
    os.makedirs(OUT, exist_ok=True)
    for f in files:
        d, mask = trace(f)
        name = os.path.splitext(os.path.basename(f))[0]
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" '
               f'width="512" height="512"><path fill-rule="evenodd" fill="currentColor" d="{d}"/></svg>')
        with open(os.path.join(OUT, name + "-glyph.svg"), "w", encoding="utf-8") as fp:
            fp.write(svg)
        with open(os.path.join(OUT, name + "-glyph.json"), "w", encoding="utf-8") as fp:
            json.dump({"d": d}, fp)
        print(f"✓ {name}-glyph.svg  ({len(d)} chars, {d.count('M')} contours)")


if __name__ == "__main__":
    main()
