#!/usr/bin/env python3
"""
flow-clients.py — '내담자별 회기 정리' 동선 검증 + 스크린샷

  1) 새 내담자 A, B 를 만든다 (가명)
  2) 다른 모드의 샘플 회기를 열어 → 회기 머리 칩에서 A, A, B 로 옮긴다
     (A 는 1회기 → 2회기, B 는 1회기로 자동 번호)
  3) 레일·모달에서 내담자별 묶음을 확인
  4) 360 / 390 / 768 에서 같은 화면이 한 줄로 유지되는지 확인

  python3 build.py && python3 scripts/flow-clients.py
"""
import asyncio
import os
import socket
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(ROOT, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

OUT = os.path.join(ROOT, "shots-v092")


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


async def add_client(page, name):
    print(f"  · 내담자 '{name}' 만들기")
    await page.click('[data-action="client:open"]')
    await page.wait_for_timeout(260)
    await page.fill("#cl-name", name)
    await page.click('[data-action="client:create"]')
    await page.wait_for_timeout(420)


async def open_sample(page, mode):
    """모드를 바꾸고 그 모드의 샘플 회기를 엽니다."""
    print(f"  · {mode} 샘플 회기 열기")
    await page.click('[data-action="modal:modes"]')
    await page.wait_for_timeout(250)
    await page.click(f'[data-action="mode:{mode}"]')
    await page.wait_for_timeout(450)
    # v0.9.16 — 샘플은 첫 화면(회기가 없을 때) 또는 ... 메뉴에서 엽니다.
    if await page.locator('.start [data-action="start:sample"]').count():
        await page.click('.start [data-action="start:sample"]')
    else:
        await page.click('.top-r [data-action="modal:menu"]')
        await page.wait_for_timeout(350)
        await page.click('.modal [data-action="start:sample"]')
    await page.wait_for_timeout(800)


async def assign(page, label):
    """회기 머리 칩 → 내담자 모달 → 이름이 label 인 카드의 '이 회기로'."""
    print(f"  · 회기를 '{label}' 로 옮기기")
    await page.click(".sess-head .cl-bar")
    await page.wait_for_timeout(320)
    card = page.locator(".cl-card").filter(has=page.locator(f'.cl-t b:text-is("{label}")')).first
    await card.locator('[data-action^="client:pick:"]').click()
    await page.wait_for_timeout(450)
    bar = await page.inner_text(".sess-head .cl-bar")
    return bar


async def home(page):
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(420)


async def main():
    os.makedirs(OUT, exist_ok=True)
    port = free_port()
    server = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1",
                               "--directory", ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(0.9)
    base = f"http://127.0.0.1:{port}/dist/index.html"
    problems = []
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, device_scale_factor=2)
            page = await ctx.new_page()
            errs = []
            page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(base)
            await page.wait_for_timeout(700)

            await add_client(page, "A")
            if "A" not in await page.inner_text(".cl-strip"):
                problems.append("새 내담자 A 가 첫 화면 스트립에 없음")
            await add_client(page, "B")
            await page.screenshot(path=f"{OUT}/flow-1-clients.png", full_page=True)

            # A 의 1회기 (임상 샘플)
            await open_sample(page, "counseling")
            bar = await assign(page, "A")
            if "A" not in bar or "1" not in bar:
                problems.append(f"A 1회기 배정 실패: {bar}")
            await page.screenshot(path=f"{OUT}/flow-2-session-a1.png", full_page=True)
            await home(page)

            # A 의 2회기 (연구 샘플)
            await open_sample(page, "research")
            bar = await assign(page, "A")
            if "2" not in bar:
                problems.append(f"A 2회기 번호 실패: {bar}")
            await home(page)

            # B 의 1회기 (법률 샘플)
            await open_sample(page, "legal")
            bar = await assign(page, "B")
            if "B" not in bar or "1" not in bar:
                problems.append(f"B 1회기 배정 실패: {bar}")
            await home(page)
            await page.screenshot(path=f"{OUT}/flow-3-home-with-clients.png", full_page=True)

            # 회기 하나 열어 레일 확인
            await page.click(".start-recent .r-item")
            await page.wait_for_timeout(600)
            rail = await page.inner_text(".rail")
            if "A" not in rail or "B" not in rail:
                problems.append("레일에 A/B 묶음 없음")
            await page.screenshot(path=f"{OUT}/flow-4-rail.png")

            # 모달에서 묶음 확인
            await page.click('[data-action="client:open"]')
            await page.wait_for_timeout(400)
            modal = await page.inner_text(".modal.clients")
            for want in ("A", "B", "새 회기", "별 회기"):
                if want not in modal:
                    problems.append(f"모달에 '{want}' 없음")
            await page.screenshot(path=f"{OUT}/flow-5-clients-modal.png")
            await page.click('.m-head [data-action="modal:close"]')
            await page.wait_for_timeout(250)
            if errs:
                problems.append(f"console: {errs[:3]}")
            await ctx.close()

            # 좁은 화면
            for w, h, tag in [(390, 844, "mob"), (360, 780, "mob-sm"), (768, 1024, "tab")]:
                ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2)
                pg = await ctx.new_page()
                await pg.goto(base)
                await pg.wait_for_timeout(650)
                await add_client(pg, "A")
                await pg.screenshot(path=f"{OUT}/flow-{tag}-{w}-home.png", full_page=True)
                await pg.click('[data-action="client:open"]')
                await pg.wait_for_timeout(350)
                await pg.screenshot(path=f"{OUT}/flow-{tag}-{w}-modal.png")
                ov = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                if ov > 1:
                    problems.append(f"{tag} 모달 가로 넘침 {ov}px")
                await ctx.close()
            await browser.close()
    finally:
        server.terminate()

    print("\n".join(problems) if problems else "✓ 내담자 동선 문제 없음")


asyncio.run(main())
