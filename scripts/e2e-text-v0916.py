#!/usr/bin/env python3
"""
e2e-text-v0916.py — 무API키 완주(텍스트 → 축어록 → 일지 → 개념화 → 기법 → 내보내기)

  python3 scripts/e2e-text-v0916.py

무료 AI(text.pollinations.ai)는 막아 두고, 기기 안 초안으로 끝까지 가는지 봅니다.
"""
import asyncio
import functools
import http.server
import os
import socketserver
import threading

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
PORT = 8804
OUT = os.path.join(ROOT, "shots-v0916")
ok, bad = [], []

TRANSCRIPT = """00:05 상담자: 지난주는 어떻게 지내셨어요?
00:14 내담자: 회사에서 계속 혼나는 일이 생겨서 잠을 못 잤어요.
00:32 상담자: 그 일이 떠오를 때 몸은 어땠어요?
00:41 내담자: 가슴이 답답하고 숨이 잘 안 쉬어졌어요.
01:02 상담자: 그 느낌이 처음은 아니었나요?
01:12 내담자: 어릴 때부터 실수를 크게 키우는 편이었어요. 아버지가 늘 야단쳤어요.
01:40 상담자: 스스로에게 아버지처럼 대하고 있는 건 아닐까요?
02:05 내담자: 그런 것 같아요.
02:20 상담자: 이번 주에는 스스로에게 한 문장만 다정하게 말해 보기로 해요.
02:38 내담자: 해 볼게요. 그런데 잘 될지 모르겠어요.
02:50 상담자: 안 되면 그걸 가지고 다음에 같이 이야기해요.
"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

    class Quiet(socketserver.TCPServer):
        allow_reuse_address = True

    httpd = Quiet(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def check(name, cond, detail=""):
    (ok if cond else bad).append(name if cond else f"{name} {detail}")
    print(("  ✓ " if cond else "  ✗ ") + name + ("" if cond else f"  {detail}"))


async def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, name + ".png"))


async def main():
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
        page = await ctx.new_page()
        errs = []
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.route("https://text.pollinations.ai/**", lambda r: r.abort())
        await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
        await page.goto(f"http://127.0.0.1:{PORT}/index.html")
        await page.wait_for_timeout(800)

        # 내담자 → 텍스트 붙여넣기 → 시작
        await page.click('.cl-strip [data-action="client:open"]')
        await page.wait_for_timeout(400)
        await page.fill("#cl-name", "서○○")
        await page.click('[data-action="client:create"]')
        await page.wait_for_timeout(500)
        await page.click('.start [data-action="start:text"]')
        await page.wait_for_timeout(700)
        await page.fill("#paste-text", TRANSCRIPT)
        await page.evaluate("""() => { const c = document.querySelector('input[data-action="consent"]'); if (c && !c.checked) c.click(); }""")
        await page.wait_for_timeout(300)
        await page.click('[data-action="paste:create"]')
        await page.wait_for_timeout(1500)
        check("붙여넣기 → 축어록 화면", await page.locator(".sess-head").count() > 0)
        check("내담자 이름이 유지됨", "서○○" in await page.inner_text(".sess-head"))
        await shot(page, "e2e-01-verbatim")

        # 전송 전 점검 — 붙여넣기로 회기를 만들면 자동으로 열립니다.
        if not await page.locator(".overlay .modal").count():
            await page.locator('[data-action="modal:audit"]:visible').first.click()
        await page.wait_for_timeout(800)
        if await page.locator('[data-action="audit:send"]').count():
            await page.click('[data-action="audit:send"]')
        await page.wait_for_timeout(6000)
        if await page.locator('[data-action="tab:note"]').count():
            await page.click('[data-action="tab:note"]')
            await page.wait_for_timeout(900)
        body = await page.inner_text("body")
        check("일지 초안 생성", "주호소" in body or "SOAP" in body)
        await shot(page, "e2e-02-note")

        for tab in ("concept", "coach"):
            if await page.locator(f'[data-action="tab:{tab}"]').count():
                await page.click(f'[data-action="tab:{tab}"]')
                await page.wait_for_timeout(1200)
                await shot(page, f"e2e-03-{tab}")
        check("사례개념화 탭", await page.locator("#doc-concept, .sheet").count() > 0)

        # 내보내기
        if await page.locator('[data-action="modal:export"]:visible').count():
            await page.locator('[data-action="modal:export"]:visible').first.click()
            await page.wait_for_timeout(700)
            check("내보내기 모달", await page.locator('[data-action="export:docview"]').count() > 0)
            await shot(page, "e2e-04-export")
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(400)

        real = [e for e in errs if "ERR_FAILED" not in e and "net::" not in e]
        check("콘솔 오류 없음", not real, str(real[:3]))
        await ctx.close()
        await b.close()
    srv.shutdown()
    print(f"\n결과: 통과 {len(ok)} · 실패 {len(bad)}")
    for x in bad:
        print("  ✗", x)


asyncio.run(main())
