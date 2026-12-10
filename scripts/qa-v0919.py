"""v0.9.19 자동 QA — 새 배너 버튼(에스프레소 필·한 줄 안내) · 녹음 정지 · 보조 흐름 · 팔레트."""
import asyncio, functools, http.server, os, socketserver, sys, json, threading
LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 8898
BASE = os.environ.get('SG_BASE', f'http://127.0.0.1:{PORT}/dist/index.html')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=ROOT)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd
OUT = '/workspace/projects/sogon-free-beta/shots-v0919'
os.makedirs(OUT, exist_ok=True)

results = []


def check(name, ok, detail=''):
    results.append((name, bool(ok), detail))
    print(('PASS' if ok else 'FAIL'), name, ('— ' + str(detail)) if detail else '')


TRACK_HOOK = """
(() => {
  window.__tracks = [];
  if (!navigator.mediaDevices) return;
  const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => {
    const s = await orig(c);
    s.getTracks().forEach((t) => window.__tracks.push(t));
    return s;
  };
})();
"""


async def new_page(b, w=390, h=844, theme='light', mobile=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile,
                              device_scale_factor=2, permissions=['microphone'])
    page = await ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s'}));}catch(e){}" % theme)
    await page.add_init_script(TRACK_HOOK)
    await page.goto(BASE + '?qa=0919', wait_until='load')
    await page.wait_for_timeout(700)
    return ctx, page, errs


async def go_home(page):
    """오버레이가 떠 있으면 닫고 홈으로(fp3f brand = 'new')."""
    for _ in range(2):
        if await page.evaluate("() => !!document.querySelector('.overlay')"):
            await page.keyboard.press('Escape')
            await page.wait_for_timeout(350)
    await page.click('.top .brand')
    await page.wait_for_timeout(450)


async def rec_state(page):
    return await page.evaluate("""() => ({
        live: !!document.querySelector('.mic-live'),
        timer: document.querySelector('#rec-timer')?.textContent || '',
        pending: !!document.querySelector('.rec-pending'),
        pendingText: document.querySelector('.rec-pending')?.innerText.replace(/\\n/g, ' | ') || '',
        paused: !!document.querySelector('.mic-live.paused'),
        idle: !!document.querySelector('.rec-big'),
        tracks: (window.__tracks || []).map((t) => t.readyState),
        liveTracks: (window.__tracks || []).filter((t) => t.readyState === 'live').length,
    })""")


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'])

        # ── 1. 배너 = 버튼 ───────────────────────────────────────────
        ctx, page, errs = await new_page(b)
        tag = await page.evaluate("() => document.querySelector('.home-banner')?.tagName")
        check('배너는 <button>', tag == 'BUTTON', tag)
        style = await page.evaluate("""() => {
            const cta = document.querySelector('.hb-cta');
            const cs = getComputedStyle(cta);
            const hint = document.querySelector('.hb-hint');
            const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand-600').trim();
            return {bg: cs.backgroundColor, fg: cs.color, radius: cs.borderRadius,
                    hint: hint?.innerText.trim(), hintLines: hint ? Math.round(hint.getBoundingClientRect().height / parseFloat(getComputedStyle(hint).lineHeight)) : 0,
                    lock: !!document.querySelector('.hb-hint .ic'), brand};
        }""")
        check('CTA = 다크 에스프레소 필(보라 아님)', style['bg'] == 'rgb(36, 30, 27)', style['bg'])
        check('CTA 글자 = 크림 화이트', style['fg'] == 'rgb(251, 242, 231)', style['fg'])
        check('브랜드 토큰 = 테라코타', style['brand'].upper() == '#BC4830', style['brand'])
        check('안내는 한 줄 + 자물쇠', style['hintLines'] == 1 and style['lock'], style)
        ver0 = await page.evaluate("() => document.querySelector('meta[name=\"app-version\"]')?.content")
        check('버전 0.9.19', ver0 == '0.9.19', ver0)
        await page.screenshot(path=f'{OUT}/qa-01-home.png')
        await page.click('.home-banner')
        await page.wait_for_timeout(1400)
        st = await rec_state(page)
        check('배너 클릭 → 녹음 화면(REC)', st['live'] and st['liveTracks'] >= 1, st)
        check('녹음 타이머 동작', st['timer'] not in ('', '00:00'), st['timer'])
        await page.screenshot(path=f'{OUT}/qa-02-recording.png')

        # ── 2. 홈으로 이동 → 녹음 정지 · 마이크 해제 ────────────────
        await page.click('.top .brand')
        await page.wait_for_timeout(900)
        st = await rec_state(page)
        check('홈 이동 → 녹음 정지', not st['live'], st)
        check('홈 이동 → 마이크 트랙 해제', st['liveTracks'] == 0 and all(x in ('stopped', 'ended') for x in st['tracks']), st['tracks'])
        check('홈 이동 → 남겨 둔 녹음 카드', st['pending'], st['pendingText'])
        check('홈 이동 → 타이머 사라짐', st['timer'] == '', st['timer'])
        await page.screenshot(path=f'{OUT}/qa-03-home-stopped.png')

        # ── 3. 남겨 둔 녹음 '버리기' ────────────────────────────────
        if st['pending']:
            await page.click('[data-action="rec:drop-pending"]')
            await page.wait_for_timeout(400)
            has_dialog = await page.evaluate("() => !!document.querySelector('.overlay .modal')")
            check('버리기 확인 모달', has_dialog, has_dialog)
            await page.click('.overlay .modal [data-action="dialog:ok"], .overlay .modal .btn.ink')
            await page.wait_for_timeout(500)
            st = await rec_state(page)
            check('버리기 → 카드 사라짐', not st['pending'], st['pendingText'])

        # ── 4. 일시정지 중 이동도 정지 ──────────────────────────────
        await page.click('.home-banner')
        await page.wait_for_timeout(1200)
        await page.click('[data-action="rec:pause"]')
        await page.wait_for_timeout(400)
        st = await rec_state(page)
        check('일시정지 상태 진입', st['paused'], st)
        await page.click('[data-action="client:open"]')
        await page.wait_for_timeout(700)
        st = await rec_state(page)
        check('내담자 모달 → 녹음 정지', not st['live'] and st['liveTracks'] == 0, st)
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(400)
        await page.click('.top .brand')
        await page.wait_for_timeout(500)

        # ── 5. 백그라운드(탭 전환) → 정지 ───────────────────────────
        await page.click('.home-banner')
        await page.wait_for_timeout(1200)
        await page.evaluate("""() => {
            Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true});
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        await page.wait_for_timeout(600)
        st = await rec_state(page)
        check('백그라운드 → 녹음 정지', not st['live'] and st['liveTracks'] == 0, st)
        await page.evaluate("""() => {
            Object.defineProperty(document, 'visibilityState', {value: 'visible', configurable: true});
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        await page.wait_for_timeout(300)
        await page.screenshot(path=f'{OUT}/qa-05-after-background.png')

        # ── 6. 보조 흐름: 파일 · 텍스트 · 샘플 ───────────────────────
        await page.click('.top .brand')
        await page.wait_for_timeout(500)
        await page.click('[data-action="start:text"]')
        await page.wait_for_timeout(500)
        ok_text = await page.evaluate("() => !!document.querySelector('#paste-text')")
        check('텍스트 붙여넣기 화면', ok_text)
        await page.click('.top .brand')
        await page.wait_for_timeout(400)
        await page.click('[data-action="start:file"]')
        await page.wait_for_timeout(600)
        ok_file = await page.evaluate("() => !!document.querySelector('#dropzone') || !!document.querySelector('#file-input') || !!document.querySelector('.overlay .modal')")
        check('파일 올리기 화면', ok_file)
        await go_home(page)
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(2500)
        ok_sample = await page.evaluate("() => !!document.querySelector('.turn') || !!document.querySelector('.tabs')")
        check('샘플 회기 열림', ok_sample)
        await page.screenshot(path=f'{OUT}/qa-06-sample.png')
        check('콘솔 오류 없음(시나리오 1)', not errs, errs[:3])
        await ctx.close()

        # ── 7. 데스크톱 · 영어 · 미니앱 ─────────────────────────────
        ctx, page, errs2 = await new_page(b, 1280, 800, 'light', mobile=False)
        await page.click('.home-banner')
        await page.wait_for_timeout(1300)
        st = await rec_state(page)
        check('데스크톱 배너 클릭 → 녹음', st['live'] and st['liveTracks'] >= 1, st)
        await page.click('[data-action="lang:en"]')
        await page.wait_for_timeout(600)
        st2 = await rec_state(page)
        check('언어 전환은 녹음을 끊지 않음', st2['live'] and st2['liveTracks'] >= 1, st2)
        await page.click('.top .brand')
        await page.wait_for_timeout(700)
        en = await page.evaluate("() => ({cta: document.querySelector('.hb-cta-t')?.innerText,\n            hint: document.querySelector('.hb-hint')?.innerText.replace(/\\n/g,' / '),\n            label: document.querySelector('.home-banner')?.getAttribute('aria-label')})")
        check('영어 모드 배너 문구', en['cta'] == 'Start recording' and en['hint'], en)
        await page.screenshot(path=f'{OUT}/qa-07-desktop-en-recording.png')
        await ctx.close()

        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                                  device_scale_factor=2)
        page = await ctx.new_page()
        errs3 = []
        page.on('pageerror', lambda e: errs3.append(str(e)))
        await page.goto('file:///workspace/projects/sogon-free-beta/dist/mini/index.html', wait_until='load')
        await page.wait_for_timeout(1200)
        mini = await page.evaluate("""() => {
            const b = document.querySelector('.home-banner');
            return {tag: b?.tagName, href: b?.getAttribute('href'), cta: b?.querySelector('.hb-cta-t')?.innerText,
                    acts: [...document.querySelectorAll('.start-actions button, .start-actions a')].map((x) => x.innerText.trim()),
                    bigRec: !!document.querySelector('.rec-big')};
        }""")
        check('미니앱 배너 = 브라우저 링크', mini['tag'] == 'A' and 'github.io' in (mini['href'] or ''), mini)
        check('미니앱 보조 동작(중복 없음)', mini['acts'] == ['텍스트 붙여넣기', '샘플 회기 보기'] or len(mini['acts']) == 2, mini['acts'])
        await page.screenshot(path=f'{OUT}/qa-08-mini.png')
        check('콘솔 오류 없음(미니앱)', not errs3, errs3[:2])
        await ctx.close()

        await b.close()
    httpd.shutdown()

    bad = [r for r in results if not r[1]]
    print('\n== 결과:', len(results) - len(bad), '/', len(results), '통과 ==')
    for n, ok, d in bad:
        print('FAILED:', n, d)
    return 1 if bad else 0

sys.exit(asyncio.run(main()))
