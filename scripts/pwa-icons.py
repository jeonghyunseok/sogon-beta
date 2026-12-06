#!/usr/bin/env python3
"""icon.svg → PWA PNG 아이콘 (192 · 512 · maskable 512 · apple-touch 180)

헤드리스 Chromium으로 SVG를 그대로 렌더해 PNG로 저장합니다(외부 도구 설치 없음).
일반 아이콘은 모서리가 투명한 스퀴클로, maskable/apple-touch 는 꽉 찬 배경으로 저장합니다.

  LD_LIBRARY_PATH 필요 시: playwright 실행 환경에 맞추세요.
  python3 scripts/pwa-icons.py
"""
import asyncio
import os
import re
import sys

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SVG = os.path.join(ROOT, "icon.svg")

TARGETS = [
    ("icon-192.png", 192, False),
    ("icon-512.png", 512, False),
    ("icon-maskable-512.png", 512, True),
    ("apple-touch-icon.png", 180, True),   # iOS는 모서리를 스스로 깎으므로 꽉 찬 사각형
]


def variant(maskable: bool) -> str:
    with open(SVG, encoding="utf-8") as fp:
        svg = fp.read()
    if maskable:
        svg = svg.replace('rx="118"', 'rx="0"').replace('rx="113"', 'rx="0"')
    return svg.strip()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for name, size, maskable in TARGETS:
            page = await browser.new_page(viewport={"width": size, "height": size}, device_scale_factor=1)
            svg = re.sub(
                r'(<svg\b[^>]*?)\s+width="512"\s+height="512"',
                lambda m: f'{m.group(1)} width="{size}" height="{size}"',
                variant(maskable),
                count=1,
            )
            bg = "#0F172A" if maskable else "transparent"
            await page.set_content(
                f"<!doctype html><html><body style='margin:0;background:{bg}'>{svg}</body></html>"
            )
            await page.wait_for_timeout(300)
            out = os.path.join(ROOT, name)
            await page.screenshot(
                path=out,
                clip={"x": 0, "y": 0, "width": size, "height": size},
                omit_background=not maskable,
            )
            print(f"✓ {name}  ({size}x{size}, {os.path.getsize(out) / 1024:.1f} KB)")
            await page.close()
        await browser.close()
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
