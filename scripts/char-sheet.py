#!/usr/bin/env python3
"""캐릭터 3종을 크게/작게 그려 shots/100-char-sheet.png 로 저장합니다(눈으로 검수용)."""
import asyncio
import os
import socket
import subprocess
import sys
import time

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots", "100-char-sheet.png")

PAGE = """<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
* { box-sizing: border-box; }
body { margin: 0; background: #F2F4F6; font-family: Pretendard, 'Apple SD Gothic Neo', sans-serif;
       display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 40px; }
.grid { display: flex; gap: 28px; }
.card { margin: 0; width: 340px; flex: none; background: #fff; border-radius: 28px; padding: 30px 24px 24px;
        box-shadow: 0 2px 12px rgba(15,23,42,.05); text-align: center; }
.art { display: grid; place-items: center; height: 250px; }
.sogon { display: inline-block; width: var(--sogon-size, 56px); height: var(--sogon-size, 56px); }
.sogon svg { width: 100%; height: 100%; display: block; filter: drop-shadow(0 10px 18px rgba(25,31,40,.10)); }
.small { display: flex; align-items: center; justify-content: center; gap: 16px; height: 66px; margin-top: 2px; }
figcaption { display: flex; flex-direction: column; gap: 3px; margin-top: 4px; }
figcaption b { font-size: 24px; letter-spacing: -0.03em; color: #191F28; }
figcaption span { font-size: 14px; color: #8B95A1; letter-spacing: 0.01em; }
</style></head><body><div class="grid">__CARDS__</div></body></html>"""


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


async def main():
    port = free_port()
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", ROOT],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    time.sleep(0.9)
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            page = await browser.new_page(viewport={"width": 1280, "height": 700}, device_scale_factor=2)
            await page.goto(f"http://127.0.0.1:{port}/robots.txt")
            cards = await page.evaluate("""async () => {
              const S = await import('/src/lib/sogon.js');
              return ['sparrow', 'mole', 'trex'].map((id) => {
                const c = S.CHARACTERS[id];
                return `<figure class="card"><div class="art">${S.sogon(230, 'blue', '', id)}</div>
                  <div class="small">${S.sogon(56, 'blue', '', id)}${S.sogon(34, 'blue', '', id)}${S.sogon(24, 'blue', '', id)}</div>
                  <figcaption><b>${c.name.ko}</b><span>${c.name.en}</span></figcaption></figure>`;
              }).join('');
            }""")
            await page.set_content(PAGE.replace("__CARDS__", cards))
            await page.wait_for_timeout(500)
            os.makedirs(os.path.dirname(OUT), exist_ok=True)
            await page.screenshot(path=OUT, full_page=True)
            print(f"✓ {os.path.relpath(OUT, ROOT)}")
            await browser.close()
    finally:
        server.terminate()


asyncio.run(main())
