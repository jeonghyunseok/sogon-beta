"""미리보기 이미지 재생성 — 첫 화면 · 기법 제안 · 모바일 · English(BIRP)
사용:  python3 build.py && python3 -m http.server 8799 &   python3 scripts/preview.py
"""
import asyncio
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/dist/index.html"


async def settle(pg, ms=500):
    await pg.wait_for_timeout(ms)
    # 토스트가 사라진 뒤에 찍습니다
    for _ in range(10):
        if await pg.locator(".toast").count() == 0:
            break
        await pg.wait_for_timeout(400)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # 1) 데스크톱 첫 화면 (대화형 시작)
        ctx = await b.new_context(viewport={"width": 1440, "height": 980}, device_scale_factor=2)
        pg = await ctx.new_page()
        await pg.goto(BASE)
        await pg.wait_for_timeout(600)
        await pg.screenshot(path="preview.png")
        print("preview.png")
        await ctx.close()

        # 2) 큰 글씨(18px) + 기법 제안
        ctx2 = await b.new_context(viewport={"width": 1440, "height": 1240}, device_scale_factor=2)
        p2 = await ctx2.new_page()
        await p2.goto(BASE)
        await p2.wait_for_timeout(500)
        await p2.click('[data-action="start:sample"]')
        await p2.wait_for_timeout(700)
        await p2.click('[data-action="fs:l"]')
        await p2.wait_for_timeout(400)
        await p2.click('[data-action="tab:coach"]')
        await p2.wait_for_timeout(700)
        await settle(p2, 300)
        await p2.screenshot(path="preview-coach.png")
        print("preview-coach.png")
        await ctx2.close()

        # 3) 모바일 첫 화면
        ctx3 = await b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=3, is_mobile=True, has_touch=True)
        p3 = await ctx3.new_page()
        await p3.goto(BASE)
        await p3.wait_for_timeout(700)
        await p3.screenshot(path="preview-mobile.png")
        print("preview-mobile.png")
        await ctx3.close()

        # 4) English — BIRP 일지
        ctx4 = await b.new_context(viewport={"width": 1440, "height": 980}, device_scale_factor=2)
        p4 = await ctx4.new_page()
        await p4.goto(BASE)
        await p4.wait_for_timeout(500)
        await p4.click('[data-action="lang:en"]')
        await p4.wait_for_timeout(400)
        await p4.click('[data-action="start:sample"]')
        await p4.wait_for_timeout(700)
        await p4.click('[data-action="tab:note"]')
        await p4.wait_for_timeout(400)
        await p4.click('[data-action="fmt:birp"]')
        await p4.wait_for_timeout(500)
        await settle(p4, 300)
        await p4.screenshot(path="preview-en.png")
        print("preview-en.png")
        await ctx4.close()

        await b.close()


asyncio.run(main())
