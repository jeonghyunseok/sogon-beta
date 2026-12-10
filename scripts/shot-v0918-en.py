import asyncio, os
LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright

OUT = '/workspace/projects/sogon-free-beta/shots-v0918'
BASE = 'http://127.0.0.1:8791/dist/index.html'


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        for w, h, name, theme in ((390, 844, 'en-390', 'light'), (320, 760, 'en-320', 'light'), (390, 844, 'en-390-dark', 'dark')):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=True, has_touch=True, device_scale_factor=2)
            page = await ctx.new_page()
            await page.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({lang:'en',theme:'%s'}));}catch(e){}" % theme)
            await page.goto(BASE + '?en=1', wait_until='load')
            await page.wait_for_timeout(900)
            await page.screenshot(path=f'{OUT}/{name}.png')
            print(name, await page.evaluate("""() => {
                const copy = document.querySelector('.hb-copy').getBoundingClientRect();
                const cta = document.querySelector('.hb-cta').getBoundingClientRect();
                const hint = document.querySelector('.hb-hint');
                const hr = hint.getBoundingClientRect();
                const lh = parseFloat(getComputedStyle(hint).lineHeight);
                return {copyW: Math.round(copy.width), ctaW: Math.round(cta.width), ctaRight: Math.round(cta.right),
                        hintW: Math.round(hr.width), hintRight: Math.round(hr.right), hintLines: Math.round(hr.height / lh)};
            }"""))
            await ctx.close()
        await b.close()

asyncio.run(main())
