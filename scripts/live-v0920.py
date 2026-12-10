"""v0.9.20 라이브(GitHub Pages) 확인 — 버전·OG 메타·카드 파일·가로 넘침·알림 폭."""
import asyncio
import hashlib
import os
import sys
import urllib.request

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

OUT = '/workspace/projects/sogon-free-beta/shots-v0920'
URL = 'https://jeonghyunseok.github.io/sogon-beta/?v=0920live'
OG = 'https://jeonghyunseok.github.io/sogon-beta/og-image.png?v=0.9.20'


async def main():
    ok = True
    req = urllib.request.Request(OG, headers={'User-Agent': 'sogon-qa'})
    with urllib.request.urlopen(req, timeout=30) as r:
        body = r.read()
        live_sha = hashlib.sha256(body).hexdigest()
        print('og-image', r.status, len(body), 'bytes', live_sha[:16], r.headers.get('Content-Type'))
    local_sha = hashlib.sha256(open('/workspace/projects/sogon-free-beta/og-image.png', 'rb').read()).hexdigest()
    print('og-image local same:', live_sha == local_sha)

    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        for w, h, name, theme, mob in ((390, 844, 'live-390', 'light', True),
                                       (390, 844, 'live-390-dark', 'dark', True),
                                       (1280, 800, 'live-1280', 'light', False)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, device_scale_factor=2)
            page = await ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            await page.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s'}));}catch(e){}" % theme)
            await page.goto(URL, wait_until='load')
            await page.wait_for_timeout(1500)
            info = await page.evaluate("""() => {
              const m = (n) => document.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.content || '';
              return {
                version: m('app-version'),
                ogImage: m('og:image'), ogTitle: m('og:title'), ogAlt: m('og:image:alt'),
                twImage: m('twitter:image'),
                docSW: document.documentElement.scrollWidth, bodySW: document.body.scrollWidth, inner: innerWidth
              };
            }""")
            print(f'[{name}]', info, 'errs=', errs[:2])
            if info['version'] != '0.9.20' or 'v=0.9.20' not in info['ogImage'] or info['twImage'] != info['ogImage']:
                ok = False
            if info['docSW'] > info['inner'] or info['bodySW'] > info['inner']:
                ok = False
            if '녹음 하나면 충분해요' in info['ogAlt']:
                ok = False
            await page.screenshot(path=f'{OUT}/{name}.png')
            if w == 390 and theme == 'light':
                await page.evaluate("""() => {
                  document.querySelector('#toast-root').innerHTML =
                    '<div class="toast ok" role="status"><span class="ic">✓</span><span>샘플 회기를 열었어요. 실제 변환이 아니에요.</span></div>';
                  const f = document.querySelector('.floaters');
                  const d = document.createElement('div');
                  d.className = 'busy-strip';
                  d.innerHTML = '<span class="spin"></span><span>받아쓰기 파일 준비 중 76% · 42/56MB</span>';
                  f.prepend(d);
                }""")
                await page.wait_for_timeout(200)
                m = await page.evaluate("""() => {
                  const t = document.querySelector('#toast-root .toast').getBoundingClientRect();
                  const s = document.querySelector('.busy-strip').getBoundingClientRect();
                  return { toastW: Math.round(t.width), busyW: Math.round(s.width) };
                }""")
                print('  bottom bars:', m)
                if m['toastW'] < 340 or m['busyW'] < 340:
                    ok = False
                await page.screenshot(path=f'{OUT}/live-390-floaters.png')
                # 내담자 카드 줄 안쪽 가로 스크롤은 그대로
                await page.goto(URL, wait_until='load')
                await page.wait_for_timeout(900)
                await page.click("[data-action='start:sample']")
                await page.wait_for_timeout(900)
                await page.screenshot(path=f'{OUT}/live-390-session.png')
                s = await page.evaluate("() => ({ docSW: document.documentElement.scrollWidth, inner: innerWidth })")
                print('  session:', s)
                if s['docSW'] > s['inner']:
                    ok = False
            await ctx.close()
        await b.close()
    print('LIVE OK' if ok else 'LIVE FAIL')
    return 0 if ok else 1

sys.exit(asyncio.run(main()))
