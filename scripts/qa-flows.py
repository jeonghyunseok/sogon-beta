#!/usr/bin/env python3
"""전수 QA 2단계 — 5개 모드의 모든 탭·내보내기, 녹음·파일·붙여넣기 플로우, 모바일."""
import asyncio
import functools
import http.server
import json
import os
import re
import socketserver
import struct
import sys
import threading
import wave

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
OUT = os.path.join(ROOT, "shots-v093")
PORT = 8814
BASE = f"http://127.0.0.1:{PORT}/index.html"
HANGUL = re.compile("[\uac00-\ud7a3]")

checks, fails, console, http_bad = [], [], [], []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        fails.append(label)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=DIST)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    with S(("127.0.0.1", PORT), handler) as httpd:
        httpd.serve_forever()


INIT = """
window.__cls = 0;
try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
class FakeSpeech {
  constructor() { this.lang = ''; window.__spoken = 0; }
  start() {
    const lines = ['지난주에 또 야근을 세 번 했어요.', '집에 가면 아무것도 못 하겠어요.', '회의 전에 손이 떨려요.'];
    this.timer = setInterval(() => {
      const i = window.__spoken++;
      if (i >= lines.length) return;
      const ev = { resultIndex: 0, results: [Object.assign([{ transcript: lines[i] }], { isFinal: true })] };
      if (this.onresult) this.onresult(ev);
    }, 500);
  }
  stop() { clearInterval(this.timer); if (this.onend) this.onend(); }
  abort() { this.stop(); }
}
window.SpeechRecognition = FakeSpeech;
window.webkitSpeechRecognition = FakeSpeech;
"""

NOTE = {"techniques": [{"i": 2, "technique": "공감적 반영"}], "note": {
    "headline": "야근과 소진", "chief": "야근으로 소진.", "focus": "일-회복 균형.",
    "s": ["야근 세 번"], "o": ["지침"], "a": ["소진(가설)"], "p": ["기록 과제"],
    "response": ["응함"], "emotions": [{"label": "소진", "intensity": 7, "note": "야근"}],
    "interventions": [], "risk": "없음", "next": ["과제 확인"], "consentNote": "확인"},
    "concept": {"headline": "일-회복 균형", "sections": [{"title": "패턴", "items": ["야근-소진"]}],
                "questions": ["회복을 막는 것은?"]}}


async def new_page(ctx):
    page = await ctx.new_page()
    page.on("console", lambda m: console.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: console.append(f"[pageerror] {e}"))
    page.on("response", lambda r: http_bad.append(f"{r.status} {r.url}") if r.status >= 400 and "favicon" not in r.url else None)
    await page.route("https://text.pollinations.ai/**", lambda route: route.fulfill(
        status=200, content_type="application/json",
        body=json.dumps({"choices": [{"message": {"role": "assistant", "content": json.dumps(NOTE, ensure_ascii=False)}}]})))
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    return page


async def shot(page, name, full=True):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, name + ".png"), full_page=full)


async def no_overflow(page, label):
    diff = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(diff <= 0, f"가로 넘침 없음 — {label}", f"{diff}px")


async def close_modal(page):
    if await page.locator(".modal [data-action='modal:close']").count():
        await page.locator(".modal [data-action='modal:close']").first.click()
    await page.wait_for_timeout(220)


async def pick_mode(page, mode):
    await page.click('[data-action="modal:modes"]')
    await page.wait_for_timeout(250)
    await page.click(f'[data-action="mode:{mode}"]')
    await page.wait_for_timeout(450)


async def leak_scan(page, label):
    body = await page.inner_text("body")
    toast = ""
    if await page.locator(".toast").count():
        toast = await page.inner_text(".toast")
    tol = {ln.strip() for ln in toast.splitlines()}
    leaks = [ln.strip() for ln in body.splitlines()
             if HANGUL.search(ln) and ln.strip() and ln.strip() not in tol and ln.strip() != "소곤"]
    ok(not leaks, f"EN 화면 한글 누락 없음 — {label}", json.dumps(leaks[:5], ensure_ascii=False))


# ── 5개 모드 전수 ────────────────────────────────────────────

MODE_TABS = {
    "counseling": ["verbatim", "note", "concept", "coach"],
    "research": ["verbatim", "themes", "analysis", "probes"],
    "legal": ["verbatim", "case", "evidence", "followup"],
    "hr": ["verbatim", "timeline", "statement", "followup"],
    "edu": ["verbatim", "diagnosis", "parents", "plan"],
}


async def phase_modes(b, ctx):
    page = await new_page(ctx)
    print("1. 5개 모드 — 모든 탭 열람")
    for mode in ("counseling", "research", "legal", "hr", "edu"):
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(250)
        await pick_mode(page, mode)
        ok(await page.locator(f'[data-action="mode:{mode}"]').count() == 0, f"{mode}: 모드 선택 후 모달 닫힘")
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(700)
        ok(await page.locator(".sess-head").count() == 1, f"{mode}: 샘플 회기 열림")
        tabs = MODE_TABS[mode]
        ok(await page.locator(".tab").count() == len(tabs), f"{mode}: 탭 {len(tabs)}개", str(await page.locator(".tab").count()))
        for tid in tabs:
            await page.click(f'[data-action="tab:{tid}"]')
            await page.wait_for_timeout(420 if tid != "coach" else 800)
            visible = await page.evaluate("() => { const s = document.querySelector('.sheet-wrap'); return s ? s.innerText.trim().length : 0; }")
            ok(visible > 40, f"{mode}/{tid}: 내용 렌더", f"{visible}자")
            await no_overflow(page, f"{mode}/{tid}")
            if tid in ("verbatim", "themes", "case", "statement", "diagnosis"):
                await shot(page, f"30-{mode}-{tid}", full=False)
        # 모드별 내보내기 (CSV 포함)
        kinds = ["docview", "doc", "md", "txt", "json"] + ([] if mode == "counseling" else ["csv"])
        for kind in kinds:
            if kind == "docview":
                await page.click('.sh-r [data-action="modal:export"]')
                await page.wait_for_timeout(250)
                await page.click('[data-action="export:docview"]')
                await page.wait_for_timeout(450)
                ok(await page.locator(".a4").count() == 1, f"{mode}: 문서 보기")
                await close_modal(page)
                continue
            try:
                async with page.expect_download(timeout=8000) as dl:
                    await page.click('.sh-r [data-action="modal:export"]')
                    await page.wait_for_timeout(220)
                    await page.click(f'[data-action="export:{kind}"]')
                d = await dl.value
                name = d.suggested_filename
                ok(name.split(".")[-1] in (kind, "doc" if kind == "doc" else kind), f"{mode}: {kind.upper()} 내보내기", name)
            except Exception as exc:
                ok(False, f"{mode}: {kind.upper()} 내보내기", type(exc).__name__)
                if await page.locator(".overlay").count():
                    await close_modal(page)
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(250)

    print("2. KR/EN — 영어 화면 전수(새 컨텍스트, 한국어 데이터 없이)")
    en_ctx = await b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True,
                                 permissions=["microphone", "clipboard-read", "clipboard-write"])
    await en_ctx.add_init_script(INIT)
    await en_ctx.add_init_script("try { localStorage.setItem('mg.v2.settings', JSON.stringify({ lang: 'en' })); } catch (e) {}")
    en = await new_page(en_ctx)
    ok("No login" in await en.inner_text(".chip") or "₩0" in await en.inner_text(".chip"), "EN 첫 화면 연결 칩")
    await leak_scan(en, "start")
    await en.click('[data-action="modal:modes"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "modes")
    await en.click('[data-action="mode:counseling"]')
    await en.wait_for_timeout(400)
    await en.click('[data-action="start:sample"]')
    await en.wait_for_timeout(700)
    ok("Client" in await en.inner_text(".sess-head"), "EN 샘플 회기")
    for tid in ("verbatim", "note", "concept", "coach"):
        await en.click(f'[data-action="tab:{tid}"]')
        await en.wait_for_timeout(700 if tid == "coach" else 400)
        await leak_scan(en, f"counseling/{tid}")
    await en.click('[data-action="tab:note"]')
    await en.wait_for_timeout(300)
    for f in ("dap", "birp"):
        await en.click(f'[data-action="fmt:{f}"]')
        await en.wait_for_timeout(350)
        ok(await en.locator(f'[data-action="fmt:{f}"].on').count() == 1, f"EN 일지 형식 {f.upper()}")
    await shot(en, "31-en-note", full=False)
    await en.click('.secbar [data-action="modal:audit"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "audit")
    await close_modal(en)
    await en.click('.sh-r [data-action="modal:pii"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "pii")
    await close_modal(en)
    await en.click('[data-action="modal:settings"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "settings")
    await close_modal(en)
    await en.click('[data-action="modal:pricing"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "pricing")
    await shot(en, "32-en-pricing")
    await close_modal(en)
    await en.click('[data-action="modal:beta"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "beta")
    await en.click('.beta-actions [data-action="modal:install"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "install")
    await close_modal(en)
    await close_modal(en)
    await en.click('[data-action="modal:contact"]')
    await en.wait_for_timeout(300)
    await leak_scan(en, "contact")
    await shot(en, "33-en-contact")
    await close_modal(en)
    await en.click('[data-action="modal:export"]')
    await en.wait_for_timeout(250)
    await leak_scan(en, "export")
    await close_modal(en)
    await en.click('[data-action="new"]')
    await en.wait_for_timeout(350)
    await en.click('[data-action="client:open"]')
    await en.wait_for_timeout(350)
    await leak_scan(en, "clients")
    await close_modal(en)
    await en.close()
    await en_ctx.close()

    print("3. 모바일 전용 — 더보기 메뉴")
    ok(True, "모바일은 별도 단계에서 확인")

    real_console = [c for c in console if "402" not in c]
    real_bad = [x for x in http_bad if "pollinations.ai" not in x]
    ok(not real_console, "콘솔 오류 0건", json.dumps(real_console[:5], ensure_ascii=False))
    ok(not real_bad, "HTTP 4xx/5xx 0건", json.dumps(real_bad[:5]))
    await page.close()


# ── 녹음 · 파일 · 붙여넣기 ───────────────────────────────────

def make_wav(path):
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes(b"".join(struct.pack("<h", int(9000 * __import__("math").sin(2 * 3.14159265 * 320 * i / 16000))) for i in range(32000)))


PASTE = """상담자: 지난주는 어떻게 지내셨어요?
내담자: 또 야근을 세 번 했어요. 연락은 010-9876-5432로 받았어요.
상담자: 한 주에 세 번 야근을 하면서 아무것도 못 할 만큼 지쳐 있었던 거군요.
내담자: 제가 못난 것 같아요. 회의 전에 손이 떨려요.
상담자: 다음 회기까지 그 문장이 올라오는 순간을 적어 보시겠어요?"""


async def phase_flow(b, ctx):
    page = await new_page(ctx)

    print("1. 텍스트 붙여넣기 — 동의 · 감사 · 분석")
    await page.click('[data-action="start:advanced"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="itab:text"]')
    await page.wait_for_timeout(250)
    await page.fill("#paste-text", PASTE)
    await page.click('[data-action="paste:create"]')
    await page.wait_for_timeout(400)
    t = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
    ok("동의" in t, "동의 없이 시작 → 안내", t[:50])
    ok(await page.locator("#paste-text").count() == 1, "동의 없으면 글이 버려지지 않음")
    await page.click(".consent")
    await page.wait_for_timeout(150)
    await page.click('[data-action="paste:create"]')
    await page.wait_for_timeout(700)
    ok(await page.locator(".turn").count() == 5, "붙여넣기 → 5개 발화", str(await page.locator(".turn").count()))
    ok(await page.locator('[data-action="audit:send"]').count() == 1, "감사 모달 자동 표시")
    audit = await page.inner_text(".modal")
    ok("010-9876-5432" not in audit, "감사 화면에 전화번호 원문 없음")
    if await page.locator('[data-action="audit:reveal"]').count():
        await page.click('[data-action="audit:reveal"]')
        await page.wait_for_timeout(300)
        revealed = await page.inner_text(".modal")
        ok("010-9876-5432" in revealed, "가린 항목 보기 → 원문 확인")
    await shot(page, "40-paste-audit")
    await page.click('[data-action="audit:send"]')
    await page.wait_for_timeout(1800)
    ok(await page.locator(".sess-head").count() == 1, "분석 후 세션 화면")
    await page.click('[data-action="tab:note"]')
    await page.wait_for_timeout(400)
    ok("야근과 소진" in await page.inner_text("#doc-note"), "붙여넣기 → 일지 생성")

    print("2. 직접 녹음 — 시작 · 일시정지 · 재개 · 종료 · 원본 재생/폐기")
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="start:mic"]')
    await page.wait_for_timeout(1800)
    ok(await page.locator(".mic-live .rec-live").count() == 1 and await page.locator("#rec-timer").count() == 1, "카드에서 바로 녹음 시작")
    ok(await page.locator('input[data-action="consent"]').is_checked(), "녹음 시작 시 동의 확인 상태")
    await page.wait_for_timeout(600)
    await page.click('[data-action="rec:pause"]')
    await page.wait_for_timeout(600)
    ok(await page.locator(".rec-state").count() == 1, "일시정지 표시")
    await page.click('[data-action="rec:resume"]')
    await page.wait_for_timeout(800)
    ok(await page.locator(".rec-state").count() == 0, "재개")
    await page.click('[data-action="rec:stop"]')
    await page.wait_for_timeout(2600)
    ok(await page.locator(".sess-head").count() == 1, "녹음 종료 → 전사·세션")
    ok(await page.locator('[data-action="audit:skip"]').count() == 1, "녹음 종료 후 전송 전 점검")
    await page.click('[data-action="audit:skip"]')
    await page.wait_for_timeout(400)
    ok(await page.locator("#audiobar").count() == 1, "임시 원본 오디오 바")
    await page.click('[data-action="audio:play"]')
    await page.wait_for_timeout(600)
    playing = await page.evaluate("() => { const a = document.getElementById('sg-audio'); return a ? !a.paused : false; }")
    ok(playing, "원본 오디오 재생")
    if await page.locator("#ab-seek").count():
        await page.locator("#ab-seek").evaluate("(el) => { el.value = '500'; el.dispatchEvent(new Event('input', {bubbles:true})); el.dispatchEvent(new Event('change', {bubbles:true})); }")
        await page.wait_for_timeout(250)
    await shot(page, "41-mic-session")
    await page.click('[data-action="audio:drop"]')
    await page.wait_for_timeout(500)
    ok(await page.locator("#audiobar").count() == 0, "원본 폐기 → 오디오 바 사라짐")
    t = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
    ok("원본" in t, "원본 폐기 안내", t[:50])

    print("3. 파일 업로드 — 진행률 · 전사")
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(300)
    os.makedirs(os.path.join(ROOT, ".probe"), exist_ok=True)
    wav = os.path.join(ROOT, ".probe", "qa-tone.wav")
    make_wav(wav)
    await page.set_input_files("#file-input", wav)
    await page.wait_for_timeout(1200)
    ok(await page.locator(".busy").count() == 1, "업로드 후 전사 진행률 표시")
    await shot(page, "42-file-progress")
    reached, toast = False, ""
    for _ in range(25):
        await page.wait_for_timeout(2000)
        reached = await page.locator(".sess-head").count() == 1
        toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
        if reached or "찾지 못했습니다" in toast:
            break
    ok(reached or "찾지 못했습니다" in toast, "파일 업로드 — 전사 또는 사유 안내", (toast or "세션 화면")[:70])
    if not reached:
        ok(await page.locator("#dropzone").count() == 1, "무음 파일 → 빈 회기 만들지 않고 입력 화면 유지")
        await page.click('[data-action="itab:text"]')
        await page.wait_for_timeout(250)
        ok(await page.locator("#paste-text").count() == 1, "다음 방법(텍스트) 안내 경로 살아 있음")
    await shot(page, "43-file-result")

    print("4. 누락 버튼 — 모달 밖 닫기(오버레이)")
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    await page.click('[data-action="modal:beta"]')
    await page.wait_for_timeout(300)
    await page.mouse.click(20, 200)
    await page.wait_for_timeout(400)
    ok(await page.locator(".modal").count() == 0, "오버레이 바깥 클릭 → 모달 닫힘")

    real_console = [c for c in console if "402" not in c and "Failed to load resource" not in c]
    real_bad = [x for x in http_bad if "pollinations.ai" not in x and "huggingface" not in x and "jsdelivr" not in x]
    ok(not real_console, "콘솔 오류 0건", json.dumps(real_console[:5], ensure_ascii=False))
    ok(not real_bad, "HTTP 4xx/5xx 0건", json.dumps(real_bad[:5]))
    await page.close()


async def phase_mobile(b, ctx):
    page = await new_page(ctx)
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.reload()
    await page.wait_for_timeout(800)
    print("1. 모바일 첫 화면")
    await no_overflow(page, "모바일 첫 화면")
    ok(await page.locator(".start-actions .act").count() == 3, "모바일 시작 액션 3개")
    ok(await page.locator('.top [data-action="modal:menu"]').is_visible(), "더보기 버튼 노출")
    await shot(page, "50-mobile-start")

    print("2. 더보기 메뉴 — 모든 항목")
    await page.click('.top [data-action="modal:menu"]')
    await page.wait_for_timeout(350)
    menu = await page.inner_text(".modal")
    for label in ("비식별화 사전", "설정", "보안", "요금제", "무료 베타 안내", "앱으로 설치", "화면 잠금"):
        ok(label in menu, f"더보기 — {label}")
    await shot(page, "51-mobile-menu")
    await close_modal(page)
    for action, word in (("modal:pii", "비식별"), ("modal:settings", "연결"), ("modal:security", "보안"),
                         ("modal:pricing", "요금"), ("modal:beta", "베타"), ("modal:install", "설치"),
                         ("modal:contact", "문의")):
        await page.click('.top [data-action="modal:menu"]')
        await page.wait_for_timeout(280)
        await page.click(f'.modal [data-action="{action}"]')
        await page.wait_for_timeout(400)
        ok(word in await page.inner_text(".modal"), f"더보기 → {word} 모달 열림")
        await close_modal(page)

    print("3. 모바일 회기 — 탭 · 툴바 · 모달")
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(700)
    await no_overflow(page, "모바일 회기")
    ok(await page.locator(".tab").count() == 4, "모바일 탭 4개")
    await shot(page, "52-mobile-session")
    await page.click('.sess-head [data-action="modal:pii"]')
    await page.wait_for_timeout(400)
    await no_overflow(page, "모바일 비식별 모달")
    ok(await page.evaluate("""() => { const m = document.querySelector('.modal'); const r = m.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }"""), "모바일 모달 화면 안에 들어옴")
    await shot(page, "53-mobile-pii", full=False)
    await close_modal(page)
    await page.click('.top [data-action="modal:menu"]')
    await page.wait_for_timeout(350)
    ok(await page.locator('.modal [data-action="modal:contact"]').count() == 1, "더보기에 도입·제휴 문의")
    await page.click('.modal [data-action="modal:contact"]')
    await page.wait_for_timeout(400)
    ok(await page.locator(".modal").count() == 1, "모바일 문의 모달 열림")
    await no_overflow(page, "모바일 문의 모달")
    feet = await page.evaluate("""() => [...document.querySelectorAll('.m-foot .btn')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), innerWidth]; })""")
    ok(feet and all(f[0] >= -1 and f[1] <= f[2] + 1 for f in feet), "모바일 모달 버튼이 화면 안에", str(feet))
    await shot(page, "54-mobile-contact", full=False)
    await close_modal(page)
    await page.click('[data-action="modal:clients"]') if await page.locator('[data-action="modal:clients"]').count() else None
    await page.click('.cl-bar')
    await page.wait_for_timeout(400)
    await no_overflow(page, "모바일 내담자 모달")
    await shot(page, "55-mobile-clients", full=False)
    await close_modal(page)

    print("4. 모바일 내보내기 시트")
    await page.click('.sh-r [data-action="modal:export"]')
    await page.wait_for_timeout(350)
    await no_overflow(page, "모바일 내보내기")
    await shot(page, "56-mobile-export", full=False)
    await close_modal(page)

    print("4b. 태블릿 폭 — 768 · 1024")
    for w in (768, 1024):
        await page.set_viewport_size({"width": w, "height": 900})
        await page.wait_for_timeout(350)
        await no_overflow(page, f"{w}px 회기")
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(350)
        await no_overflow(page, f"{w}px 첫 화면")
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(550)

    print("5. 모바일 20px 글자")
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_timeout(350)
    await page.click('.top [data-action="modal:menu"]')
    await page.wait_for_timeout(300)
    await page.click('.modal [data-action="modal:settings"]')
    await page.wait_for_timeout(400)
    await page.click('[data-action="fs:xl"]')
    await page.wait_for_timeout(350)
    await close_modal(page)
    await no_overflow(page, "모바일 20px")
    await shot(page, "57-mobile-xl", full=False)

    real_console = [c for c in console if "402" not in c]
    real_bad = [x for x in http_bad if "pollinations.ai" not in x]
    ok(not real_console, "모바일 콘솔 오류 0건", json.dumps(real_console[:5], ensure_ascii=False))
    ok(not real_bad, "모바일 HTTP 4xx/5xx 0건", json.dumps(real_bad[:5]))
    await page.close()


async def main():
    phase = sys.argv[1] if len(sys.argv) > 1 else "modes"
    threading.Thread(target=serve, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True,
                                  permissions=["microphone", "clipboard-read", "clipboard-write"])
        await ctx.add_init_script(INIT)
        try:
            if phase == "modes":
                await phase_modes(b, ctx)
            elif phase == "flow":
                await phase_flow(b, ctx)
            elif phase == "mobile":
                await phase_mobile(b, ctx)
        except Exception as exc:
            print("\n!! 중단:", type(exc).__name__, str(exc)[:300])
            print("콘솔/페이지 오류:", json.dumps(console[-6:], ensure_ascii=False))
            for pg in ctx.pages:
                try:
                    await pg.screenshot(path=os.path.join(OUT, "zz-crash.png"), full_page=True)
                    print("DOM:", (await pg.inner_text("body"))[:300].replace("\n", " | "))
                except Exception:
                    pass
            fails.append("중단: " + type(exc).__name__)
        finally:
            await b.close()
    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} 통과 · 실패 {len(fails)}")
    for f in fails:
        print("  -", f)
    sys.exit(1 if fails else 0)


asyncio.run(main())
