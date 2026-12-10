#!/usr/bin/env python3
"""
review-v0916.py — v0.9.16 첫 화면 단순화 · 내담자 가로 스크롤 검수

  python3 scripts/review-v0916.py [태그]

찍는 것 (shots-v0916/)
  m-01-home            390×844 · 내담자 1명 · 모델 없음
  m-02-home-6          390×844 · 내담자 6명 (가로 스크롤)
  m-02-home-6-scroll   스크롤을 끝까지 민 모습
  m-03-engine-gate     파일 올리기 → 모델 안내 모달
  m-04-engine-download 내려받는 중 진행률
  m-05-menu            ... 메뉴
  m-06-clients         내담자 관리
  m-07-settings        설정
  m-08-session         샘플 회기 · 축어록
  m-09-note            상담일지
  m-10-coach           기법 제안
  m-11-text            텍스트 붙여넣기 화면
  d-01-home / d-02-home-6 / d-03-engine / d-04-session  1280×800
"""
import asyncio
import functools
import http.server
import os
import socketserver
import sys
import threading

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
OUT = os.path.join(ROOT, "shots-v0916")
PORT = 8796
NAMES = ["김○○", "이○○", "박○○", "최○○", "정○○", "한○○"]
report = []


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

    class Quiet(socketserver.TCPServer):
        allow_reuse_address = True

    httpd = Quiet(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def shot(page, name, full=False):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".png")
    await page.screenshot(path=path, full_page=full)
    print(f"  ✓ {os.path.relpath(path, ROOT)}")


async def new_page(b, width, height, mobile, dsf=2, stall_model=False):
    ctx = await b.new_context(
        viewport={"width": width, "height": height},
        permissions=["microphone"], is_mobile=mobile, has_touch=mobile, device_scale_factor=dsf,
    )
    page = await ctx.new_page()
    logs = []
    page.on("console", lambda m: logs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: logs.append(f"pageerror: {e}"))

    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(900)
    return ctx, page, logs


async def add_clients(page, n, start=0):
    for k in range(start, start + n):
        i = k
        before = await page.locator('.cl-strip .cl-tile').count()
        await page.click('.cl-strip [data-action="client:open"]')
        await page.wait_for_timeout(400)
        await page.fill("#cl-name", NAMES[i])
        await page.click('[data-action="client:create"]')
        await page.wait_for_timeout(600)
        after = await page.locator('.cl-strip .cl-tile').count()
        if after <= before:
            report.append((f"client create failed: {NAMES[i]}", after))
        await page.wait_for_timeout(300)


async def run_mobile(b):
    ctx, page, logs = await new_page(b, 390, 844, True)
    await shot(page, "m-01-home")
    h1 = await page.evaluate("document.querySelector('.start')?.getBoundingClientRect().height || 0")
    report.append(("m-home(0 client) start height", round(h1)))

    await add_clients(page, 1)
    await shot(page, "m-01b-home-1")
    h_1 = await page.evaluate("document.querySelector('.start')?.getBoundingClientRect().height || 0")
    report.append(("m-home(1 client) start height", round(h_1)))

    await add_clients(page, 5, start=1)
    await shot(page, "m-02-home-6")
    await page.wait_for_timeout(3200)   # 토스트가 사라진 뒤 다시 찍습니다
    await shot(page, "m-02-home-6-clean")
    h_6 = await page.evaluate("document.querySelector('.start')?.getBoundingClientRect().height || 0")
    report.append(("m-home(6 clients) start height", round(h_6)))
    row = await page.evaluate("""() => { const r = document.querySelector('.cl-strip-row');
        return { scrollW: r.scrollWidth, clientW: r.clientWidth, cards: r.querySelectorAll('.cl-tile').length }; }""")
    report.append(("m-home clients row", row))
    await page.evaluate("document.querySelector('.cl-strip-row').scrollLeft = 9999")
    await page.wait_for_timeout(400)
    await shot(page, "m-02-home-6-scroll")
    await page.evaluate("document.querySelector('.cl-strip-row').scrollLeft = 0")

    # 파일 올리기 → 모델 안내
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(700)
    await shot(page, "m-03-engine-gate")
    report.append(("engine modal open", await page.locator('.modal').count()))

    # 내려받기 → 진행률 (받는 동안의 화면을 바로 찍습니다)
    await page.click('.modal [data-action="engine:yes"]')
    await page.wait_for_timeout(450)
    await shot(page, "m-04-engine-download")
    await page.wait_for_timeout(300)
    await shot(page, "m-04b-engine-download")
    if await page.locator('.modal [data-action="engine:cancel"]').count():
        await page.click('.modal [data-action="engine:cancel"]')
        await page.wait_for_timeout(600)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(500)

    # 첫 화면으로 돌아가기
    await page.click('.brand[data-action="new"]')
    await page.wait_for_timeout(500)

    # 메뉴
    await page.click('.top-r [data-action="modal:menu"]')
    await page.wait_for_timeout(600)
    await shot(page, "m-05-menu")
    await shot(page, "m-05-menu-full", full=True)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)

    # 내담자 관리
    await page.click('.top-r [data-action="client:open"]')
    await page.wait_for_timeout(700)
    await shot(page, "m-06-clients")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)

    # 설정
    await page.click('.top-r [data-action="modal:menu"]')
    await page.wait_for_timeout(400)
    await page.click('.modal [data-action="modal:settings"]')
    await page.wait_for_timeout(700)
    await shot(page, "m-07-settings")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)

    # 샘플 회기
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(1600)
    await shot(page, "m-08-session")
    for tab, name in (("note", "m-09-note"), ("coach", "m-10-coach")):
        if await page.locator(f'[data-action="tab:{tab}"]').count():
            await page.click(f'[data-action="tab:{tab}"]')
            await page.wait_for_timeout(800)
            await shot(page, name)

    # 텍스트 화면
    await page.click('.brand[data-action="new"]')
    await page.wait_for_timeout(500)
    await page.click('[data-action="start:text"]')
    await page.wait_for_timeout(600)
    await shot(page, "m-11-text")
    report.append(("mobile console", logs[:6]))
    await ctx.close()


async def run_desktop(b):
    ctx, page, logs = await new_page(b, 1280, 800, False, dsf=1)
    await shot(page, "d-01-home")
    await add_clients(page, 6)
    await shot(page, "d-02-home-6")
    row = await page.evaluate("""() => { const r = document.querySelector('.cl-strip-row');
        return { scrollW: r.scrollWidth, clientW: r.clientWidth, cards: r.querySelectorAll('.cl-tile').length }; }""")
    report.append(("d-home clients row", row))
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(700)
    await shot(page, "d-03-engine")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)
    await page.click('.brand[data-action="new"]')
    await page.wait_for_timeout(400)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(1600)
    await shot(page, "d-04-session")
    report.append(("desktop console", logs[:6]))
    await ctx.close()


async def run_modals(b):
    """모달별 문구 다이어트 확인용 — 메뉴/상단에서 열어 찍습니다."""
    ctx, page, logs = await new_page(b, 390, 844, True)
    # 회기 화면에서 여는 모달(점검·내보내기·비식별화)은 샘플을 먼저 엽니다.
    await page.click('.top-r [data-action="modal:menu"]')
    await page.wait_for_timeout(400)
    await page.click('.modal [data-action="start:sample"]')
    await page.wait_for_timeout(1500)
    for action, name in (("modal:audit", "m-12-audit"), ("modal:pii", "m-13-pii"),
                         ("modal:export", "m-14-export")):
        await page.locator(f'[data-action="{action}"]:visible').first.click()
        await page.wait_for_timeout(700)
        await shot(page, name)
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(400)
    # 나머지는 메뉴에서
    for action, name in (("modal:security", "m-16-security"), ("modal:pricing", "m-17-pricing"),
                         ("modal:beta", "m-18-beta"), ("modal:install", "m-19-install"),
                         ("modal:contact", "m-20-contact"), ("modal:consent", "m-15-consent")):
        await page.click('.top-r [data-action="modal:menu"]')
        await page.wait_for_timeout(400)
        await page.click(f'.modal [data-action="{action}"]')
        await page.wait_for_timeout(700)
        await shot(page, name)
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(400)
    report.append(("modals console", logs[:6]))
    await ctx.close()


async def main():
    srv = serve()
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            "--no-sandbox", "--disable-dev-shm-usage",
            "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
        ])
        await run_mobile(b)
        await run_desktop(b)
        await run_modals(b)
        await b.close()
    srv.shutdown()
    print("\n── 측정")
    for name, value in report:
        print(f"  {name}: {value}")


asyncio.run(main())
