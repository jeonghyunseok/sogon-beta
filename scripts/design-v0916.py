#!/usr/bin/env python3
"""design-v0916.py — 첫 화면 디자인 검수 (라이트/다크 · 모바일/데스크톱)

  python3 scripts/design-v0916.py
"""
import asyncio, functools, http.server, os, socketserver, threading
_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright
ROOT = _HERE
OUT = os.path.join(ROOT, "shots-v0916")
PORT = 8805
NAMES = ["김○○", "이○○", "박○○", "최○○", "정○○", "한○○"]

def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    class Q(socketserver.TCPServer): allow_reuse_address = True
    s = Q(("127.0.0.1", PORT), h); threading.Thread(target=s.serve_forever, daemon=True).start(); return s

async def shot(page, name, full=False):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, name + ".png"), full_page=full)
    print("  ✓", name)

async def open_ctx(b, w, h, mob, theme):
    ctx = await b.new_context(viewport={"width": w, "height": h}, is_mobile=mob, has_touch=mob, device_scale_factor=2)
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.add_init_script(f"""try {{ localStorage.setItem('mg.v2.settings', JSON.stringify({{theme:'{theme}'}})); }} catch(e) {{}}""")
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(900)
    return ctx, page, errs

async def add_clients(page, n):
    for i in range(n):
        await page.click('.cl-strip [data-action="client:open"]')
        await page.wait_for_timeout(350)
        await page.fill("#cl-name", NAMES[i])
        await page.click('[data-action="client:create"]')
        await page.wait_for_timeout(550)

async def run(b):
    for theme in ("light", "dark"):
        for w, h, tag, mob in ((390, 844, "m", True), (1280, 800, "d", False)):
            ctx, page, errs = await open_ctx(b, w, h, mob, theme)
            await shot(page, f"{tag}-{theme}-01-empty")
            await add_clients(page, 1)
            await page.wait_for_timeout(3000)
            await shot(page, f"{tag}-{theme}-02-one")
            await add_clients(page, 5)
            await page.wait_for_timeout(3200)
            await shot(page, f"{tag}-{theme}-03-six")
            # 선택 상태(둘째 카드)
            tiles = page.locator(".cl-tile:not(.add)")
            if await tiles.count() > 1:
                await tiles.nth(1).click()
                await page.wait_for_timeout(500)
                await shot(page, f"{tag}-{theme}-04-selected")
            # hover/포커스 상태(데스크톱)
            if not mob:
                await page.hover(".act.primary")
                await page.wait_for_timeout(300)
                await shot(page, f"{tag}-{theme}-05-cta-hover")
            print(tag, theme, "errors", errs[:2])
            await ctx.close()

async def main():
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        await run(b)
        await b.close()
    srv.shutdown()

asyncio.run(main())
