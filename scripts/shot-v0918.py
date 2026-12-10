import asyncio, os, sys
LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright

OUT = '/workspace/projects/sogon-free-beta/shots-v0918'
BASE = os.environ.get('SG_BASE', 'http://127.0.0.1:8791/dist/index.html')
os.makedirs(OUT, exist_ok=True)

NAMES = ['김서연', '박준호', '이수민', '최다은', '정하람', '윤지우']

MEASURE = """() => {
  const out = {};
  const b = document.querySelector('.home-banner');
  if (b) { const r = b.getBoundingClientRect(); out.banner = {y: Math.round(r.y), h: Math.round(r.height)}; }
  const cta = document.querySelector('.hb-cta');
  if (cta) { const r = cta.getBoundingClientRect();
    out.cta = {w: Math.round(r.width), h: Math.round(r.height), fs: getComputedStyle(cta).fontSize,
               lines: Math.round(r.height / parseFloat(getComputedStyle(cta).lineHeight || '1'))}; }
  out.hint = (() => { const h = document.querySelector('.hb-hint'); if (!h) return null;
    const r = h.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(h).lineHeight);
    return {w: Math.round(r.width), lines: Math.round(r.height / lh), text: h.innerText.replace(/\\n/g, ' / ')}; })();
  out.acts = [...document.querySelectorAll('.act-row .act')].map((a) => {
    const r = a.getBoundingClientRect(); const s = a.querySelector('span');
    const sr = s.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(s).lineHeight);
    return {label: s.innerText.trim(), w: Math.round(r.width), h: Math.round(r.height),
            sw: a.scrollWidth, cw: a.clientWidth, lines: Math.round(sr.height / lh),
            fs: getComputedStyle(s).fontSize};
  });
  out.quiet = (() => { const q = document.querySelector('.act-quiet'); if (!q) return null;
    return {fs: getComputedStyle(q).fontSize, h: Math.round(q.getBoundingClientRect().height)}; })();
  out.tiles = [...document.querySelectorAll('.cl-tile')].map((t) => {
    const b = t.querySelector('b'); const r = t.getBoundingClientRect();
    return {label: b ? b.innerText.trim() : '', w: Math.round(r.width), h: Math.round(r.height),
            fs: b ? getComputedStyle(b).fontSize : '', sw: t.scrollWidth, cw: t.clientWidth};
  });
  out.doc = {sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
             vh: innerHeight, docH: document.documentElement.scrollHeight};
  return out;
}"""


async def seed_clients(page, n):
    """내담자를 UI 로 만듭니다(초안은 암호화되어 밖에서 넣을 수 없고, 한 명 추가하면 모달이 닫힙니다)."""
    for name in NAMES[:n]:
        await page.click('[data-action="client:open"]')
        await page.wait_for_timeout(380)
        await page.fill('#cl-name', name)
        await page.click('[data-action="client:create"]')
        await page.wait_for_timeout(320)


async def snap(b, w, h, name, mob, theme, seed='empty', tag='', verbose=True):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=mob, has_touch=mob, device_scale_factor=2)
    page = await ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s'}));}catch(e){}" % theme)
    await page.goto(BASE + '?v=0918' + tag, wait_until='load')
    await page.wait_for_timeout(800)
    if seed in ('one', 'six'):
        await seed_clients(page, 1 if seed == 'one' else 6)
        await page.evaluate("() => window.scrollTo(0,0)")
        await page.wait_for_timeout(200)
    await page.screenshot(path=f'{OUT}/{name}.png')
    info = await page.evaluate(MEASURE)
    print(name, 'errs', errs[:2])
    if verbose:
        print('   banner', info.get('banner'), 'cta', info.get('cta'), 'hint', info.get('hint'))
        print('   acts', info.get('acts'), 'quiet', info.get('quiet'))
        print('   tiles', info.get('tiles'), 'doc', info.get('doc'))
    await ctx.close()
    return info


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        for w, h, tag in ((320, 780, 'w320'), (360, 800, 'w360'), (390, 844, 'w390')):
            for seed in ('empty', 'one', 'six'):
                await snap(b, w, h, f'{tag}-{seed}', True, 'light', seed, verbose=(w != 320 or seed == 'empty'))
        await snap(b, 390, 844, 'w390-dark-six', True, 'dark', 'six')
        await snap(b, 390, 844, 'w390-dark-empty', True, 'dark', 'empty')
        await snap(b, 1280, 800, 'd-light-empty', False, 'light', 'empty')
        await snap(b, 1280, 800, 'd-dark-six', False, 'dark', 'six')
        await b.close()

asyncio.run(main())
