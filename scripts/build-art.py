#!/usr/bin/env python3
"""
build-art.py — 손그림 에셋을 앱 코드로 넣습니다.

  · art-src/out/char-*.webp → src/lib/art-characters.js (data URI, 3종)
  · art-src/marks/mark-c4-glyph.json → src/lib/brand-path.js (마크 path)

빌드는 단일 파일(index.html)이라 이미지는 base64 로 인라인합니다.
  python3 scripts/build-art.py
"""
import base64
import json
import os
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_OUT = os.path.join(ROOT, "art-src", "out")
MARKS = os.path.join(ROOT, "art-src", "marks")
LIB = os.path.join(ROOT, "src", "lib")

CHARS = [("sparrow", "sparrow-v2"), ("mole", "mole-v1"), ("trex", "trex-v1")]
SIZE, QUALITY = 480, 86


def webp(path, out):
    import cv2
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    im = cv2.resize(im, (SIZE, SIZE), interpolation=cv2.INTER_AREA)
    cv2.imwrite(out, im, [cv2.IMWRITE_WEBP_QUALITY, QUALITY])
    return out


def main():
    tmp = os.path.join(ROOT, "art-src", ".tmp")
    os.makedirs(tmp, exist_ok=True)
    rows = []
    total = 0
    for key, name in CHARS:
        png = os.path.join(SRC_OUT, name + ".png")
        if not os.path.exists(png):
            subprocess.run([sys.executable, os.path.join(ROOT, "scripts", "art-build.py"), png], check=False)
        w = webp(png, os.path.join(tmp, key + ".webp"))
        raw = open(w, "rb").read()
        total += len(raw)
        rows.append((key, base64.b64encode(raw).decode("ascii")))
        print(f"  · {key}: {len(raw) / 1024:.0f}KB webp")
    body = "\n".join(
        f"  {k}: 'data:image/webp;base64,{b64}'," for k, b64 in rows
    )
    js = (
        "/**\n"
        " * 손그림 캐릭터 3종 (자동 생성 — scripts/build-art.py)\n"
        " * ------------------------------------------------------------------\n"
        " * images 생성 → 배경 제거(art-build.py) → 480px WebP → data URI.\n"
        " * 오프라인·미니앱에서도 외부 요청 없이 그대로 뜹니다.\n"
        " */\n\n"
        "export const CHAR_ART = {\n" + body + "\n};\n"
    )
    with open(os.path.join(LIB, "art-characters.js"), "w", encoding="utf-8") as fp:
        fp.write(js)

    d = json.load(open(os.path.join(MARKS, "mark-c4-glyph.json"), encoding="utf-8"))["d"]
    mark_js = (
        "/**\n"
        " * 소곤 마크 — 손으로 그린 말풍선 + 쉼표 (자동 생성 — scripts/build-art.py)\n"
        " * ------------------------------------------------------------------\n"
        " * mark-c4 글리프의 윤곽을 0~100 좌표계 벡터 패스로 옮겼습니다.\n"
        " * 색은 그리는 쪽에서 currentColor/fill 로 정합니다.\n"
        " */\n\n"
        f"export const MARK_D = '{d}';\n"
    )
    with open(os.path.join(LIB, "brand-path.js"), "w", encoding="utf-8") as fp:
        fp.write(mark_js)
    print(f"✓ src/lib/art-characters.js  (base64 {total * 1.34 / 1024:.0f}KB)")
    print(f"✓ src/lib/brand-path.js  ({len(d)} chars)")


if __name__ == "__main__":
    main()
