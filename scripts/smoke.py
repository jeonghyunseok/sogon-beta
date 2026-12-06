import asyncio, sys, os, json
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"

async def main():
    errors = []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page(viewport={"width": 1280, "height": 900})
        page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type in ("error","warning") else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        await page.goto(BASE)
        await page.wait_for_timeout(600)
        await page.screenshot(path="shots/01-start.png", full_page=True)
        print("title:", await page.title())
        print("h1:", await page.inner_text("h1"))
        print("errors:", errors)
        await b.close()

asyncio.run(main())
