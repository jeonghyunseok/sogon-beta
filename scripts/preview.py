"""미리보기 이미지 재생성 — 첫 화면 · 기법 제안 · 모바일 · English(BIRP)
사용:  python3 build.py && python3 -m http.server 8799 &   python3 scripts/preview.py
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

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "http://127.0.0.1:8799/dist/index.html"


def start_server():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(("127.0.0.1", 8799), functools.partial(Quiet, directory=ROOT))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def settle(pg, ms=500):
    await pg.wait_for_timeout(ms)
    # 토스트가 사라진 뒤에 찍습니다
    for _ in range(10):
        if await pg.locator(".toast").count() == 0:
            break
        await pg.wait_for_timeout(400)


async def main():
    os.chdir(ROOT)
    httpd = start_server()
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
        await p2.click('[data-action="modal:settings"]')
        await p2.wait_for_timeout(350)
        await p2.click('[data-action="fs:l"]')
        await p2.wait_for_timeout(400)
        await p2.click('.modal [data-action="modal:close"]')
        await p2.wait_for_timeout(300)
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

        # 3b) 즉시 모드 — 텍스트 붙여넣기
        ctx3b = await b.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2)
        p3b = await ctx3b.new_page()
        await p3b.goto(BASE)
        await p3b.wait_for_timeout(500)
        await p3b.click('[data-action="start:file"]')
        await p3b.wait_for_timeout(350)
        await p3b.click('[data-action="itab:text"]')
        await p3b.wait_for_timeout(300)
        await p3b.fill("#paste-text", "상담자: 지난주는 어떻게 지내셨어요?\n내담자: 또 야근을 세 번 했어요. 집에 가면 아무것도 못 하겠어요.\n상담자: 한 주에 세 번 야근을 하면서 아무것도 못 할 만큼 지쳐 있었던 거군요.\n내담자: 회의 전에 손이 떨려요.")
        await settle(p3b, 300)
        await p3b.screenshot(path="preview-instant.png")
        print("preview-instant.png")
        await ctx3b.close()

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

        # 5) 연구·인터뷰 — 테마 · 인용구 매트릭스
        ctx5 = await b.new_context(viewport={"width": 1440, "height": 1180}, device_scale_factor=2)
        p5 = await ctx5.new_page()
        await p5.goto(BASE)
        await p5.wait_for_timeout(500)
        await p5.click('[data-action="modal:modes"]')
        await p5.wait_for_timeout(250)
        await p5.click('[data-action="mode:research"]')
        await p5.wait_for_timeout(450)
        await p5.screenshot(path="preview-research-start.png")
        await p5.click('[data-action="start:sample"]')
        await p5.wait_for_timeout(750)
        await p5.click('[data-action="tab:themes"]')
        await p5.wait_for_timeout(550)
        await settle(p5, 300)
        await p5.screenshot(path="preview-research.png")
        print("preview-research.png")
        await ctx5.close()

        # 6) 법률·노무 — 사건 정리
        ctx6 = await b.new_context(viewport={"width": 1440, "height": 1100}, device_scale_factor=2)
        p6 = await ctx6.new_page()
        await p6.goto(BASE)
        await p6.wait_for_timeout(500)
        await p6.click('[data-action="modal:modes"]')
        await p6.wait_for_timeout(250)
        await p6.click('[data-action="mode:legal"]')
        await p6.wait_for_timeout(450)
        await p6.click('[data-action="start:sample"]')
        await p6.wait_for_timeout(750)
        await p6.click('[data-action="tab:case"]')
        await p6.wait_for_timeout(500)
        await settle(p6, 300)
        await p6.screenshot(path="preview-legal.png")
        print("preview-legal.png")
        await ctx6.close()

        # 7) 통합 설정 — 캐릭터 3종
        ctx7 = await b.new_context(viewport={"width": 1440, "height": 1000}, device_scale_factor=2)
        p7 = await ctx7.new_page()
        await p7.goto(BASE)
        await p7.wait_for_timeout(500)
        await p7.click('[data-action="modal:settings"]')
        await p7.wait_for_timeout(500)
        await p7.screenshot(path="preview-settings.png")
        print("preview-settings.png")
        await ctx7.close()

        await b.close()


asyncio.run(main())
