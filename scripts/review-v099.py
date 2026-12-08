#!/usr/bin/env python3
"""
review-v099.py — v0.9.9 디자인 검수용 스크린샷

  python3 scripts/review-v099.py [태그]

모바일 390 · 데스크톱 1280 · 360 · 320 · 다크 · 키보드 · 녹음 · 결과 · 모달.
서버(http.server)를 이 프로세스 안에서 띄우고 실제 화면을 찍습니다.
"""
import asyncio
import os
import threading
import functools
import http.server
import socketserver
import sys

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
TAG = sys.argv[1] if len(sys.argv) > 1 else "r1"
OUT = os.path.join(ROOT, "shots-v099", TAG)
PORT = 8793

SPEECH_STUB = r"""
(() => {
  const sentences = ['오늘은 지난주 이야기부터 해 볼까요.', '요즘 잠을 잘 못 자고 있어요.',
    '회사에서 있었던 일이 계속 떠올라요.', '아침에 일어나는 게 제일 힘들어요.',
    '그래도 산책은 꾸준히 하고 있어요.', '주말에는 친구를 만나 볼 생각이에요.'];
  let idx = 0;
  class FakeRecognition {
    constructor() { this.lang='ko-KR'; this.continuous=true; this.interimResults=true; this._timers=[]; }
    start() {
      this._stopped = false; let turn = 0;
      const emit = () => {
        if (this._stopped) return;
        const cur = sentences[idx % sentences.length];
        const interim = cur.slice(0, Math.max(3, Math.floor(cur.length/2)));
        this.onresult && this.onresult({ resultIndex:0, results:[Object.assign([{transcript: interim}], {isFinal:false})] });
        this._timers.push(setTimeout(() => {
          if (this._stopped) return;
          this.onresult && this.onresult({ resultIndex:0, results:[Object.assign([{transcript: cur}], {isFinal:true})] });
          idx += 1; turn += 1;
          if (turn < 12) this._timers.push(setTimeout(emit, 700));
        }, 700));
        this._timers.push(setTimeout(emit, 2100));
      };
      emit();
    }
    stop() { this._stopped = true; (this._timers||[]).forEach(clearTimeout); this._timers=[]; this.onend && this.onend(); }
  }
  window.SpeechRecognition = FakeRecognition; window.webkitSpeechRecognition = FakeRecognition;
})();
"""


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

    class Quiet(socketserver.TCPServer):
        allow_reuse_address = True

    httpd = Quiet(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def shot(page, name, full=False):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + ".png")
    await page.screenshot(path=path, full_page=full)
    print(f"  ✓ {os.path.relpath(path, ROOT)}")


async def open_modal(page, mobile, action):
    if action == "modal:engine":
        await open_modal(page, mobile, "modal:settings")
        await page.click('.modal [data-action="modal:engine"]')
        await page.wait_for_timeout(600)
        return
    if mobile and action == "modal:modes":
        await page.click('.top-r .mode-chip[data-action="modal:modes"]')
    elif mobile:
        await page.click('.top .only-sm[data-action="modal:menu"]')
        await page.wait_for_timeout(400)
        btn = page.locator(f'.modal [data-action="{action}"]')
        if await btn.count():
            await btn.first.click()
        else:
            await page.keyboard.press("Escape")
            return
    else:
        if action == "modal:settings":
            await page.click('.top-r .ibtn[data-action="modal:settings"]')
        else:
            await page.click('.top-r .mode-chip[data-action="modal:modes"]')
    await page.wait_for_timeout(600)


async def run(b, width, height, tag, mobile, dsf=2):
    ctx = await b.new_context(
        viewport={"width": width, "height": height}, permissions=["microphone"],
        is_mobile=mobile, has_touch=mobile, device_scale_factor=dsf,
    )
    page = await ctx.new_page()
    await page.add_init_script(SPEECH_STUB)
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(900)
    await shot(page, f"{tag}-01-home")
    await shot(page, f"{tag}-01-home-full", full=True)

    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(1500)
    await shot(page, f"{tag}-02-session")
    await shot(page, f"{tag}-02-session-full", full=True)

    for action, name in (("modal:settings", "03-modal-settings"), ("modal:modes", "04-modal-modes")):
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(700)
        await open_modal(page, mobile, action)
        await shot(page, f"{tag}-{name}")
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(400)

    # 입력 → 녹음 스튜디오
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(500)
    await page.click('[data-action="start:mic"]')
    await page.wait_for_timeout(900)
    await shot(page, f"{tag}-06-rec-idle")
    if await page.locator('.rec-big[data-action="rec:start"]').count():
        await page.evaluate("""() => { const c = document.querySelector('input[data-action="consent"]'); if (c && !c.checked) c.click(); }""")
        await page.wait_for_timeout(300)
        await page.evaluate("""() => document.querySelector('.rec-big[data-action="rec:start"]').click()""")
    await page.wait_for_timeout(5200)
    await shot(page, f"{tag}-07-rec-live")
    await ctx.close()


async def run_extra(b):
    # 다크 · 키보드 · 결과
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = await ctx.new_page()
    await page.add_init_script(SPEECH_STUB)
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(700)
    await page.evaluate("""() => { const k='mg.v2.settings'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.theme='dark'; localStorage.setItem(k, JSON.stringify(s)); }""")
    await page.reload()
    await page.wait_for_timeout(900)
    await shot(page, "m-dark-home")
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(1400)
    await shot(page, "m-dark-session")
    await page.evaluate("""() => { const k='mg.v2.settings'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.theme='light'; localStorage.setItem(k, JSON.stringify(s)); }""")
    await page.reload()
    await page.wait_for_timeout(800)

    # 키보드가 올라온 상태(390×400) — 내담자 추가 모달
    await page.set_viewport_size({"width": 390, "height": 400})
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(500)
    btn = page.locator('.cl-strip [data-action="client:new"]')
    if await btn.count():
        await btn.first.click()
        await page.wait_for_timeout(700)
        await shot(page, "m-keyboard-modal")
    await ctx.close()

    # 결과 화면(텍스트 붙여넣기 → 분석은 네트워크 없이 샘플 모드)
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, device_scale_factor=2)
    page = await ctx.new_page()
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(800)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(1200)
    for tab, name in (("note", "m-result-note"), ("concept", "m-result-concept")):
        if await page.locator(f'[data-action="tab:{tab}"]').count():
            await page.click(f'[data-action="tab:{tab}"]')
            await page.wait_for_timeout(700)
            await shot(page, name)
    await ctx.close()


async def main():
    srv = serve()
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"])
        await run(b, 1280, 900, "d", False, 1)
        await run(b, 390, 844, "m", True, 2)
        if TAG != "quick":
            await run(b, 360, 780, "x360", True, 2)
            await run(b, 320, 720, "x320", True, 2)
            await run_extra(b)
        await b.close()
    srv.shutdown()
    print(f"→ {os.path.relpath(OUT, ROOT)}")


asyncio.run(main())
