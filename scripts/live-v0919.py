"""라이브(GitHub Pages) 확인 — v0.9.19 배너 버튼·녹음 정지·팔레트."""
import asyncio, os, sys
LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright

OUT = '/workspace/projects/sogon-free-beta/shots-v0919'
URL = 'https://jeonghyunseok.github.io/sogon-beta/?v=0919live'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream'])
        ok = True
        for w, h, name, theme, mob in ((390, 844, 'live-390-light', 'light', True),
                                       (390, 844, 'live-390-dark', 'dark', True),
                                       (1280, 800, 'live-1280-light', 'light', False)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob,
                                      device_scale_factor=2, permissions=['microphone'])
            page = await ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            await page.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s'}));}catch(e){}" % theme)
            await page.add_init_script("""(() => { window.__tracks = [];
                const md = navigator.mediaDevices;
                if (!md) return;
                const orig = md.getUserMedia.bind(md);
                md.getUserMedia = async (c) => { const s = await orig(c); s.getTracks().forEach((t) => window.__tracks.push(t)); return s; };
            })();""")
            await page.goto(URL, wait_until='load')
            await page.wait_for_timeout(1500)
            await page.screenshot(path=f'{OUT}/{name}.png')
            ver = await page.evaluate("() => document.querySelector('meta[name=\"app-version\"]')?.content")
            tag = await page.evaluate("() => document.querySelector('.home-banner')?.tagName")
            cta = await page.evaluate("() => document.querySelector('.hb-cta-t')?.innerText")
            print(f'{name}: version={ver} banner={tag} cta={cta} errs={errs[:2]}')
            cta_bg = await page.evaluate("() => getComputedStyle(document.querySelector('.hb-cta')).backgroundColor")
            hint = await page.evaluate("() => document.querySelector('.hb-hint')?.innerText.trim()")
            brand = await page.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--brand-600').trim()")
            print(f'  cta={cta_bg} hint={hint} brand={brand}')
            if ver != '0.9.19' or tag != 'BUTTON' or cta_bg != 'rgb(36, 30, 27)' or brand.upper() != '#BC4830':
                ok = False
            if w == 390 and theme == 'light':
                await page.click('.home-banner')
                await page.wait_for_timeout(1600)
                live = await page.evaluate("() => ({rec: !!document.querySelector('.mic-live'),\n                    live: (window.__tracks||[]).filter((t)=>t.readyState==='live').length})")
                print('  after banner click:', live)
                await page.screenshot(path=f'{OUT}/live-recording.png')
                await page.click('.top .brand')
                await page.wait_for_timeout(900)
                after = await page.evaluate("() => ({rec: !!document.querySelector('.mic-live'),\n                    live: (window.__tracks||[]).filter((t)=>t.readyState==='live').length,\n                    pending: !!document.querySelector('.rec-pending')})")
                print('  after home:', after)
                await page.screenshot(path=f'{OUT}/live-home-stopped.png')
                if not (live['rec'] and live['live'] == 1 and not after['rec'] and after['live'] == 0 and after['pending']):
                    ok = False
            await ctx.close()
        await b.close()
        print('LIVE OK' if ok else 'LIVE FAIL')
        return 0 if ok else 1

sys.exit(asyncio.run(main()))
