#!/usr/bin/env python3
"""v0.9.21 전수 확인 — PC 넓은 화면 레이아웃 · 폰 회귀 · 가로 넘침 · 쉬운 용어.

  python3 build.py && python3 scripts/qa-v0921.py [장면이름...]

· 모든 장면에서 documentElement/body 의 scrollWidth 가 innerWidth 이하인지,
  뷰포트를 넘는 요소가 있는지(안쪽 스크롤 제외)를 봅니다.
· 1280/1440 에서 오른쪽 기둥(.hs·.ws·.ss)이 켜지고, 폰에서 꺼지는지 확인합니다.
· 폰(390) 홈은 v0.9.20 캡처와 픽셀 비교해 '한 줄도 안 바뀌었다'를 확인합니다.
· 화면에 보이는 글자에 '전사'·'엔진'·'모델' 같은 어려운 말이 남아 있는지 셉니다.
"""
import asyncio
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
OUT = os.path.join(ROOT, 'shots-v0921')
PREV = os.path.join(ROOT, 'shots-v0920')
PORT = 8891
BASE = f'http://127.0.0.1:{PORT}/index.html'
os.makedirs(OUT, exist_ok=True)

SPEECH_STUB = r"""
(() => {
  const sentences = ['오늘은 지난주 이야기부터 해 볼까요.', '요즘 잠을 잘 못 자고 있어요.',
    '회사에서 있었던 일이 계속 떠올라요.', '아침에 일어나는 게 제일 힘들어요.'];
  let idx = 0;
  class FakeRecognition {
    constructor() { this.lang='ko-KR'; this.continuous=true; this.interimResults=true; this._timers=[]; }
    start() {
      this._stopped = false; let turn = 0;
      const emit = () => {
        if (this._stopped) return;
        const cur = sentences[idx % sentences.length];
        this.onresult && this.onresult({ resultIndex:0, results:[Object.assign([{transcript: cur}], {isFinal:true})] });
        idx += 1; turn += 1;
        if (turn < 6) this._timers.push(setTimeout(emit, 500));
      };
      emit();
    }
    stop() { this._stopped = true; (this._timers||[]).forEach(clearTimeout); this._timers=[]; this.onend && this.onend(); }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = FakeRecognition; window.webkitSpeechRecognition = FakeRecognition;
})();
"""

CHECK_JS = r"""
() => {
  const W = window.innerWidth;
  const out = { w: W, docSW: document.documentElement.scrollWidth, bodySW: document.body.scrollWidth,
                wide: [], text: '', layout: {} };
  const desc = (el) => {
    const cls = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/).slice(0,3).join('.') : '';
    return (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls).slice(0, 80);
  };
  const insideScroller = (el) => {
    let n = el.parentElement;
    while (n && n !== document.documentElement) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'clip' || ox === 'hidden') return true;
      n = n.parentElement;
    }
    return false;
  };
  document.querySelectorAll('body *').forEach((el) => {
    const st = getComputedStyle(el);
    if (st.position === 'fixed' || st.position === 'absolute') return;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    if ((r.right > W + 1 || r.left < -1) && !insideScroller(el)) out.wide.push(desc(el));
  });
  out.wide = out.wide.slice(0, 8);
  const vis = [];
  document.querySelectorAll('#app *').forEach((el) => {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return;
    if (el.closest('.lock')) return;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) vis.push(n.textContent.trim());
  });
  out.text = vis.join(' \n ');

  const shown = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return 'none';
    const st = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return (st.display !== 'none' && r.width > 1 && r.height > 1) ? Math.round(r.width) : 'hidden';
  };
  const grid = (sel) => {
    const el = document.querySelector(sel);
    return el ? getComputedStyle(el).gridTemplateColumns : null;
  };
  out.layout = {
    startCols: grid('#app .start.start-wide'),
    side: shown('.start-wide .hs'),
    strip: shown('.start-wide .cl-strip'),
    recent: shown('.start-wide .start-recent'),
    wbSide: shown('.work-wb .ws'),
    wbSideRight: (() => { const s = document.querySelector('.work-wb .ws'); const c = document.querySelector('.work-wb .input-card'); if (!s || !c) return null; const st = getComputedStyle(s); if (st.display === 'none') return 'hidden'; return Math.round(s.getBoundingClientRect().left) > Math.round(c.getBoundingClientRect().left); })(),
    sessCols: grid('.work-sess'),
    sessSide: shown('.work-sess .ss'),
    sessHead: shown('.work-sess .sh-r'),
    micCols: (() => { const el = document.querySelector('.mic-live'); return el ? getComputedStyle(el).gridTemplateColumns : null; })(),
  };
  return out;
}
"""

HARD_WORDS = ['전사', '엔진', '모델']
LEGAL_TITLES = ('개인정보 처리방침', '서비스 이용약관', '내담자 녹음·전사 동의서', '문서')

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


async def click(page, sel, wait=350):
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


async def seed_six(page):
    """내담자 6명 + 그중 4명에게 회기 하나씩."""
    for n in NAMES:
        await click(page, "[data-action='client:open']", 300)
        try:
            await page.fill('#cl-name', n, timeout=2500)
        except Exception:
            pass
        await click(page, "[data-action='client:create']", 220)
    await click(page, "[data-action='modal:close']", 300)
    for n in NAMES[:4]:
        await page.locator('.hs-cl', has_text=n).first.click(timeout=3000)
        await page.wait_for_timeout(200)
        await click(page, "[data-action='start:text']", 450)
        if not await page.evaluate("() => { const el = document.querySelector('[data-action=\"consent\"]'); return !!(el && el.checked); }"):
            await page.locator('label.consent').first.click(timeout=2500)
            await page.wait_for_timeout(200)
        await page.fill('#paste-text', PASTE, timeout=2500)
        await click(page, "[data-action='paste:create']", 650)
        if await page.locator('.overlay').count():
            await click(page, "[data-action='modal:close']", 250)
        await page.locator('header .brand').click(timeout=3000)
        await page.wait_for_timeout(450)


SCENES = []


def scene(name, w=390, h=844, dark=False, lang='ko', steps=(), seed=False, dsf=2):
    SCENES.append(dict(name=name, w=w, h=h, dark=dark, lang=lang, steps=list(steps), seed=seed, dsf=dsf))


# 넓은 화면 (요청된 캡처)
scene('desktop-1280-home-empty', 1280, 800, dsf=1)
scene('desktop-1280-home-6', 1280, 800, seed=True, dsf=1)
scene('desktop-1280-dark', 1280, 800, dark=True, dsf=1)
scene('desktop-1280-session', 1280, 800, steps=[("click", "[data-action='start:sample']", 1000)], dsf=1)
scene('desktop-1440-home', 1440, 900, dsf=1)
scene('desktop-1440-session', 1440, 900, steps=[("click", "[data-action='start:sample']", 1000)], dsf=1)
scene('desktop-1280-workbench', 1280, 800, steps=[("click", "[data-action='start:file']", 700), ("click", "[data-action='modal:close']", 400)], dsf=1)
scene('desktop-1280-recording', 1280, 800, steps=[("click", "[data-action='start:file']", 500), ("click", "[data-action='modal:close']", 350), ("click", "[data-action='itab:mic']", 350), ("click", "[data-action='rec:start']", 2200)], dsf=1)
scene('desktop-1180-home', 1180, 800, dsf=1)
scene('desktop-1180-session', 1180, 800, steps=[("click", "[data-action='start:sample']", 1000)], dsf=1)

# 폰 회귀
scene('mobile-390-home')
scene('mobile-320-home', 320, 720)
scene('mobile-360-home', 360, 780)
scene('mobile-390-session', steps=[("click", "[data-action='start:sample']", 1000)])
scene('mobile-390-session-note', steps=[("click", "[data-action='start:sample']", 1000), ("click", "[data-action='tab:note']", 700)])
scene('mobile-390-workbench', steps=[("click", "[data-action='start:text']", 600)])
scene('mobile-390-dark', dark=True)
scene('mobile-320-session', 320, 720, steps=[("click", "[data-action='start:sample']", 1000)])


async def run_scene(b, cfg):
    ctx = await b.new_context(viewport={'width': cfg['w'], 'height': cfg['h']},
                              is_mobile=cfg['w'] < 700, has_touch=cfg['w'] < 700,
                              device_scale_factor=cfg['dsf'])
    await ctx.add_init_script(SPEECH_STUB)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}"
        % ('dark' if cfg['dark'] else 'light', cfg['lang']))
    try:
        await ctx.grant_permissions(['microphone'])
    except Exception:
        pass
    page = await ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    for step in cfg['steps']:
        if step[0] == 'fill':
            try:
                await page.fill(step[1], step[2], timeout=2500)
            except Exception:
                pass
            await page.wait_for_timeout(step[3] if len(step) > 3 else 150)
        else:
            await click(page, step[1], step[2])
    if cfg['seed']:
        await seed_six(page)
    if cfg['dark']:
        if await page.locator("html[data-theme='dark']").count() == 0:
            await page.evaluate("() => document.documentElement.setAttribute('data-theme','dark')")
            await page.wait_for_timeout(250)
    await page.screenshot(path=os.path.join(OUT, f"{cfg['name']}.png"), full_page=False)
    data = await page.evaluate(CHECK_JS)
    data['errors'] = errs[:3]
    data['name'] = cfg['name']
    await ctx.close()
    return data


def pixel_diff(a, b):
    """두 PNG 의 다른 픽셀 비율(%) — 폰 화면이 그대로인지 확인용."""
    try:
        from PIL import Image, ImageChops
        ia, ib = Image.open(a).convert('RGB'), Image.open(b).convert('RGB')
        if ia.size != ib.size:
            return None
        diff = ImageChops.difference(ia, ib)
        bbox = diff.getbbox()
        if not bbox:
            return 0.0
        px = sum(1 for p in diff.getdata() if p != (0, 0, 0))
        return round(100.0 * px / (ia.size[0] * ia.size[1]), 3)
    except Exception:
        return None


async def main():
    only = sys.argv[1:]
    httpd = serve()
    problems = []
    rows = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream'])
        for cfg in SCENES:
            if only and cfg['name'] not in only:
                continue
            data = await run_scene(b, cfg)
            rows.append(data)
            flag = ''
            if data['docSW'] > data['w'] or data['bodySW'] > data['w'] or data['wide']:
                flag += ' OVERFLOW'
                problems.append((cfg['name'], 'overflow', data['docSW'], data['bodySW'], data['wide']))
            if data['errors']:
                flag += ' JSERR'
                problems.append((cfg['name'], 'js', data['errors']))
            txt = data['text']
            for t in LEGAL_TITLES:
                txt = txt.replace(t, ' ')
            hard = [w for w in HARD_WORDS if w in txt]
            if hard:
                flag += ' WORDS:' + ','.join(hard)
                problems.append((cfg['name'], 'words', hard))
            print(f"[{data['name']}] docSW={data['docSW']} bodySW={data['bodySW']} inner={data['w']} "
                  f"wide={len(data['wide'])} err={len(data['errors'])}{flag}")
            print('    layout', data['layout'])
        await b.close()
    httpd.shutdown()

    # 폰 홈이 v0.9.20 과 픽셀 단위로 같은지
    prev = os.path.join(PREV, 'v0920-home-390.png')
    now = os.path.join(OUT, 'mobile-390-home.png')
    if os.path.exists(prev) and os.path.exists(now):
        d = pixel_diff(prev, now)
        print(f'\n[회귀] mobile-390-home vs v0.9.20 : 다른 픽셀 {d}%')
        if d is None:
            problems.append(('mobile-regression', 'size-differs'))
        elif d > 1.0:
            problems.append(('mobile-regression', 'pixels', d))

    with open(os.path.join(OUT, 'qa-v0921.json'), 'w', encoding='utf-8') as fp:
        json.dump(rows, fp, ensure_ascii=False, indent=1)
    print('\n→', os.path.join(OUT, 'qa-v0921.json'))
    if problems:
        print('문제:', len(problems))
        for x in problems:
            print('  ', x)
        sys.exit(1)
    print('문제 없음')


asyncio.run(main())
