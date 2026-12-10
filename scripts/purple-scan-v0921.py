"""v0.9.19 보라 잔재 스캔 — 화면에 실제로 칠해진 색(계산된 스타일)에서 보라·인디고를 찾습니다.

  python3 build.py && python3 scripts/purple-scan-v0919.py
"""
import asyncio
import colorsys
import functools
import http.server
import json
import os
import socketserver
import threading

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

DIST = os.path.join(HERE, "dist")
OUT = os.path.join(HERE, "shots-v0921")
PORT = 8898
BASE = f"http://127.0.0.1:{PORT}/index.html?v=purple0921"

SCAN = r"""() => {
  const parse = (c) => {
    const m = (c || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x.trim()));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const hue = ([r, g, b]) => {
    const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255;
    const l = (mx + mn) / 2, d = mx - mn;
    if (d === 0) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h;
    if (mx === r / 255) h = ((g - b) / 255 / d) % 6;
    else if (mx === g / 255) h = (b - r) / 255 / d + 2;
    else h = (r - g) / 255 / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  };
  const props = ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor',
                 'outlineColor', 'fill', 'stroke', 'textDecorationColor', 'boxShadow'];
  const hits = [];
  const seen = new Set();
  const nodes = [document.documentElement, document.body, ...document.querySelectorAll('body *')];
  for (const el of nodes) {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    for (const p of props) {
      const v = st[p];
      if (!v) continue;
      const cols = p === 'boxShadow' ? [...v.matchAll(/rgba?\([^)]+\)/g)].map((m) => m[0]) : [v];
      for (const c of cols) {
        const rgb = parse(c);
        if (!rgb) continue;
        const [h, s, l] = hue(rgb);
        if (s > 0.18 && h >= 232 && h <= 305 && l > 0.05) {
          const key = `${p}:${c}:${el.className}`;
          if (seen.has(key)) continue;
          seen.add(key);
          hits.push({ prop: p, color: c, hue: Math.round(h), sat: +s.toFixed(2), light: +l.toFixed(2),
                      sel: (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') +
                            (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '')).slice(0, 90) });
        }
      }
    }
  }
  return hits;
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


SCENES = [
    ("home", 390, 844, 'light', 'ko', []),
    ("home-dark", 390, 844, 'dark', 'ko', []),
    ("home-en", 390, 844, 'light', 'en', []),
    ("home-1280", 1280, 900, 'light', 'ko', []),
    ("home-1280-dark", 1280, 900, 'dark', 'ko', []),
    ("workbench-1280", 1280, 900, 'light', 'ko', [("[data-action='start:file']", 700), ("[data-action='modal:close']", 400)]),
    ("session-1280", 1280, 900, 'light', 'ko', [("[data-action='start:sample']", 1100)]),
    ("session-1280-dark", 1280, 900, 'dark', 'ko', [("[data-action='start:sample']", 1100)]),
    ("session-1280-note", 1280, 900, 'light', 'ko', [("[data-action='start:sample']", 1100), ("[data-action='tab:note']", 700)]),
    ("recording-1280", 1280, 900, 'light', 'ko', [("[data-action='start:file']", 500), ("[data-action='modal:close']", 350), ("[data-action='itab:mic']", 350), ("[data-action='rec:start']", 2000)]),
    ("menu", 390, 844, 'light', 'ko', [("[data-action='modal:menu']", 500)]),
    ("menu-dark", 390, 844, 'dark', 'ko', [("[data-action='modal:menu']", 500)]),
    ("settings", 390, 844, 'light', 'ko', [("[data-action='modal:menu']", 500), ("[data-action='modal:settings']", 600)]),
    ("settings-dark", 390, 844, 'dark', 'ko', [("[data-action='modal:menu']", 500), ("[data-action='modal:settings']", 600)]),
    ("modes", 390, 844, 'light', 'ko', [("[data-action='modal:modes']", 500)]),
    ("clients", 390, 844, 'light', 'ko', [("[data-action='client:open']", 500)]),
    ("pricing", 390, 844, 'light', 'ko', [("[data-action='modal:menu']", 500), ("[data-action='modal:pricing']", 600)]),
    ("beta", 390, 844, 'light', 'ko', [("[data-action='modal:menu']", 500), ("[data-action='modal:beta']", 600)]),
    ("recording", 390, 844, 'light', 'ko', [("[data-action='start:mic']", 1300)]),
    ("recording-dark", 390, 844, 'dark', 'ko', [("[data-action='start:mic']", 1300)]),
    ("session", 390, 844, 'light', 'ko', [("[data-action='start:sample']", 1100)]),
    ("session-dark", 390, 844, 'dark', 'ko', [("[data-action='start:sample']", 1100)]),
    ("text", 390, 844, 'light', 'ko', [("[data-action='start:text']", 700)]),
    ("pii", 390, 844, 'light', 'ko', [("[data-action='start:sample']", 1100), ("[data-action='modal:pii']", 600)]),
    ("export", 390, 844, 'light', 'ko', [("[data-action='start:sample']", 1100), ("[data-action='modal:export']", 600)]),
]


async def main():
    httpd = serve()
    total = 0
    report = {}
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream',
                                          '--use-fake-ui-for-media-stream'])
        for name, w, h, theme, lang, steps in SCENES:
            ctx = await b.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600,
                                      has_touch=w < 600, device_scale_factor=1)
            await ctx.add_init_script(
                "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}"
                % (theme, lang))
            page = await ctx.new_page()
            await page.goto(BASE, wait_until='load')
            await page.wait_for_timeout(800)
            for sel, wait in steps:
                try:
                    await page.click(sel, timeout=3000)
                    await page.wait_for_timeout(wait)
                except Exception as e:  # noqa: BLE001
                    print('  step fail', name, sel, str(e)[:60])
            hits = await page.evaluate(SCAN)
            report[name] = hits
            total += len(hits)
            print(f'[{name}] purple-ish={len(hits)}')
            for hh in hits[:6]:
                print('   ', hh)
            await ctx.close()
        await b.close()
    httpd.shutdown()
    json.dump(report, open(os.path.join(OUT, 'purple-scan.json'), 'w'), ensure_ascii=False, indent=1)
    print('TOTAL', total)


asyncio.run(main())
