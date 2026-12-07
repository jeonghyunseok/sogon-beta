#!/usr/bin/env python3
"""shot.py — 로컬 HTML을 지정 뷰포트로 스크린샷 (검수용)

  python3 scripts/shot.py <url|file> <out.png> [width] [height] [scale] [full]

LD_LIBRARY_PATH 를 자동으로 붙여 실행하므로 그냥 부르면 됩니다.
"""
import asyncio
import os
import sys

# 로컬 검증용 시스템 라이브러리(헤드리스 크롬) — 프로젝트 밖 .sys 에 있을 때만 붙입니다.
_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402


async def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    target, out = sys.argv[1], sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1440
    h = int(sys.argv[4]) if len(sys.argv) > 4 else 960
    scale = float(sys.argv[5]) if len(sys.argv) > 5 else 1
    full = len(sys.argv) > 6 and sys.argv[6] == "full"
    url = target if "://" in target else "file://" + os.path.abspath(target)

    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=scale)
        await page.goto(url, wait_until="load")
        await page.wait_for_timeout(700)
        os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
        await page.screenshot(path=out, full_page=full)
        print(f"✓ {out}  ({w}x{h} @{scale}x{', full' if full else ''})")
        await browser.close()


asyncio.run(main())
