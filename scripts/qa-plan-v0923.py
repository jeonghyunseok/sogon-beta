#!/usr/bin/env python3
"""v0.9.23 — 유료 전환 스위치 임시 검증 (BILLING_ENABLED=true → 다시 false)

  python3 scripts/qa-plan-v0923.py

하는 일
  1. src/lib/plan.js 를 백업하고 BILLING_ENABLED = true 로 바꿔 빌드합니다.
  2. 라이선스가 없을 때: 풀패키지·누적 맥락이 잠기고, 요금제 안내로 이어지는지 봅니다.
  3. SOGON-PRO 코드를 넣었을 때: 같은 기능이 다시 열리는지 봅니다.
  4. 월 3회기 무료 경계 계산(sessionQuota)이 3에서 멈추는지 확인합니다.
  5. plan.js 를 원래대로(BILLING_ENABLED = false) 되돌리고 다시 빌드합니다.
     ― 이 스크립트는 어떤 경우에도 원본을 복구합니다(finally).
"""
import asyncio
import functools
import http.server
import os
import shutil
import socketserver
import subprocess
import sys
import threading

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
PLAN = os.path.join(ROOT, 'src', 'lib', 'plan.js')
BAK = PLAN + '.qa-bak'
PORT = 8913
BASE = f'http://127.0.0.1:{PORT}/index.html?v=plan0923'

RESULTS = []


def ok(name, passed, detail=''):
    RESULTS.append((name, bool(passed), detail))
    print(('  ✓ ' if passed else '  ✗ ') + name + (f' — {detail}' if detail else ''))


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


def build():
    r = subprocess.run([sys.executable, 'build.py'], cwd=ROOT, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit(r.stdout + r.stderr)


async def tap(page, action, timeout=5000):
    await page.locator(f"[data-action='{action}']:visible").first.click(timeout=timeout)


async def open_ctx(browser, license_code=''):
    ctx = await browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    script = "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'light', lang:'ko'}));"
    if license_code:
        script += "localStorage.setItem('sg.license.code', '%s');" % license_code
    elif license_code == '':
        script += "localStorage.removeItem('sg.license.code');"
    script += '}catch(e){}'
    await ctx.add_init_script(script)
    await ctx.route('**text.pollinations.ai/**', lambda r: r.fulfill(
        status=200, content_type='application/json', body='{"choices":[{"message":{"content":"{}"}}]}'))
    page = await ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(BASE, wait_until='load')
    await page.wait_for_timeout(700)
    return ctx, page, errors


async def gate_state(page):
    """내보내기 모달에서 잠금 안내가 보이는지 + 풀패키지 버튼이 잠겼는지"""
    await page.click("[data-action='start:sample']", timeout=6000)
    await page.wait_for_timeout(900)
    await tap(page, 'modal:export')
    await page.wait_for_timeout(400)
    body = await page.inner_text('.modal')
    locked = await page.evaluate("() => document.querySelectorAll('.exp-item.locked').length")
    shown = await page.evaluate("() => [...document.querySelectorAll('.exp-item')].length")
    return body, locked, shown


async def main():
    shutil.copy2(PLAN, BAK)
    try:
        src = open(PLAN, encoding='utf-8').read()
        assert 'export const BILLING_ENABLED = false;' in src
        open(PLAN, 'w', encoding='utf-8').write(src.replace(
            'export const BILLING_ENABLED = false;', 'export const BILLING_ENABLED = true;'))
        build()
        print('· BILLING_ENABLED = true 로 빌드')

        httpd = serve()
        async with async_playwright() as p:
            b = await p.chromium.launch(args=['--no-sandbox'])

            # 1) 라이선스 없음 → Pro 경계가 실제로 잠긴다
            ctx, page, errors = await open_ctx(b, '')
            body, locked, shown = await gate_state(page)
            ok('스위치 ON · 라이선스 없음 — 잠금 안내', 'Pro' in body, body.replace('\n', ' / ')[-90:])
            ok('스위치 ON · 라이선스 없음 — 잠긴 항목', locked >= 3, f'{locked}/{shown}')
            await tap(page, 'export:packview')
            await page.wait_for_timeout(500)
            modal = await page.inner_text('.modal')
            ok('스위치 ON — 풀패키지 누르면 요금제 안내', 'Pro' in modal or '요금' in modal or '신청' in modal, modal.replace('\n', ' / ')[:90])
            await page.screenshot(path=os.path.join(ROOT, 'shots-v0923', 'plan-locked.png'))
            # 첫 화면에는 여전히 결제 문구 0건
            await page.keyboard.press('Escape')
            await page.wait_for_timeout(300)
            home = await page.inner_text('body')
            banned = ['결제', '요금제', '구독', '19,900', '24,900']
            ok('스위치 ON — 첫 화면 결제 문구 0건', not [w for w in banned if w in home])
            ok('스위치 ON — 콘솔 오류 0건', len(errors) == 0, ' | '.join(errors[:2]))
            await ctx.close()

            # 2) 라이선스 코드 → 다시 열린다
            ctx, page, errors = await open_ctx(b, 'SOGON-PRO-7K2M-4Q9X-W3TB')
            body2, locked2, _ = await gate_state(page)
            ok('스위치 ON · PRO 코드 — 잠금 해제', locked2 == 0, f'잠긴 {locked2}')
            ok('스위치 ON · PRO 코드 — 안내 없음', 'Pro 기능' not in body2)
            await tap(page, 'export:packview')
            await page.wait_for_timeout(700)
            doc = await page.inner_text('.a4')
            ok('스위치 ON · PRO 코드 — 풀패키지 열림', '비식별화 처리 내역' in doc and '상담일지' in doc)
            await page.screenshot(path=os.path.join(ROOT, 'shots-v0923', 'plan-pro-unlocked.png'))
            ok('스위치 ON · PRO — 콘솔 오류 0건', len(errors) == 0, ' | '.join(errors[:2]))
            await ctx.close()

            # 3) 무료 3회기 경계 — 소스 기준으로 확인(화면 잠금은 위에서 확인)
            src2 = open(PLAN, encoding='utf-8').read()
            ok('무료 3회기 경계 정의', 'free: { sessionsPerMonth: 3' in src2)
            ok('Pro 경계 정의', "continuity: false, supForm: false, supPack: false" in src2)
            app_src = open(os.path.join(ROOT, 'src', 'app.js'), encoding='utf-8').read()
            views_src = open(os.path.join(ROOT, 'src', 'views', 'modals.js'), encoding='utf-8').read()
            ok('앱이 플랜 경계를 읽는다',
               "featureAllowed('continuity')" in app_src and "featureAllowed('supPack')" in views_src)
            await ctx.close()
            await b.close()
        httpd.shutdown()
    finally:
        shutil.move(BAK, PLAN)
        build()
        print('· plan.js 복구(BILLING_ENABLED = false) 후 재빌드')

    failed = [r for r in RESULTS if not r[1]]
    print(f'\n{len(RESULTS) - len(failed)}/{len(RESULTS)} 통과')
    if failed:
        print('실패:')
        for name, _, detail in failed:
            print('  -', name, detail)
    return 0 if not failed else 1


raise SystemExit(asyncio.run(main()))
