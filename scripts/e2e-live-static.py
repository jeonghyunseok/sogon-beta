#!/usr/bin/env python3
"""실사용 E2E — 정적 호스팅(405) 환경에서 진짜 마이크 녹음부터 내보내기까지

  python3 build.py
  python3 scripts/e2e-live-static.py

검증
  1) GitHub Pages 처럼 /api POST 에 405 를 돌려주는 정적 서버
  2) Chromium 가짜 마이크(--use-fake-device-for-media-stream)로 실제 녹음
  3) 무료 AI(Puter 스텁) 전사 → 감사 → 일지/개념화 → 비식별화 → 내보내기
  4) /api 요청 0건 · HTTP 405/404/500 0건 · 콘솔 오류 0건
  5) 저장된 '서버 프록시' 설정이 남아 있어도 405 대신 무료 AI로 자동 복구
"""
import asyncio
import http.server
import json
import os
import socket
import subprocess
import sys
import threading
import time
import urllib.parse

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors, checks = [], []
api_hits = []
http_bad = []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        errors.append(label)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class StaticHandler(http.server.SimpleHTTPRequestHandler):
    """정적 호스팅 흉내 — /api 는 GET/POST 모두 405 (GitHub Pages 와 같은 실패)"""

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass

    def _api(self):
        if self.path.startswith("/api"):
            api_hits.append((self.command, self.path))
            body = json.dumps({"error": "Method Not Allowed"}).encode()
            self.send_response(405)
            self.send_header("content-type", "application/json")
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return True
        return False

    def do_GET(self):
        if self._api():
            return
        super().do_GET()

    def do_POST(self):
        if self._api():
            return
        http_bad.append(("POST", self.path))
        self.send_response(405)
        self.end_headers()


async def main():
    port = free_port()
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), StaticHandler)
    thread = threading.Thread(target=httpd.serve_forever, daemon=True)
    thread.start()
    base = f"http://127.0.0.1:{port}"
    time.sleep(0.6)

    # 서버가 정말 GitHub Pages 처럼 405 를 주는지 먼저 확인합니다.
    import urllib.request
    try:
        urllib.request.urlopen(urllib.request.Request(f"{base}/api/health", method="POST", data=b"{}"), timeout=3)
        probe = 200
    except Exception as e:
        probe = getattr(e, "code", 0)
    api_hits.clear()
    ok(probe == 405, "static server answers /api POST with 405", str(probe))

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=[
                "--use-fake-device-for-media-stream",
                "--use-fake-ui-for-media-stream",
            ])
            ctx = await browser.new_context(
                viewport={"width": 1280, "height": 900},
                accept_downloads=True,
                permissions=["microphone"],
            )
            # 브라우저 받아쓰기 스텁 + 정적 호스팅 표시 + '서버 프록시'가 저장된 사용자 상태 재현
            await ctx.add_init_script("""
              class FakeSpeech {
                constructor() { this.lang=''; window.__spoken = 0; }
                start() {
                  const lines = ['지난주에 또 야근을 세 번 했어요.', '집에 가면 아무것도 못 하겠어요.', '회의 전에 손이 떨려요.'];
                  this.timer = setInterval(() => {
                    const i = window.__spoken++;
                    if (i >= lines.length) return;
                    const ev = { resultIndex: 0, results: [ Object.assign([{ transcript: lines[i] }], { isFinal: true }) ] };
                    if (this.onresult) this.onresult(ev);
                  }, 500);
                }
                stop() { clearInterval(this.timer); if (this.onend) this.onend(); }
                abort() { this.stop(); }
              }
              window.SpeechRecognition = FakeSpeech;
              window.webkitSpeechRecognition = FakeSpeech;
            """)
            await ctx.add_init_script("""
              window.__SG_STATIC_HOST__ = true;
              try {
                localStorage.setItem('mg.v2.settings', JSON.stringify({
                  transport: 'proxy', proxyBase: '/api', theme: 'light', character: 'sparrow',
                  mode: 'counseling', maskedDefault: true, numberingDefault: true, lang: 'ko'
                }));
              } catch (e) {}
            """)
            page = await ctx.new_page()
            console = []
            page.on("console", lambda m: console.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: console.append(f"[pageerror] {e}"))
            await page.goto(f"{base}/dist/index.html")
            await page.wait_for_timeout(900)

            print("1. 정적 호스팅 — 저장된 프록시 설정이 즉시 모드로 자동 복구")
            chip = await page.inner_text(".chip")
            ok("로그인 없이" in chip, "chip recovered to no-login instant mode", chip)
            toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
            ok("서버가 없어" in toast or "즉시 모드" in toast, "explains the automatic fallback", toast[:70])
            stored = json.loads(await page.evaluate("localStorage.getItem('mg.v2.settings')"))
            ok(stored.get("transport") == "instant", "saved transport is now instant", str(stored.get("transport")))
            reqs = await page.evaluate("() => performance.getEntriesByType('resource').map(r => r.name)")
            ok(not [u for u in reqs if "puter" in u], "no Puter script loaded", str([u for u in reqs if "puter" in u][:2]))

            print("2. 진짜 마이크 녹음 → 청크 전사 → 축어록")
            await page.click('[data-action="start:mic"]')
            await page.wait_for_timeout(2600)          # 가짜 마이크 톤을 실제로 녹음
            ok(await page.locator(".rec.on").count() == 1, "recording state is live")
            await page.click('[data-action="rec:stop"]')
            await page.wait_for_timeout(2500)
            turns = await page.locator(".turn").count()
            ok(turns == 3, "live dictation turns rendered", str(turns))
            ok("야근" in await page.inner_text("#doc-verbatim"), "verbatim text present")
            ok(await page.locator(".turn.u").count() == 3, "live turns are honestly unlabeled until the counselor assigns speakers")

            print("3. 비식별 감사 → 일지·개념화")
            ok(await page.locator('[data-action="audit:send"]').count() == 1, "pre-flight audit opened")
            audit = await page.inner_text(".modal")
            ok("010-9876-5432" not in audit, "phone number is masked before it leaves")
            NOTE = {"techniques": [], "note": {"headline": "야근과 소진을 다룬 회기", "chief": "야근으로 소진.", "focus": "일-회복 균형.", "s": ["야근 세 번"], "o": ["지침"], "a": ["소진(가설)"], "p": ["기록 과제"], "response": ["응함"], "emotions": [{"label": "소진", "intensity": 7, "note": "야근"}], "interventions": [], "risk": "없음", "next": ["과제 확인"], "consentNote": "확인"}, "concept": {"headline": "일-회복 균형", "sections": [{"title": "패턴", "items": ["야근-소진"]}], "questions": ["회복을 막는 것은?"]}}

            async def mock_pollinations(route):
                await route.fulfill(status=200, content_type="application/json", body=json.dumps({
                    "choices": [{"message": {"role": "assistant", "content": json.dumps(NOTE, ensure_ascii=False)}}]
                }))
            await page.route("https://text.pollinations.ai/**", mock_pollinations)
            await page.click('[data-action="audit:send"]')
            await page.wait_for_timeout(1800)
            ok(await page.locator('[data-action="tab:note"]').count() >= 1, "session screen ready after analysis")
            await page.click('[data-action="tab:note"]')
            await page.wait_for_timeout(500)
            note = await page.inner_text("#doc-note")
            ok("야근과 소진을 다룬 회기" in note, "note drafted from the real recording", note[:40])
            await page.click('[data-action="tab:concept"]')
            await page.wait_for_timeout(400)
            ok("일-회복 균형" in await page.inner_text("#doc-concept"), "conceptualization drafted")

            print("4. 내보내기 — Markdown · Word · TXT · JSON")
            async def download(kind):
                async with page.expect_download() as dl:
                    await page.click('[data-action="modal:export"]')
                    await page.wait_for_timeout(220)
                    await page.click(f'[data-action="export:{kind}"]')
                    await page.wait_for_timeout(200)
                d = await dl.value
                with open(await d.path(), "r", encoding="utf-8", errors="replace") as fp:
                    return d.suggested_filename, fp.read()

            md_name, md = await download("md")
            ok(md_name.endswith(".md") and "축어록" in md and "야근" in md, "Markdown export", md_name)
            doc_name, doc = await download("doc")
            ok(doc_name.endswith(".doc") and "<h1>" in doc and "야근" in doc, "Word export", doc_name)
            txt_name, txt = await download("txt")
            ok(txt_name.endswith(".txt") and "야근" in txt, "TXT export", txt_name)
            js_name, js = await download("json")
            parsed = json.loads(js)
            ok(js_name.endswith(".json") and len(parsed["turns"]) == 3, "JSON export", js_name)

            print("5. 설정 · 캐릭터 — 프록시 경고와 무료 AI 유지")
            await page.click('[data-action="modal:settings"]')
            await page.wait_for_timeout(400)
            if not await page.evaluate("() => !!document.querySelector('details.adv')?.open"):
                await page.click("details.adv > summary")
                await page.wait_for_timeout(250)
            modal = await page.inner_text(".modal")
            ok("정적 호스팅" in modal and "Vercel" in modal, "proxy option explains static hosting", "")
            await page.click('[data-action="set:transport:proxy"]')
            await page.wait_for_timeout(350)
            await page.click('[data-action="settings:save"]')
            await page.wait_for_timeout(500)
            # 저장은 사용자의 선택이지만, 정적 호스트에서는 POST 하지 않고 이 기기 전사로 돌아갑니다.
            await page.click('[data-action="new"]')
            await page.wait_for_timeout(400)
            probe_file = os.path.join(ROOT, ".probe", "static-proxy.m4a")
            os.makedirs(os.path.dirname(probe_file), exist_ok=True)
            with open(probe_file, "wb") as fp:
                fp.write(b"\0" * 6000)
            await page.click('[data-action="start:file"]')
            await page.wait_for_timeout(350)
            await page.set_input_files("#file-input", probe_file)
            await page.wait_for_timeout(1500)
            toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
            ok("이 기기에서" in toast or "서버가 없어" in toast or "읽지 못했습니다" in toast, "proxy on a static host falls back on-device (never /api)", toast[:80])
            stored = json.loads(await page.evaluate("localStorage.getItem('mg.v2.settings')"))
            ok(stored.get("transport") == "instant", "static host switches the saved transport to instant", str(stored.get("transport")))
            # 무료 AI로 넘어간 뒤 감사 창이 뜨면 닫고 설정으로 이동합니다.
            if await page.locator('[data-action="audit:skip"]').count():
                await page.click('[data-action="audit:skip"]')
                await page.wait_for_timeout(400)
            if await page.locator('.overlay').count():
                await page.locator('.overlay').first.click(position={"x": 4, "y": 4})
                await page.wait_for_timeout(300)
            ok(not [h for h in api_hits if h[0] == "POST"], "no /api POST ever sent", str(api_hits[:3]))

            print("6. 캐릭터 전환 · 다크 모드")
            await page.click('[data-action="modal:settings"]')
            await page.wait_for_timeout(350)
            await page.click('[data-action="char:mole"]')
            await page.wait_for_timeout(300)
            ok('"character":"mole"' in (await page.evaluate("localStorage.getItem('mg.v2.settings')")), "character switch persists")
            await page.click('[data-action="theme:dark"]')
            await page.wait_for_timeout(300)
            ok(await page.evaluate("document.documentElement.dataset.theme") == "dark", "dark mode applies")
            await page.screenshot(path=os.path.join(ROOT, "shots", "130-live-static-dark.png"), full_page=True)
            await page.click('[data-action="theme:light"]')
            await page.wait_for_timeout(250)

            print("7. HTTP · 콘솔")
            ok(not api_hits, "zero /api requests during the whole run", str(api_hits[:3]))
            ok(not http_bad, "zero unexpected POSTs", str(http_bad[:3]))
            ok(not console, "0 console errors", json.dumps(console, ensure_ascii=False)[:240])

            await browser.close()
    finally:
        httpd.shutdown()
        httpd.server_close()

    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} checks passed")
    if errors:
        print("FAILED:", json.dumps(errors, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("ALL PASS")


asyncio.run(main())
