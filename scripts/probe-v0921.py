#!/usr/bin/env python3
"""v0.9.21 — 넓은 화면 현재 상태 확인용 프로브(임시).

  python3 build.py && python3 scripts/probe-v0921.py [이름...]

지금 PC(1280/1440)에서 홈·새 회기·녹음·회기 화면이 어떻게 놓이는지 재고 캡처합니다.
"""
import asyncio
import functools
import http.server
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
OUT = os.path.join(ROOT, '.probe', 'v0921')
PORT = 8931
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

MEASURE = r"""
() => {
  const q = (s) => document.querySelector(s);
  const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return {x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height)}; };
  return {
    vw: window.innerWidth,
    docSW: document.documentElement.scrollWidth,
    start: r(q('.start')), inner: r(q('.start-inner')), work: r(q('.work')),
    shell: r(q('.shell')), main: r(q('.main')), rail: r(q('.rail')),
    sheet: r(q('.sheet')), card: r(q('.input-card')), mic: r(q('.mic-live') || q('.mic-idle-wrap')),
    banner: r(q('.home-banner')),
  };
}
"""

MFILL = []
for _n in ('김서연', '박준호', '이수민', '최다은', '정하람', '윤지우'):
    MFILL += [('click', "[data-action='client:open']", 350), ('fill', '#cl-name', _n, 120),
              ('click', "[data-action='client:create']", 250)]
MFILL += [('click', "[data-action='modal:close']", 300)]

SCENES = [
    dict(name='home-1280', w=1280, h=800),
    dict(name='home-1440', w=1440, h=900),
    dict(name='home6-1280', w=1280, h=800, steps=MFILL, after=[('click', "[data-action='start:sample']", 900), ('click', "[data-action='start:back']", 500)]),
    dict(name='input-1280', w=1280, h=800, steps=[('click', "[data-action='start:file']", 700), ('click', "[data-action='modal:close']", 500)]),
    dict(name='mic-1280', w=1280, h=800, steps=[('click', "[data-action='start:file']", 500), ('click', "[data-action='modal:close']", 400), ('click', "[data-action='itab:mic']", 500)]),
    dict(name='rec-1280', w=1280, h=800, steps=[('click', "[data-action='start:file']", 500), ('click', "[data-action='modal:close']", 400), ('click', "[data-action='itab:mic']", 400), ('click', "[data-action='rec:start']", 2500)]),
    dict(name='session-1280', w=1280, h=800, steps=[('click', "[data-action='start:sample']", 900)]),
    dict(name='session-note-1280', w=1280, h=800, steps=[('click', "[data-action='start:sample']", 900), ('click', "[data-action='tab:note']", 600)]),
    dict(name='session-1440', w=1440, h=900, steps=[('click', "[data-action='start:sample']", 900)]),
    dict(name='home-390', w=390, h=844),
]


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


async def main():
    only = sys.argv[1:]
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])
        for cfg in SCENES:
            if only and cfg['name'] not in only:
                continue
            ctx = await b.new_context(viewport={'width': cfg['w'], 'height': cfg['h']},
                                      is_mobile=cfg['w'] < 700, has_touch=cfg['w'] < 700,
                                      device_scale_factor=1)
            await ctx.add_init_script(SPEECH_STUB)
            try:
                await ctx.grant_permissions(['microphone'])
            except Exception:
                pass
            await ctx.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'light', lang:'ko'}));}catch(e){}")
            page = await ctx.new_page()
            errs = []
            page.on('pageerror', lambda e: errs.append(str(e)))
            await page.goto(BASE)
            await page.wait_for_timeout(700)
            for step in cfg.get('steps', []):
                if step[0] == 'fill':
                    try:
                        await page.fill(step[1], step[2], timeout=2500)
                    except Exception:
                        pass
                    await page.wait_for_timeout(step[3] if len(step) > 3 else 150)
                else:
                    await click(page, step[1], step[2])
            for step in cfg.get('after', []):
                await click(page, step[1], step[2])
            await page.screenshot(path=os.path.join(OUT, f"{cfg['name']}.png"))
            m = await page.evaluate(MEASURE)
            print(f"[{cfg['name']}] vw={m['vw']} docSW={m['docSW']} err={errs[:2]}")
            for k in ('start', 'inner', 'work', 'shell', 'main', 'rail', 'sheet', 'card', 'mic', 'banner'):
                if m.get(k):
                    v = m[k]
                    print(f"    {k:7s} x={v['x']:5d} w={v['w']:5d} y={v['y']:5d} h={v['h']:5d}")
            await ctx.close()
        await b.close()
    httpd.shutdown()
    print('→', OUT)

asyncio.run(main())
