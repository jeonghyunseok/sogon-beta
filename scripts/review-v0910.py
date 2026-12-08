#!/usr/bin/env python3
"""
review-v0910.py — v0.9.10 눈으로 보는 검수 (화면 크기 그대로 캡처)

  python3 scripts/review-v0910.py [tag]

shots-v0910/{tag}/ 에 모바일·데스크톱·다크·좁은 화면·모달·녹음·결과 화면을 남깁니다.
"""
import asyncio
import functools
import http.server
import os
import socketserver
import sys
import threading

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
DIST = os.path.join(ROOT, "dist")
TAG = sys.argv[1] if len(sys.argv) > 1 else "r1"
OUT = os.path.join(ROOT, "shots-v0910", TAG)
PORT = 8851
BASE = f"http://127.0.0.1:{PORT}/index.html"

SPEECH = r"""
(() => {
  const lines = ['오늘은 지난주 이야기부터 해 볼까요.','네... 지난주에 또 야근을 세 번 했어요.',
    '집에 가면 아무것도 못 하겠어요.','회의 전에 손이 떨려요.','그래도 산책은 하고 있어요.'];
  let i = 0;
  class F { constructor(){ this.lang='ko-KR'; } start(){ this.t=setInterval(()=>{ if(!this.onresult) return;
      const s=lines[i%lines.length]; i++; this.onresult({resultIndex:0, results:[Object.assign([{transcript:s}],{isFinal:true})]}); }, 900); }
    stop(){ clearInterval(this.t); this.onend&&this.onend(); } abort(){ this.stop(); } }
  window.SpeechRecognition = F; window.webkitSpeechRecognition = F;
})();
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(("127.0.0.1", PORT), functools.partial(Quiet, directory=DIST))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    p = os.path.join(OUT, name + ".png")
    await page.screenshot(path=p)
    print("  ✓", os.path.relpath(p, ROOT))


async def click(page, sel, wait=350):
    loc = page.locator(sel)
    n = await loc.count()
    target = None
    for i in range(n):
        item = loc.nth(i)
        try:
            if await item.is_visible():
                target = item
                break
        except Exception:
            continue
    if target is None:
        print("    (안 보임)", sel)
        return False
    try:
        await target.click(timeout=2500)
    except Exception:
        return False
    await page.wait_for_timeout(wait)
    return True


async def run(browser, name, w, h, steps, dark=False, lang="ko", mobile=True):
    ctx = await browser.new_context(
        viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=mobile, has_touch=mobile
    )
    await ctx.add_init_script(SPEECH)
    page = await ctx.new_page()
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    if dark:
        await page.evaluate("() => document.documentElement.setAttribute('data-theme','dark')")
        await page.wait_for_timeout(250)
    if lang == "en":
        await click(page, "[data-action='lang:en']", 400)
    for sel, wait in steps:
        await click(page, sel, wait)
    await shot(page, name)
    await ctx.close()


SCENES = [
    ("01-home-m", 390, 844, [], {}),
    ("02-session-m", 390, 844, [("[data-action='start:sample']", 1100)], {}),
    ("03-note-m", 390, 844, [("[data-action='start:sample']", 1100), ("[data-action='tab:note']", 800)], {}),
    ("04-concept-m", 390, 844, [("[data-action='start:sample']", 1100), ("[data-action='tab:concept']", 800)], {}),
    ("05-coach-m", 390, 844, [("[data-action='start:sample']", 1100), ("[data-action='tab:coach']", 900)], {}),
    ("06-rec-m", 390, 844, [("[data-action='start:mic']", 900), ("[data-action='rec:start']", 2600)], {}),
    ("07-settings-m", 390, 844, [("[data-action='modal:menu']", 500), ("[data-action='modal:settings']", 600)], {}),
    ("08-modes-m", 390, 844, [("[data-action='modal:modes']", 600)], {}),
    ("09-clients-m", 390, 844, [("[data-action='client:open']", 600)], {}),
    ("10-pii-m", 390, 844, [("[data-action='start:sample']", 1000), ("[data-action='modal:pii']", 600)], {}),
    ("11-export-m", 390, 844, [("[data-action='start:sample']", 1000), ("[data-action='modal:export']", 600)], {}),
    ("12-security-m", 390, 844, [("[data-action='modal:security']", 600)], {}),
    ("13-text-m", 390, 844, [("[data-action='start:text']", 600)], {}),
    ("14-file-m", 390, 844, [("[data-action='start:advanced']", 600)], {}),
    ("15-home-dark", 390, 844, [], {"dark": True}),
    ("16-session-dark", 390, 844, [("[data-action='start:sample']", 1100)], {"dark": True}),
    ("17-home-320", 320, 720, [], {"mobile": True}),
    ("18-session-en", 390, 844, [("[data-action='start:sample']", 1100)], {"lang": "en"}),
    ("19-home-d", 1280, 900, [], {"mobile": False}),
    ("20-session-d", 1280, 900, [("[data-action='start:sample']", 1100)], {"mobile": False}),
    ("21-beta-m", 390, 844, [("[data-action='modal:beta']", 600)], {}),
    ("22-menu-m", 390, 844, [("[data-action='modal:menu']", 600)], {}),
    ("23-session-320", 320, 720, [("[data-action='start:sample']", 1100)], {}),
    ("24-start-320", 320, 720, [], {}),
    ("25-note-dark", 390, 844, [("[data-action='start:sample']", 1100), ("[data-action='tab:note']", 800)], {"dark": True}),
]


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch()
        for name, w, h, steps, opt in SCENES:
            print(name)
            await run(b, name, w, h, steps, **opt)
        await b.close()
    httpd.shutdown()


if __name__ == "__main__":
    asyncio.run(main())
