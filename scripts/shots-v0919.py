"""v0.9.19 스크린샷 — 홈(0/1/6명·320/360/390/1280·라이트/다크·EN) + 녹음·일지·모달.

  python3 build.py && python3 scripts/shots-v0919.py
결과: shots-v0919/*.png
"""
import asyncio
import functools
import http.server
import os
import socketserver
import threading

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

DIST = os.path.join(HERE, "dist")
OUT = os.path.join(HERE, "shots-v0919")
PORT = 8895
BASE = f"http://127.0.0.1:{PORT}"
os.makedirs(OUT, exist_ok=True)

NAMES = ['김서연', '박준호', '이수민', '최다은', '정하람', '윤지우']

MEASURE = """() => {
  const out = {};
  const b = document.querySelector('.home-banner');
  if (b) { const r = b.getBoundingClientRect(); out.banner = {y: Math.round(r.y), h: Math.round(r.height), w: Math.round(r.width)}; }
  const cta = document.querySelector('.hb-cta');
  if (cta) { const r = cta.getBoundingClientRect();
    out.cta = {w: Math.round(r.width), h: Math.round(r.height), fs: getComputedStyle(cta).fontSize,
               bg: getComputedStyle(cta).backgroundColor, fg: getComputedStyle(cta).color,
               sw: cta.scrollWidth, cw: cta.clientWidth}; }
  const hint = document.querySelector('.hb-hint');
  if (hint) { const r = hint.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(hint).lineHeight);
    out.hint = {w: Math.round(r.width), h: Math.round(r.height), lines: Math.round(r.height / lh),
                text: hint.innerText.replace(/\\n/g, ' / '), overflow: hint.scrollWidth > hint.clientWidth + 1}; }
  out.doc = {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth};
  return out;
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=DIST)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def seed_clients(page, n):
    for name in NAMES[:n]:
        await page.click('[data-action="client:open"]')
        await page.wait_for_timeout(360)
        await page.fill('#cl-name', name)
        await page.click('[data-action="client:create"]')
        await page.wait_for_timeout(300)


async def snap(b, name, w=390, h=844, mob=True, theme='light', lang='ko', seed=0,
               mini=False, steps=(), full=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob,
                              device_scale_factor=2, permissions=['microphone'])
    page = await ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}"
        % (theme, lang))
    await page.goto(BASE + ('/mini/' if mini else '/index.html') + '?v=0919', wait_until='load')
    await page.wait_for_timeout(850)
    if seed:
        await seed_clients(page, seed)
        await page.evaluate("() => window.scrollTo(0,0)")
        await page.wait_for_timeout(250)
    for sel, wait in steps:
        try:
            await page.click(sel, timeout=3000)
            await page.wait_for_timeout(wait)
        except Exception as e:  # noqa: BLE001
            print('   step fail', sel, str(e)[:80])
    await page.screenshot(path=f'{OUT}/{name}.png', full_page=full)
    info = await page.evaluate(MEASURE)
    print(name, 'errs', errs[:2], 'cta', info.get('cta'), 'hint', info.get('hint'), 'doc', info.get('doc'))
    await ctx.close()
    return info


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox',
                                          '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream'])
        # 홈 — 폭·테마·언어·내담자 수
        for w, h in ((320, 780), (360, 800), (390, 844)):
            for seed in (0, 1, 6):
                await snap(b, f'home-{w}-{seed}명', w, h, True, 'light', 'ko', seed,
                           full=(w == 390))
        await snap(b, 'home-390-dark-0명', 390, 844, True, 'dark', 'ko', 0)
        await snap(b, 'home-390-dark-6명', 390, 844, True, 'dark', 'ko', 6)
        await snap(b, 'home-1280-0명', 1280, 900, False, 'light', 'ko', 0)
        await snap(b, 'home-1280-dark-6명', 1280, 900, False, 'dark', 'ko', 6)
        await snap(b, 'home-en-320', 320, 780, True, 'light', 'en', 0, full=False)
        await snap(b, 'home-en-390', 390, 844, True, 'light', 'en', 0)
        await snap(b, 'home-en-390-dark', 390, 844, True, 'dark', 'en', 0)
        await snap(b, 'home-en-1280', 1280, 900, False, 'light', 'en', 0)
        # 미니앱(마이크 차단 → 브라우저 링크)
        await snap(b, 'mini-390', 390, 844, True, 'light', 'ko', 0, mini=True, full=False)
        # 배너 클릭 → 녹음 화면
        await snap(b, 'record-390', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-banner="hero"]', 1400)])
        await snap(b, 'record-390-dark', 390, 844, True, 'dark', 'ko', 0,
                   steps=[('[data-banner="hero"]', 1400)])
        # 샘플 회기 — 축어록·일지·개념화
        await snap(b, 'sample-verbatim', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="start:sample"]', 1100)])
        await snap(b, 'sample-note', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="start:sample"]', 1100), ('[data-action="tab:note"]', 700)])
        await snap(b, 'sample-note-dark', 390, 844, True, 'dark', 'ko', 0,
                   steps=[('[data-action="start:sample"]', 1100), ('[data-action="tab:note"]', 700)])
        await snap(b, 'sample-concept', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="start:sample"]', 1100), ('[data-action="tab:concept"]', 700)])
        # 모달 — 설정·내담자·모드·내보내기
        await snap(b, 'modal-settings', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="modal:menu"]', 600), ('[data-action="modal:settings"]', 700)])
        await snap(b, 'modal-settings-dark', 390, 844, True, 'dark', 'ko', 0,
                   steps=[('[data-action="modal:menu"]', 600), ('[data-action="modal:settings"]', 700)])
        await snap(b, 'modal-clients', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="client:open"]', 700)])
        await snap(b, 'modal-modes', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="modal:modes"]', 700)])
        await snap(b, 'modal-export', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="start:sample"]', 1100), ('[data-action="modal:export"]', 700)])
        await snap(b, 'start-text', 390, 844, True, 'light', 'ko', 0,
                   steps=[('[data-action="start:text"]', 700)])
        await b.close()
    httpd.shutdown()
    print('SHOTS DONE')


asyncio.run(main())
