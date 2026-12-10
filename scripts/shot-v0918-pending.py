import asyncio, os
LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright

OUT = '/workspace/projects/sogon-free-beta/shots-v0918'
BASE = 'http://127.0.0.1:8791/dist/index.html'
NAMES = ['김서연', '박준호', '이수민', '최다은', '정하람', '윤지우']


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream'])
        for w, h, name in ((320, 780, 'w320-pending-six'), (390, 844, 'w390-pending-six')):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True,
                                      device_scale_factor=2, permissions=['microphone'])
            page = await ctx.new_page()
            await page.goto(BASE + '?pending=1', wait_until='load')
            await page.wait_for_timeout(800)
            for nm in NAMES:
                await page.click('[data-action="client:open"]')
                await page.wait_for_timeout(320)
                await page.fill('#cl-name', nm)
                await page.click('[data-action="client:create"]')
                await page.wait_for_timeout(260)
            await page.click('.home-banner')
            await page.wait_for_timeout(1500)
            await page.click('.top .brand')
            await page.wait_for_timeout(1200)
            # 토스트를 걷어내고 찍습니다
            await page.evaluate("() => document.querySelectorAll('#toast-root .toast').forEach((t) => t.remove())")
            await page.screenshot(path=f'{OUT}/{name}.png')
            info = await page.evaluate("""() => {
                const d = document.documentElement;
                const card = document.querySelector('.rec-pending');
                const r = card ? card.getBoundingClientRect() : null;
                const btn = document.querySelector('.rec-pending .rp-acts .btn');
                const br = btn ? btn.getBoundingClientRect() : null;
                return {sw: d.scrollWidth, cw: d.clientWidth, docH: d.scrollHeight, vh: innerHeight,
                        cardW: r ? Math.round(r.width) : 0, cardH: r ? Math.round(r.height) : 0,
                        btnSW: btn ? btn.scrollWidth : 0, btnCW: btn ? btn.clientWidth : 0,
                        btnLabel: btn ? btn.innerText.trim() : ''};
            }""")
            print(name, info)
            await ctx.close()
        await b.close()

asyncio.run(main())
