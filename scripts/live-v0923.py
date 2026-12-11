#!/usr/bin/env python3
"""v0.9.23 라이브 확인 — https://jeonghyunseok.github.io/sogon-beta/

  python3 scripts/live-v0923.py

라이브에서 실제로 도는지: 버전 · 풀패키지 A4 · 가림 확인 · 회기 누적(두 번째 회기)
· 첫 화면 회귀 · 콘솔 오류. 스크린샷은 shots-v0923/live-*.png.
"""
import asyncio
import json
import os

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'shots-v0923')
os.makedirs(OUT, exist_ok=True)
LIVE = 'https://jeonghyunseok.github.io/sogon-beta/'

PASTE = """상담자: 지난주에 하루 한 줄 기록은 어떻게 되셨어요?
내담자: 세 번은 썼어요. 화요일엔 또 팀장님한테 못난 소리 들었는데 그걸 적었어요.
상담자: 그 순간을 적어 두니 어땠어요?
내담자: 적고 나서 보니까 또 내 탓으로 끝나 있더라고요. 자책하는 말이 계속 나와요.
상담자: 그 문장을 읽으면서 몸은 어땠어요?
내담자: 어깨가 올라가고 심장이 좀 빨랐어요. 요즘 잠도 다시 안 와요.
상담자: 지난 회기에 이어서, 그 문장이 언제 배운 말인지 같이 볼까요?
내담자: 엄마가 늘 하던 말이에요. 그게 제 말이 된 것 같아요.
"""

RESULTS = []


def ok(name, passed, detail=''):
    RESULTS.append((name, bool(passed), detail))
    print(('  ✓ ' if passed else '  ✗ ') + name + (f' — {detail}' if detail else ''))


async def tap(page, action, timeout=8000):
    await page.locator(f"[data-action='{action}']:visible").first.click(timeout=timeout)


async def close_all(page):
    for _ in range(4):
        if not await page.evaluate("() => document.querySelectorAll('.overlay').length"):
            return
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(380)


async def open_ctx(b, w=390, h=844, lang='ko'):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'light', lang:'%s'}));}catch(e){}" % lang)
    page = await ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(LIVE, wait_until='load')
    await page.wait_for_timeout(1200)
    return ctx, page, errors


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])

        # 1) 첫 화면 · 버전 · 결제 문구 0
        ctx, page, errors = await open_ctx(b)
        await page.wait_for_timeout(1500)
        meta = await page.evaluate("() => (document.querySelector('meta[name=app-version]')||{}).content")
        ok('라이브 버전 0.9.23', meta == '0.9.23', str(meta))
        home = await page.inner_text('body')
        banned = ['결제', '요금제', '구독', '19,900', '24,900']
        ok('첫 화면 결제 문구 0건', not [w for w in banned if w in home])
        await page.screenshot(path=os.path.join(OUT, 'live-home.png'))
        ok('콘솔 오류 0건(첫 화면)', len(errors) == 0, ' | '.join(errors[:2]))

        # 2) 샘플 → 풀패키지 A4
        await page.click("[data-action='start:sample']", timeout=10000)
        await page.wait_for_timeout(1000)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(400)
        body = await page.inner_text('.modal')
        ok('라이브 내보내기 — 풀패키지', '가림 확인' in body and '풀패키지 A4' in body)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(1200)
        doc = await page.inner_text('.a4')
        ok('라이브 풀패키지 — 5절', all(w in doc for w in ['회기 정보', '상담일지', '사례개념화', '축어록', '비식별화 처리 내역']))
        ok('라이브 풀패키지 — 원본 없음', '김서연' not in doc)
        await page.screenshot(path=os.path.join(OUT, 'live-pack-a4.png'))
        await close_all(page)

        # 3) 가림 확인
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'modal:supmask')
        await page.wait_for_timeout(500)
        mask = await page.inner_text('.modal')
        ok('라이브 가림 확인', '내담자' in mask and '건' in mask)
        await page.screenshot(path=os.path.join(OUT, 'live-mask.png'))
        await close_all(page)

        # 4) 같은 내담자의 다음 회기 → 누적 맥락
        await tap(page, 'client:open')
        await page.wait_for_timeout(450)
        await page.evaluate("""() => {
          const card = [...document.querySelectorAll('.cl-card')].find((c) => c.innerText.includes('내담자 A'));
          [...card.querySelectorAll('button')].find((x) => (x.dataset.action || '').startsWith('client:new-session:')).click();
        }""")
        await page.wait_for_timeout(800)
        await tap(page, 'start:text')
        await page.wait_for_timeout(600)
        if not await page.evaluate("() => { const el = document.querySelector('[data-action=\"consent\"]'); return !!(el && el.checked); }"):
            await page.locator('label.consent').first.click(timeout=4000)
            await page.wait_for_timeout(200)
        await page.fill('#paste-text', PASTE, timeout=5000)
        await tap(page, 'paste:create', 1500)
        if await page.locator("[data-action='audit:send']:visible").count():
            await tap(page, 'audit:send', 400)
        for _ in range(60):
            await page.wait_for_timeout(500)
            if await page.evaluate("() => !document.querySelector('.busy') && document.querySelector('[data-edit=\"note/s/0/text\"]')"):
                break
        await page.wait_for_timeout(500)
        bar = await page.evaluate("() => { const el = document.querySelector('.cont-bar'); return el ? el.innerText.replace(/\\s+/g, ' ') : ''; }")
        ok('라이브 이전 회기 줄', '이전 1회기' in bar, bar[:70])
        note = await page.inner_text('.sheet-wrap') if await page.locator('.sheet-wrap').count() else ''
        await tap(page, 'tab:concept')
        await page.wait_for_timeout(500)
        concept = await page.inner_text('.sheet-wrap')
        # 무료 AI가 답할 때는 문장으로, 기기 초안일 때는 ‘회기 간 맥락’ 절로 이어집니다.
        ok('라이브 초안 — 회기 간 맥락', ('회기 간 맥락' in concept) or ('이전 회기' in (note + concept)),
           concept.replace('\n', ' ')[:70])
        await tap(page, 'continuity:open')
        await page.wait_for_timeout(500)
        modal = await page.inner_text('.modal')
        ok('라이브 맥락 화면', '3회기' in modal and ('정서 강도 흐름' in modal or '이전 회기 과제' in modal),
           modal.replace('\n', ' / ')[:90])
        await page.screenshot(path=os.path.join(OUT, 'live-continuity.png'))
        await close_all(page)
        ok('콘솔 오류 0건(세션)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        # 5) PC 화면
        ctx, page, errors = await open_ctx(b, 1280, 900)
        await page.click("[data-action='start:sample']", timeout=10000)
        await page.wait_for_timeout(1000)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(1000)
        ov = await page.evaluate("() => ({ W: innerWidth, sw: document.documentElement.scrollWidth })")
        ok('라이브 1280 가로 넘침 없음', ov['sw'] <= ov['W'] + 1, json.dumps(ov))
        await page.screenshot(path=os.path.join(OUT, 'live-pack-1280.png'))
        ok('콘솔 오류 0건(1280)', len(errors) == 0, ' | '.join(errors[:2]))
        await ctx.close()
        await b.close()

    failed = [r for r in RESULTS if not r[1]]
    print(f'\n{len(RESULTS) - len(failed)}/{len(RESULTS)} 통과')
    for name, _, detail in failed:
        print('  -', name, detail)
    return 0 if not failed else 1


raise SystemExit(asyncio.run(main()))
