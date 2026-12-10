#!/usr/bin/env python3
"""v0.9.20 전수 확인 — 가로 넘침 0 · 하단 알림 폭 · 쉬운 용어 · 화면 캡처.

  python3 build.py && python3 scripts/qa-v0920.py

· 모든 화면에서 documentElement.scrollWidth / body.scrollWidth 가 innerWidth 이하인지,
  뷰포트를 넘는 요소가 있는지(안쪽 스크롤 제외)를 본다.
· 토스트·진행 바를 실제 폭으로 띄워 줄 수를 센다.
· 화면에 보이는 글자에 '전사'·'엔진'·'모델' 같은 어려운 말이 남아 있는지 센다
  (법적 문서·동의서 본문은 제외).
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
OUT = os.path.join(ROOT, 'shots-v0920')
PORT = 8896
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
  const out = { w: W, docSW: document.documentElement.scrollWidth, bodySW: document.body.scrollWidth, wide: [], text: '' };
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
  // 보이는 글자만 모읍니다(숨은 모달·잠금 화면 제외).
  const vis = [];
  document.querySelectorAll('#app *').forEach((el) => {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return;
    if (el.closest('.lock')) return;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) vis.push(n.textContent.trim());
  });
  out.text = vis.join(' \n ');
  return out;
}
"""

HARD_WORDS = ['전사', '엔진', '모델']
# 법적 문서·동의서 본문은 그대로 둡니다(약관과 같은 문서).
LEGAL_TITLES = ('개인정보 처리방침', '서비스 이용약관', '내담자 녹음·전사 동의서', '문서')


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


SCENES = []


def scene(name, w=390, h=844, dark=False, lang='ko', steps=(), shot=True):
    SCENES.append(dict(name=name, w=w, h=h, dark=dark, lang=lang, steps=list(steps), shot=shot))


scene('home-390')
scene('home-320', 320, 720)
scene('home-360', 360, 780)
scene('home-1280', 1280, 800)
scene('home-dark-390', dark=True)
scene('home-en-390', lang='en')
scene('home-en-320', 320, 720, lang='en')
scene('menu-390', steps=[("click", "[data-action='modal:menu']", 450)])
scene('settings-390', steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:settings']", 600)])
scene('engine-390', steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:engine']", 600)])
scene('engine-320', 320, 720, steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:engine']", 600)])
scene('clients-390', steps=[("click", "[data-action='client:open']", 450)])
scene('text-390', steps=[("click", "[data-action='start:text']", 600)])
scene('session-390', steps=[("click", "[data-action='start:sample']", 900)])
scene('session-note-390', steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='tab:note']", 600)])
scene('session-concept-390', steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='tab:concept']", 600)])
scene('export-390', steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='modal:export']", 500)])
scene('audit-390', steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='modal:audit']", 500)])
scene('beta-390', steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:beta']", 500)])
scene('consent-390', steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:consent']", 500)])
scene('pricing-390', steps=[("click", "[data-action='modal:menu']", 400), ("click", "[data-action='modal:pricing']", 500)])
scene('session-dark-390', dark=True, steps=[("click", "[data-action='start:sample']", 900)])
scene('session-1280', 1280, 800, steps=[("click", "[data-action='start:sample']", 900)])
MFILL = []
for _n in ('김서연', '박준호', '이수민', '최다은', '정하람', '윤지우'):
    MFILL += [("click", "[data-action='client:open']", 400), ("fill", "#cl-name", _n, 120), ("click", "[data-action='client:create']", 300)]
scene('clients-six-390', steps=MFILL)
scene('clients-six-320', 320, 720, steps=MFILL)


async def click(page, sel, wait):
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


async def run_scene(b, cfg):
    ctx = await b.new_context(viewport={'width': cfg['w'], 'height': cfg['h']},
                              is_mobile=cfg['w'] < 700, has_touch=cfg['w'] < 700, device_scale_factor=2)
    await ctx.add_init_script(SPEECH_STUB)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}"
        % ('dark' if cfg['dark'] else 'light', cfg['lang']))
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
    if cfg['shot']:
        await page.screenshot(path=os.path.join(OUT, f"v0920-{cfg['name']}.png"), full_page=False)
    data = await page.evaluate(CHECK_JS)
    data['errors'] = errs[:3]
    data['name'] = cfg['name']
    await ctx.close()
    return data


TOAST_MSGS = [
    '샘플 회기를 열었어요. 실제 변환이 아니에요.',
    '이 파일에서는 말소리를 찾지 못했습니다(무음이거나 소리만 있는 파일). 다른 파일을 올리거나 ‘텍스트’ 탭에 축어록을 붙여넣어 주세요.',
    '받아쓰기 파일 준비 중 76% · 42/56MB',
]
BUSY_MSGS = [
    '무료 AI로 분석하는 중… (응답이 없으면 이 기기에서 초안을 만듭니다)',
    '받아쓰기 파일 준비 중 76% · 42/56MB',
    '이 기기에서 글로 바꾸는 중… 45%',
]


async def run_floater(b, w, h):
    ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 700, has_touch=w < 700, device_scale_factor=2)
    page = await ctx.new_page()
    await page.goto(BASE)
    await page.wait_for_timeout(500)
    rows = []
    for i, msg in enumerate(TOAST_MSGS):
        await page.evaluate("""(m) => {
          document.querySelector('#toast-root').innerHTML =
            '<div class="toast ok" role="status"><span class="ic">✓</span><span>' + m + '</span></div>';
        }""", msg)
        await page.wait_for_timeout(120)
        d = await page.evaluate("""() => {
          const el = document.querySelector('#toast-root .toast');
          const sp = el.querySelector('span:last-child');
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height), lines: Math.round(sp.getBoundingClientRect().height / parseFloat(st.lineHeight)) };
        }""")
        d['msg'] = msg[:24]
        rows.append(('toast', d))
        if i == 0:
            await page.screenshot(path=os.path.join(OUT, f'v0920-toast-{w}.png'))
    for i, msg in enumerate(BUSY_MSGS):
        await page.evaluate("""(m) => {
          let f = document.querySelector('.floaters');
          if (!f) return;
          let old = f.querySelector('.busy-strip');
          if (old) old.remove();
          const d = document.createElement('div');
          d.className = 'busy-strip';
          d.innerHTML = '<span class="spin"></span><span>' + m + '</span>';
          f.prepend(d);
        }""", msg)
        await page.wait_for_timeout(120)
        d = await page.evaluate("""() => {
          const el = document.querySelector('.busy-strip');
          const sp = el.querySelector('span:not(.spin)');
          const st = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return { w: Math.round(r.width), h: Math.round(r.height), lines: Math.round(sp.getBoundingClientRect().height / parseFloat(st.lineHeight)) };
        }""")
        d['msg'] = msg[:24]
        rows.append(('busy', d))
        if i == 0:
            await page.screenshot(path=os.path.join(OUT, f'v0920-busy-{w}.png'))
    # 입력칸 글자 크기(iOS 자동 줌 방지)
    inputs = await page.evaluate("""() => {
      const bad = [];
      document.querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, select').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width) return;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) bad.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : ''), fs });
      });
      return bad;
    }""")
    await ctx.close()
    return rows, inputs


async def main():
    only = sys.argv[1:]
    httpd = serve()
    problems = []
    rows = []
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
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
            hard = [w for w in HARD_WORDS if w in data['text']]
            if hard:
                flag += ' WORDS:' + ','.join(hard)
            print(f"[{data['name']}] docSW={data['docSW']} bodySW={data['bodySW']} inner={data['w']} "
                  f"wide={len(data['wide'])} hard={hard} err={len(data['errors'])}{flag}")
        if not only or 'floater' in only:
            for w, h in ((390, 844), (360, 780), (320, 720), (1280, 800)):
                frows, inputs = await run_floater(b, w, h)
                for kind, d in frows:
                    print(f'  [{w}] {kind:5s} w={d["w"]:4d} h={d["h"]:3d} lines={d["lines"]}  «{d["msg"]}…»')
                    rows.append({'name': f'floater-{w}', 'kind': kind, **d})
                if inputs:
                    problems.append((f'inputs-{w}', 'small-input', inputs))
                    print(f'  [{w}] 16px 미만 입력칸:', inputs)
        await b.close()
    httpd.shutdown()
    with open(os.path.join(OUT, 'qa-v0920.json'), 'w', encoding='utf-8') as fp:
        json.dump(rows, fp, ensure_ascii=False, indent=1)
    print('\n→', os.path.join(OUT, 'qa-v0920.json'))
    if problems:
        print('문제:', len(problems))
        for x in problems:
            print('  ', x)
    else:
        print('문제 없음')

asyncio.run(main())
