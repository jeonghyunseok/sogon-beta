#!/usr/bin/env python3
"""review-extra-v099.py — 다크 · 키보드 · 결과 화면 스크린샷"""
import asyncio
import os
import threading
import functools
import http.server
import socketserver
import sys

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
TAG = sys.argv[1] if len(sys.argv) > 1 else "r4"
OUT = os.path.join(ROOT, "shots-v099", TAG)
PORT = 8799


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

    class Quiet(socketserver.TCPServer):
        allow_reuse_address = True

    httpd = Quiet(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def shot(page, name, full=False):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, name + ".png"), full_page=full)
    print("  ✓", name, flush=True)


async def main():
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        page = await ctx.new_page()
        await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
        await page.goto(f"http://127.0.0.1:{PORT}/index.html")
        await page.wait_for_timeout(700)
        await page.evaluate("""() => { const k='mg.v2.settings'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.theme='dark'; localStorage.setItem(k, JSON.stringify(s)); }""")
        await page.reload()
        await page.wait_for_timeout(900)
        await shot(page, "m-dark-home")
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(1500)
        await shot(page, "m-dark-session")
        await page.click('[data-action="tab:note"]')
        await page.wait_for_timeout(700)
        await shot(page, "m-dark-note")
        await page.evaluate("""() => { const k='mg.v2.settings'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.theme='light'; localStorage.setItem(k, JSON.stringify(s)); }""")
        await page.reload()
        await page.wait_for_timeout(800)
        if await page.locator('[data-action="new"]').count():
            await page.click('[data-action="new"]')
            await page.wait_for_timeout(500)

        # 결과 — 상담일지 · 사례개념화
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(1500)
        for tab in ("note", "concept", "coach"):
            if await page.locator(f'[data-action="tab:{tab}"]').count():
                await page.click(f'[data-action="tab:{tab}"]')
                await page.wait_for_timeout(800)
                await shot(page, f"m-result-{tab}")
        await ctx.close()

        # 키보드가 올라온 상태 — 390×400 에서 내담자 추가 모달
        ctx = await b.new_context(viewport={"width": 390, "height": 400}, is_mobile=True, has_touch=True, device_scale_factor=2)
        page = await ctx.new_page()
        await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
        await page.goto(f"http://127.0.0.1:{PORT}/index.html")
        await page.wait_for_timeout(800)
        await shot(page, "m-keyboard-home")
        btn = page.locator('.cl-strip [data-action="client:new"]')
        if await btn.count():
            await btn.first.click()
            await page.wait_for_timeout(700)
            await shot(page, "m-keyboard-modal")
            inp = page.locator('.modal input[type="text"]')
            if await inp.count():
                await inp.first.click()
                await page.wait_for_timeout(400)
                await shot(page, "m-keyboard-typing")
        await ctx.close()
        await b.close()
    srv.shutdown()
    print("→", OUT)


asyncio.run(main())
