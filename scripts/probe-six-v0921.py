#!/usr/bin/env python3
"""v0.9.21 — 내담자 6명 + 회기 장면 만들기 (임시 프로브).

  python3 build.py && python3 scripts/probe-six-v0921.py
"""
import asyncio
import functools
import http.server
import os
import socketserver
import threading

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
OUT = os.path.join(ROOT, '.probe', 'v0921')
PORT = 8941
BASE = f'http://127.0.0.1:{PORT}/index.html'

NAMES = ['김서연', '박준호', '이수민', '최다은', '정하람', '윤지우']
PASTE = """00:12 상담자: 지난주는 어떠셨어요?
00:20 내담자: 계속 잠을 못 잤어요. 회사 생각이 자꾸 나서요.
00:31 상담자: 잠들기까지 얼마나 걸리셨어요?"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=DIST)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def click_any(page, sel, wait=350):
    loc = page.locator('.overlay ' + sel)
    if await loc.count() == 0:
        loc = page.locator(sel)
    for i in range(await loc.count()):
        item = loc.nth(i)
        try:
            if await item.is_visible():
                await item.click(timeout=2500)
                break
        except Exception:
            continue
    await page.wait_for_timeout(wait)


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        for w, h, name in ((1280, 800, 'home6-1280'), (1440, 900, 'home6-1440')):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1)
            await ctx.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'light', lang:'ko'}));}catch(e){}")
            page = await ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            await page.goto(BASE)
            await page.wait_for_timeout(700)

            # 1) 내담자 6명
            for n in NAMES:
                await click_any(page, "[data-action='client:open']", 300)
                try:
                    await page.fill('#cl-name', n, timeout=2500)
                except Exception:
                    pass
                await click_any(page, "[data-action='client:create']", 250)
            await click_any(page, "[data-action='modal:close']", 300)

            # 2) 4명에게 회기 하나씩 — 홈 오른쪽 기둥에서 내담자를 고르고 텍스트로 시작
            for n in NAMES[:4]:
                card = page.locator('.hs-cl', has_text=n).first
                await card.click(timeout=3000)
                await page.wait_for_timeout(200)
                await click_any(page, "[data-action='start:text']", 500)
                if not await page.evaluate("() => { const el = document.querySelector('[data-action=\"consent\"]'); return !!(el && el.checked); }"):
                    await page.locator('label.consent').first.click(timeout=2500)
                    await page.wait_for_timeout(200)
                await page.fill('#paste-text', PASTE, timeout=2500)
                await click_any(page, "[data-action='paste:create']", 700)
                got = await page.evaluate("() => ({ sess: !!document.querySelector('.sess-head'), name: (document.querySelector('.sess-head h1')||{}).innerText || '' })")
                print('   session:', n, got)
                # 회기를 만들면 전송 전 점검 모달이 뜹니다 — 닫고 홈으로
                if await page.locator('.overlay').count():
                    await click_any(page, "[data-action='modal:close']", 300)
                await page.locator('header .brand').click(timeout=3000)
                await page.wait_for_timeout(500)

            await page.wait_for_timeout(300)
            await page.screenshot(path=os.path.join(OUT, f'{name}.png'))
            info = await page.evaluate("""() => ({
              clients: [...document.querySelectorAll('.hs-cl:not(.hs-add-tile)')].map((e) => e.innerText.replace(/\\n/g, ' / ')),
              rows: [...document.querySelectorAll('.hs-row')].map((e) => e.innerText.replace(/\\n/g, ' / ')),
              docSW: document.documentElement.scrollWidth, vw: innerWidth,
            })""")
            print(name, info, errs[:2])
            await ctx.close()
        await b.close()
    httpd.shutdown()
    print('→', OUT)

asyncio.run(main())
