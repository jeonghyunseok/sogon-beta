#!/usr/bin/env python3
"""
shots-v098.py — v0.9.8 화면 검수용 스크린샷

  python3 build.py && sh scripts/run-e2e.sh   (서버 8799)  또는
  python3 scripts/shots-v098.py               (dist 를 직접 열어 찍습니다)

  shots-v098/  d-01-home · d-02-session · d-03-modes · d-04-settings
               m-01-home · m-02-session · m-03-keyboard · m-04-modes
"""
import asyncio
import os

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v098")
URL = "file://" + os.path.join(ROOT, "dist", "index.html")


async def settle(pg, ms=450):
    await pg.wait_for_timeout(ms)
    for _ in range(8):
        if await pg.locator(".toast").count() == 0:
            return
        await pg.wait_for_timeout(250)


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])

        # ── 데스크톱 1280 ──
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=1)
        pg = await ctx.new_page()
        await pg.goto(URL)
        await settle(pg)
        await pg.screenshot(path=os.path.join(OUT, "d-01-home.png"))
        await pg.screenshot(path=os.path.join(OUT, "d-01-home-full.png"), full_page=True)

        await pg.click("[data-action='modal:modes']")
        await settle(pg)
        await pg.screenshot(path=os.path.join(OUT, "d-03-modes.png"))
        await pg.keyboard.press("Escape")
        await settle(pg, 300)

        await pg.click("[data-action='start:sample']")
        await settle(pg, 1200)
        await pg.screenshot(path=os.path.join(OUT, "d-02-session.png"))
        await pg.screenshot(path=os.path.join(OUT, "d-02-session-full.png"), full_page=True)

        await pg.click("[data-action='modal:settings']")
        await settle(pg)
        await pg.screenshot(path=os.path.join(OUT, "d-04-settings.png"))
        await ctx.close()

        # ── 모바일 390 ──
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2,
                                  is_mobile=True, has_touch=True)
        pg = await ctx.new_page()
        await pg.goto(URL)
        await settle(pg)
        await pg.screenshot(path=os.path.join(OUT, "m-01-home.png"))
        await pg.screenshot(path=os.path.join(OUT, "m-01-home-full.png"), full_page=True)

        # 키보드가 올라온 상태(390×400) — 내담자 모달의 입력칸
        await pg.click(".cl-chip.add")
        await settle(pg)
        await pg.set_viewport_size({"width": 390, "height": 400})
        await settle(pg, 400)
        inp = pg.locator(".modal input[type='text'], .modal input:not([type])").first
        if await inp.count():
            await inp.click()
            await settle(pg, 500)
        await pg.screenshot(path=os.path.join(OUT, "m-03-keyboard.png"))
        await pg.keyboard.press("Escape")
        await pg.set_viewport_size({"width": 390, "height": 844})
        await settle(pg, 400)

        await pg.click("[data-action='start:sample']")
        await settle(pg, 1200)
        await pg.screenshot(path=os.path.join(OUT, "m-02-session.png"))
        await pg.screenshot(path=os.path.join(OUT, "m-02-session-full.png"), full_page=True)
        await ctx.close()

        await b.close()
    print("✓ shots-v098 — d-01-home · d-02-session · d-03-modes · d-04-settings · m-01-home · m-02-session · m-03-keyboard")


asyncio.run(main())
