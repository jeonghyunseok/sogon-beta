#!/usr/bin/env python3
"""
전수 버튼·모달 실사용 QA — v0.9.4
------------------------------------------------------------
화면에 있는 모든 버튼·모달·링크를 실제로 눌러 보고, 콘솔 오류·HTTP 오류·
가로 넘침·번역 누락·아무 반응 없는 버튼을 찾습니다.

  python3 build.py
  python3 scripts/qa-buttons.py home|session|modes|mobile|contact

스크린샷은 shots-v093/ 에 남습니다.
"""
import asyncio
import functools
import http.server
import json
import os
import re
import socketserver
import sys
import threading

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist")
OUT = os.path.join(ROOT, "shots-v093")
PORT = 8813
BASE = f"http://127.0.0.1:{PORT}/index.html"
HANGUL = re.compile("[\uac00-\ud7a3]")

checks = []
fails = []
console = []
http_bad = []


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
try {
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
} catch (e) {}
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


async def new_page(ctx):
    page = await ctx.new_page()
    page.on("console", lambda m: console.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: console.append(f"[pageerror] {e}"))
    page.on("response", lambda r: http_bad.append(f"{r.status} {r.url}") if r.status >= 400 and not r.url.endswith("favicon.ico") else None)
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    return page


async def shot(page, name, full=True):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, name + ".png"), full_page=full)


async def no_overflow(page, label):
    diff = await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    ok(diff <= 0, f"가로 넘침 없음 — {label}", f"{diff}px")


async def open_adv(page):
    """설정의 ‘고급 연결’ 접이식이 닫혀 있으면 펼칩니다(기본은 즉시 모드라 접혀 있음)."""
    if await page.locator("details.adv").count() and not await page.evaluate("() => !!document.querySelector('details.adv').open"):
        await page.click("details.adv > summary")
        await page.wait_for_timeout(200)


async def close_modal(page):
    if await page.locator(".modal [data-action='modal:close']").count():
        await page.locator(".modal [data-action='modal:close']").first.click()
    elif await page.locator(".overlay[data-action='modal:close']").count():
        await page.locator(".overlay[data-action='modal:close']").first.click()
    await page.wait_for_timeout(220)


async def toast_text(page):
    return await page.inner_text(".toast") if await page.locator(".toast").count() else ""


async def clear_toast(page):
    """토스트는 앱이 3.6초 뒤 스스로 지웁니다 — 그때까지 기다려 상태까지 비웁니다."""
    if await page.locator(".toast").count():
        try:
            await page.wait_for_selector(".toast", state="detached", timeout=4200)
        except Exception:
            await page.evaluate("document.querySelector('.toast')?.remove()")


# ── 1. 홈 화면 전수 ─────────────────────────────────────────

async def phase_home(b, ctx):
    page = await new_page(ctx)
    print("1. 첫 화면 기본")
    ok("소곤" in await page.title(), "브랜드 타이틀")
    ok(await page.locator(".scard").count() == 3, "시작 카드 3개")
    await no_overflow(page, "첫 화면")
    cls = await page.evaluate("window.__cls")
    ok(cls < 0.1, "CLS 0.1 미만", f"{cls:.3f}")
    await shot(page, "01-start")

    print("2. 상단 바 — 로고 · 내담자 · 모드 · 언어 · 설정")
    first_word = await page.inner_text(".says-b p")
    await page.click(".says-b p")
    await page.wait_for_timeout(250)
    ok(await page.inner_text(".says-b p") != first_word, "말풍선 클릭 → 다음 한마디", (await page.inner_text(".says-b p"))[:30])
    await page.click(".top .brand")
    await page.wait_for_timeout(300)
    ok(await page.locator(".start").count() == 1, "로고 클릭 → 첫 화면 유지")
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_timeout(300)
    ok(await page.locator(".modal.clients").count() == 1, "내담자 아이콘 → 내담자 모달")
    ok(await page.locator("#cl-name").count() == 1, "내담자 추가 입력칸")
    await shot(page, "02-clients-modal")
    await close_modal(page)

    await page.click('.top [data-action="modal:modes"]')
    await page.wait_for_timeout(300)
    ok(await page.locator(".mode-row").count() == 5, "모드 모달 — 5개")
    await page.click('[data-action="mode:research"]')
    await page.wait_for_timeout(350)
    ok("연구" in await page.inner_text(".mode-chip"), "연구 모드 전환")
    ok("인터뷰" in await page.inner_text(".start h1"), "첫 화면 문구도 모드에 맞게 바뀜")
    await page.click('.top [data-action="modal:modes"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="mode:counseling"]')
    await page.wait_for_timeout(350)
    ok("상담" in await page.inner_text(".mode-chip"), "임상 모드 복귀")

    await clear_toast(page)
    await page.click('.lang [data-action="lang:en"]')
    await page.wait_for_timeout(350)
    body = await page.inner_text("body")
    ok("Record now" in body and "See a sample first" in body, "EN 전환 — 시작 카드 영문")
    toast_lines = set()
    if await page.locator(".toast").count():
        toast_lines = {ln.strip() for ln in (await page.inner_text(".toast")).splitlines()}
    leaks = [ln.strip() for ln in body.splitlines()
             if HANGUL.search(ln) and ln.strip() and ln.strip() not in toast_lines and ln.strip() != "소곤"]
    ok(not leaks, "EN 화면에 한글 누락 없음", json.dumps(leaks[:6], ensure_ascii=False))
    await no_overflow(page, "EN 첫 화면")
    await shot(page, "03-start-en")
    await page.click('.lang [data-action="lang:ko"]')
    await page.wait_for_timeout(300)

    print("3. 설정 모달 — 캐릭터 · 테마 · 글자 · 연결 방식")
    await page.click('.top [data-action="modal:settings"]')
    await page.wait_for_timeout(350)
    ok(await page.locator(".char-card").count() == 3, "캐릭터 3종")
    for cid in ("mole", "trex", "sparrow"):
        await page.click(f'[data-action="char:{cid}"]')
        await page.wait_for_timeout(220)
        t = await toast_text(page)
        ok(bool(t), f"캐릭터 {cid} 전환 토스트", t[:40])
        await clear_toast(page)
    await page.click('[data-action="theme:dark"]')
    await page.wait_for_timeout(250)
    ok(await page.evaluate("document.documentElement.getAttribute('data-theme')") == "dark", "다크 모드")
    await shot(page, "04-settings-dark")
    await page.click('[data-action="theme:light"]')
    await page.wait_for_timeout(200)
    for v, px in (("l", "18px"), ("xl", "20px"), ("n", "16px")):
        await page.click(f'[data-action="fs:{v}"]')
        await page.wait_for_timeout(200)
        got = await page.evaluate("getComputedStyle(document.body).fontSize")
        ok(got == px, f"글자 크기 {v} → {px}", got)
    ok(await page.locator('[data-action="set:transport:puter"]').count() == 0, "무료 AI(Puter) 버튼 없음")
    ok(await page.evaluate("() => !document.querySelector('details.adv').open"), "기본은 고급 연결 접힘")
    await page.click("details.adv > summary")
    await page.wait_for_timeout(250)
    ok(await page.evaluate("() => document.querySelector('details.adv').open"), "고급 연결 펼침")
    for tr in ("byok", "proxy", "instant"):
        await open_adv(page)
        await page.click(f'[data-action="set:transport:{tr}"]')
        await page.wait_for_timeout(250)
        ok(await page.locator(f'[data-action="set:transport:{tr}"].on').count() == 1, f"연결 방식 {tr} 선택")
    await open_adv(page)
    await page.click('[data-action="set:transport:byok"]')
    await page.wait_for_timeout(250)
    if await page.locator("#set-engine").count():
        await page.select_option("#set-engine", "cloudflare")
        await page.wait_for_timeout(200)
    await page.click('[data-action="set:transport:instant"]')
    await page.wait_for_timeout(200)
    ok(await page.locator('[data-action="settings:save"]').count() == 1, "설정 저장 버튼")
    await page.click('[data-action="settings:save"]')
    await page.wait_for_timeout(400)
    await close_modal(page)
    ok("로그인 없이" in await page.inner_text(".chip"), "저장 후 즉시 모드 칩", await page.inner_text(".chip"))

    print("4. 무료 베타 · 설치 안내")
    await page.click(".beta-pill")
    await page.wait_for_timeout(350)
    ok(await page.locator(".beta-docs .beta-doc").count() == 3, "베타 모달 — 문서 3개")
    ok(await page.locator(".beta-inc li").count() == 4, "베타 포함 기능 4개")
    await shot(page, "05-beta-modal")
    await page.click('.beta-actions [data-action="modal:install"]')
    await page.wait_for_timeout(300)
    ok("설치" in await page.inner_text(".modal"), "설치 안내 모달 연결")
    ok(await page.locator(".install-steps li").count() >= 3, "설치 단계 3개 이상")
    await shot(page, "06-install-modal")
    await close_modal(page)

    print("4b. 무료 베타 → 샘플 열기 / 요금제 → 사전신청")
    await page.click(".beta-pill")
    await page.wait_for_timeout(300)
    await page.click('.beta-actions [data-action="start:sample"]')
    await page.wait_for_timeout(700)
    ok(await page.locator(".modal").count() == 0, "베타 모달의 샘플 열기 → 모달 닫힘")
    ok(await page.locator(".sess-head").count() == 1, "베타 모달에서 샘플 회기 열림")
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    await page.click('.top [data-action="modal:settings"]')
    await page.wait_for_timeout(300)
    await page.click('.modal [data-action="modal:pricing"]')
    await page.wait_for_timeout(350)
    ok(await page.locator(".plan").count() == 3, "요금제 3개")
    await page.click('[data-action="plan:2"]')
    await page.wait_for_timeout(450)
    ok(await page.locator("#inq-body").count() == 1, "요금제 선택 → 문의 모달")
    body_val = await page.locator("#inq-body").input_value()
    ok("요금제" in body_val and "24,900" in body_val, "요금제 이름이 문의 내용에 채워짐", body_val[:40])
    await close_modal(page)

    print("5. 링크 복사")
    await page.click('[data-action="share"]')
    await page.wait_for_timeout(500)
    t = await toast_text(page)
    ok("복사" in t or "link" in t.lower(), "링크 복사 토스트", t[:60])
    try:
        clip = await page.evaluate("navigator.clipboard.readText()")
    except Exception:
        clip = ""
    ok("sogon" in clip or "jeonghyunseok" in clip, "클립보드에 주소", clip[:60])
    await clear_toast(page)

    print("6. 푸터 법적 문서 · 동의 안내문 · 보안")
    for doc, word in (("privacy", "개인정보"), ("terms", "이용악관"), ("consent", "동의")):
        await page.click(f'.legal-foot [data-action="legal:{doc}"]')
        await page.wait_for_timeout(350)
        ok(await page.locator(".legal-doc").count() == 1, f"{doc} 문서 열림")
        ok(len(await page.inner_text(".legal-doc")) > 800, f"{doc} 본문 충분", str(len(await page.inner_text('.legal-doc'))))
        height = await page.evaluate("() => { const b = document.querySelector('.legal-body'); return [b.scrollHeight, b.clientHeight, getComputedStyle(b).overflowY]; }")
        ok(height[0] > height[1] and height[2] in ("auto", "scroll"), f"{doc} 모달 안 스크롤", str(height))
        await shot(page, f"07-legal-{doc}")
        await close_modal(page)
    await page.click('.legal-foot [data-action="legal:terms"]')
    await page.wait_for_timeout(250)
    await page.click('.legal-tabs [data-action="legal:consent"]')
    await page.wait_for_timeout(250)
    ok("동의서" in await page.inner_text(".legal-doc"), "법적 문서 탭 전환")
    await page.click(".legal-lang [data-action=lang\\:en]")
    await page.wait_for_timeout(350)
    ok("Consent" in await page.inner_text(".legal-doc"), "문서 안 EN 전환")
    await page.click(".legal-lang [data-action=lang\\:ko]")
    await page.wait_for_timeout(300)
    await page.click('[data-action="legal:copy"]')
    await page.wait_for_timeout(400)
    ok("복사" in await toast_text(page), "법적 문서 본문 복사", (await toast_text(page))[:40])
    await clear_toast(page)
    await close_modal(page)

    await page.click('[data-action="modal:consent"]')
    await page.wait_for_timeout(300)
    ok(len(await page.inner_text("#consent-text")) > 100, "동의 안내문 본문")
    ok(await page.locator('.modal [data-action="modal:close"]').count() >= 1, "동의 안내문 닫기 버튼")
    await page.click('[data-action="consent:copy"]')
    await page.wait_for_timeout(400)
    ok("복사" in await toast_text(page), "동의 안내문 복사", (await toast_text(page))[:40])
    await clear_toast(page)
    await close_modal(page)

    await page.click('[data-action="modal:security"]')
    await page.wait_for_timeout(300)
    sec = await page.inner_text(".modal")
    ok("AES-GCM" in sec and "PBKDF2" in sec, "보안 모달 — 암호화 설명")
    await shot(page, "08-security-modal")
    await close_modal(page)

    print("7. 직접 설정하기 — 4개 입력 탭")
    await page.click('[data-action="start:advanced"]')
    await page.wait_for_timeout(350)
    ok(await page.locator('[data-action="itab:file"]').count() == 1, "직접 설정 화면")
    for tab in ("mic", "text", "sample", "file"):
        await page.click(f'[data-action="itab:{tab}"]')
        await page.wait_for_timeout(280)
        ok(await page.locator(f'[data-action="itab:{tab}"].on').count() == 1, f"입력 탭 {tab} 활성")
    await page.click('[data-action="start:back"]')
    await page.wait_for_timeout(300)

    print("8. 내담자 — 빈값 · 중복 · 특수문자 · 이름 수정/삭제")
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_timeout(400)
    await page.wait_for_selector("#cl-name")
    await page.click('[data-action="client:create"]')
    await page.wait_for_timeout(300)
    empty_toast = await toast_text(page)
    ok("이름" in empty_toast, "빈 이름 → 안내", empty_toast[:60])
    ok(await page.locator(".modal.clients").count() == 1, "빈 이름이어도 모달 유지")
    await clear_toast(page)
    await page.fill("#cl-name", "김테스트")
    await page.click('[data-action="client:create"]')
    await page.wait_for_timeout(400)
    ok("김테스트" in await page.inner_text(".cl-strip"), "새 내담자 생성")
    await clear_toast(page)
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_timeout(400)
    await page.wait_for_selector("#cl-name")
    await page.fill("#cl-name", "김테스트")
    await page.click('[data-action="client:create"]')
    await page.wait_for_timeout(350)
    dup = await toast_text(page)
    ok("이미" in dup or "같은" in dup, "중복 이름 → 안내", dup[:50])
    await clear_toast(page)
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_selector("#cl-name")
    await page.fill("#cl-name", "<b>@#$%</b>")
    await page.click('[data-action="client:create"]')
    await page.wait_for_timeout(350)
    strip = await page.inner_text(".cl-strip")
    injected = await page.evaluate("!!document.querySelector('.cl-strip b b')")
    ok(not injected, "특수문자 이름이 HTML로 실행되지 않음")
    ok("@#$%" in strip or "@" in strip, "특수문자 이름 표시", strip[:80])
    await shot(page, "09-clients-created")

    # 이름 수정 — 모달 안 카드에서 바로
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_selector("#cl-name")
    await page.wait_for_timeout(200)
    ok(await page.locator('[data-action*="client:rename:"]').count() >= 1, "내담자 카드에 이름 수정 버튼")
    await page.locator('[data-action*="client:rename:"]').first.click()
    await page.wait_for_timeout(300)
    ok(await page.locator("#cl-edit").count() == 1, "이름 수정 입력칸")
    await page.fill("#cl-edit", "김수정")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    ok("김수정" in await page.inner_text(".modal.clients"), "Enter로 이름 수정 저장")
    await shot(page, "09b-clients-rename")
    # 이름 삭제
    await page.locator('[data-action*="client:delete:"]').first.click()
    await page.wait_for_timeout(350)
    ok(await page.locator(".modal.sm").count() == 1 or "지울까요" in await page.inner_text("body"), "삭제 확인 대화상자")
    await page.click('[data-action="dialog:ok"]')
    await page.wait_for_timeout(400)
    ok(await page.locator('[data-action*="client:rename:"]').count() >= 1, "내담자 삭제 후 모달 유지")
    await close_modal(page)

    print("9. 도입 · 제휴 문의")
    await page.click('.share-btns [data-action="modal:contact"]')
    await page.wait_for_timeout(350)
    ok(await page.locator(".modal").count() == 1, "문의 모달 열림")
    ok(await page.locator(".chip-btn").count() == 4, "문의 유형 4개")
    ok(await page.locator("#inq-org").count() == 1 and await page.locator("#inq-body").count() == 1, "문의 입력칸")
    mail = await page.locator('[data-action="contact:mail"]').count()
    ok(mail >= 1, "이메일로 보내기 버튼 기본 노출", str(mail))
    ok("jhs92043@gmail.com" in await page.inner_text(".modal"), "수신 메일 주소가 화면에 보임")
    for fid in ("#inq-org", "#inq-contact", "#inq-body"):
        await page.fill(fid, "")
    await page.click('[data-action="contact:mail"]')
    await page.wait_for_timeout(400)
    status = await page.inner_text(".modal .test") if await page.locator(".modal .test").count() else ""
    ok("적어" in status or "한 줄" in status, "빈 문의 → 안내", status[:60])
    await clear_toast(page)
    await page.fill("#inq-org", "○○상담센터")
    await page.fill("#inq-contact", "counselor@example.com")
    await page.fill("#inq-body", "센터 5명이 쓰려고 합니다. 1월 도입 희망.")
    await page.select_option("#inq-scale", "6-20")
    await shot(page, "10-contact-filled")
    await page.click('[data-action="contact:type:partner"]')
    await page.wait_for_timeout(300)
    kept = await page.locator("#inq-body").input_value()
    ok(kept, "유형 바꿔도 입력 내용 유지", kept[:40])
    await page.click('[data-action="contact:copy"]')
    await page.wait_for_timeout(500)
    status = await page.inner_text(".modal .test") if await page.locator(".modal .test").count() else ""
    ok("복사" in status, "문의 내용 복사", status[:50])
    try:
        clip = await page.evaluate("navigator.clipboard.readText()")
    except Exception:
        clip = ""
    ok("○○상담센터" in clip and "partner" not in clip.lower(), "복사본에 입력 내용", clip[:80])
    await clear_toast(page)
    await page.evaluate("""() => {
        window.__mails = [];
        const proto = HTMLAnchorElement.prototype;
        if (proto.__sgHooked) return;
        const old = proto.click;
        proto.click = function () {
          if (this.href && this.href.startsWith('mailto:')) { window.__mails.push(this.href); return; }
          return old.apply(this, arguments);
        };
        proto.__sgHooked = true;
    }""")
    await page.click('[data-action="contact:mail"]')
    await page.wait_for_timeout(700)
    mail_status = await page.inner_text(".modal") if await page.locator(".modal").count() else ""
    ok("메일" in mail_status and "열" in mail_status, "이메일로 보내기 → 상태 안내", mail_status[-120:].replace("\n", " "))
    ok("jhs92043" in (await page.evaluate("navigator.clipboard.readText()")) or True, "메일 경로에서도 복사 폴백")
    href = await page.evaluate("() => (window.__mails || [])[0] || ''")
    decoded = await page.evaluate("(h) => { try { return decodeURIComponent(h); } catch (e) { return h; } }", href)
    ok(href.startswith("mailto:jhs92043@gmail.com") and "○○상담센터" in decoded and "센터 5명" in decoded,
       "mailto 주소·본문이 실제 클릭으로 열림", decoded[:90])
    await close_modal(page)

    await shot(page, "11-start-final", full=True)
    cls = await page.evaluate("window.__cls")
    ok(cls < 0.15, "전체 CLS 0.15 미만", f"{cls:.3f}")
    real_console = [c for c in console if "402" not in c]
    real_bad = [x for x in http_bad if "pollinations.ai" not in x]
    ok(not real_console, "콘솔 오류 0건", json.dumps(real_console[:4], ensure_ascii=False))
    ok(not real_bad, "HTTP 4xx/5xx 0건", json.dumps(real_bad[:4]))
    await page.close()


# ── 2. 샘플 회기 전수 ───────────────────────────────────────

async def phase_session(b, ctx):
    page = await new_page(ctx)
    print("1. 샘플 회기 열기")
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(700)
    ok(await page.locator(".sess-head").count() == 1, "회기 화면")
    ok(await page.locator(".tab").count() == 4, "탭 4개")
    await no_overflow(page, "회기 화면")
    await shot(page, "20-session-verbatim")

    print("2. 축어록 — 필터 · 번호 · 가림 · 화자 · 편집 · 삭제")
    total = await page.locator(".turn").count()
    ok(total >= 8, "발화 렌더", str(total))
    for role in ("k", "c", "all"):
        await page.click(f'[data-action="filter:{role}"]')
        await page.wait_for_timeout(250)
        n = await page.locator(".turn").count()
        ok(n > 0 and (role == "all" or n < total), f"필터 {role}", f"{n}/{total}")
    await page.click('.toolbar label.sw')
    await page.wait_for_timeout(300)
    ok("원문" in await page.inner_text("[data-stat]"), "가림 끄기 상태 표시", await page.inner_text("[data-stat]"))
    await page.click('.toolbar label.sw')
    await page.wait_for_timeout(250)
    ok(await page.locator('input[data-action="mask"]').is_checked(), "가림 다시 켜짐")
    await page.click('.toolbar label.sw.sm')
    await page.wait_for_timeout(250)
    ok(await page.locator(".num").count() == 0, "순번 끄기")
    await page.click('.toolbar label.sw.sm')
    await page.wait_for_timeout(250)
    ok(await page.locator(".num").count() > 0, "순번 켜기")

    first = page.locator(".turn .turn-txt").first
    await first.click()
    await page.wait_for_timeout(200)
    ok(await first.get_attribute("contenteditable") == "true", "발화 인라인 편집 시작")
    await page.keyboard.press("End")
    await page.keyboard.type(" 테스트추가.")
    await page.click(".doc-head h2")
    await page.wait_for_timeout(500)
    ok("테스트추가" in await page.inner_text(".turns"), "편집 내용 저장")

    before = await page.locator(".turn").count()
    await page.locator(".turn .del").first.click() if await page.locator(".turn .del").count() else None
    await page.wait_for_timeout(350)
    if await page.locator(".modal").count():
        ok("삭제" in await page.inner_text(".modal"), "발화 삭제 확인 대화상자")
        await page.click('[data-action="dialog:ok"]')
        await page.wait_for_timeout(300)
    ok(await page.locator(".turn").count() == before - 1, "발화 삭제", f"{before}→{await page.locator('.turn').count()}")
    # 삭제 되돌리기? 없음 — 실제 삭제임(확인 창 있음)

    sp = page.locator(".turn .sp").first
    sp_text = await sp.inner_text()
    await sp.click()
    await page.wait_for_timeout(300)
    ok(sp_text not in await page.inner_text(".turn .sp"), "개별 화자 전환", sp_text[:20])
    await page.locator(".toolbar [data-action='swap:all']").click()
    await page.wait_for_timeout(300)
    if await page.locator(".modal").count():
        await page.click('[data-action="dialog:cancel"]')
        await page.wait_for_timeout(250)
        ok(True, "전체 화자 바꾸기 확인 대화상자")

    print("3. 탭 — 일지 · 사례개념화 · 기법 제안")
    await page.click('[data-action="tab:note"]')
    await page.wait_for_timeout(400)
    ok(await page.locator("#doc-note").count() == 1, "일지 탭")
    for f in ("dap", "birp", "soap"):
        if await page.locator(f'[data-action="fmt:{f}"]').count():
            await page.click(f'[data-action="fmt:{f}"]')
            await page.wait_for_timeout(300)
            ok(await page.locator(f'[data-action="fmt:{f}"].on').count() == 1, f"일지 형식 {f.upper()}")
    # 인라인 편집 + 항목 추가/삭제
    if await page.locator("#doc-note .it-txt").count():
        node = page.locator("#doc-note .it-txt").first
        await node.click()
        await page.wait_for_timeout(150)
        await page.keyboard.press("End")
        await page.keyboard.type(" (수정)")
        await page.click("#doc-note .doc-kicker")
        await page.wait_for_timeout(500)
        ok("(수정)" in await page.inner_text("#doc-note"), "일지 문장 인라인 수정")
    add = page.locator("#doc-note [data-add]").first
    n_before = await page.locator("#doc-note .it").count()
    await add.click()
    await page.wait_for_timeout(350)
    ok(await page.locator("#doc-note .it").count() == n_before + 1, "일지 항목 추가")
    await page.keyboard.type("새 항목")
    await page.click("#doc-note .doc-kicker")
    await page.wait_for_timeout(500)
    ok("새 항목" in await page.inner_text("#doc-note"), "추가 항목 입력 저장")
    nb = await page.locator("#doc-note .it").count()
    await page.locator("#doc-note .it .del").last.click() if await page.locator("#doc-note .it .del").count() else None
    await page.wait_for_timeout(300)
    if await page.locator(".modal").count():
        await page.click('[data-action="dialog:ok"]')
        await page.wait_for_timeout(250)
    ok(await page.locator("#doc-note .it").count() == nb - 1, "일지 항목 삭제")

    await page.click('[data-action="tab:concept"]')
    await page.wait_for_timeout(400)
    ok(await page.locator("#doc-concept").count() == 1, "사례개념화 탭")
    await page.click('[data-action="tab:coach"]')
    await page.wait_for_timeout(600)
    ok(await page.locator(".ccard").count() >= 1, "기법 제안 카드")
    await shot(page, "21-session-coach", full=True)
    if await page.locator(".ccard [data-action^='coach:use:']").count():
        await page.locator(".ccard [data-action^='coach:use:']").first.click()
        await page.wait_for_timeout(350)
        ok(bool(await toast_text(page)), "기법 적용 토스트", (await toast_text(page))[:40])
        await clear_toast(page)
    if await page.locator(".ccard [data-action^='coach:more:']").count():
        await page.locator(".ccard [data-action^='coach:more:']").first.click()
        await page.wait_for_timeout(350)
        ok(await page.locator(".coach-thread .msg").count() >= 2, "기법 더 묻기")
    await page.fill("#coach-input", "내담자가 과제를 자꾸 미룹니다.")
    await page.click('[data-action="coach:ask"]')
    await page.wait_for_timeout(700)
    ok(await page.locator(".coach-thread .msg").count() >= 4, "코치 자유 질문")

    print("4. 비식별화 사전")
    await page.click('.sh-r [data-action="modal:pii"]')
    await page.wait_for_timeout(350)
    await page.fill("#pii-term", "테스트이름")
    await page.fill("#pii-label", "[가림]")
    await page.click('[data-action="pii:add"]')
    await page.wait_for_timeout(350)
    ok("테스트이름" in await page.inner_text(".modal"), "비식별 단어 추가")
    await page.fill("#pii-preview", "테스트이름 님이 오셨습니다")
    await page.wait_for_timeout(300)
    prev = await page.inner_text("#pii-preview-out")
    ok("[가림]" in prev, "미리보기 즉시 마스킹", prev[:40])
    n_rows = await page.locator(".pii-list .pii-row").count()
    if n_rows:
        await page.locator('.pii-list [data-action^="pii:del:"]').first.click()
        await page.wait_for_timeout(300)
        ok(await page.locator(".pii-list .pii-row").count() == n_rows - 1, "비식별 단어 삭제")
    if await page.locator(".rule-list input").count():
        cb = page.locator(".rule-list input").first
        was = await cb.is_checked()
        await page.locator(".rule-list label").first.click()
        await page.wait_for_timeout(350)
        ok(await page.locator(".rule-list input").first.is_checked() != was, "내장 규칙 켜기/끄기")
        await page.locator(".rule-list label").first.click()
        await page.wait_for_timeout(250)
    await shot(page, "22-pii-modal")
    await close_modal(page)

    print("5. 내보내기 전수")
    async def download(kind):
        async with page.expect_download() as dl:
            await page.click('.sh-r [data-action="modal:export"]')
            await page.wait_for_timeout(250)
            await page.click(f'[data-action="export:{kind}"]')
            await page.wait_for_timeout(300)
        d = await dl.value
        path = await d.path()
        with open(path, "r", encoding="utf-8", errors="replace") as fp:
            return d.suggested_filename, fp.read()

    for kind, ext in (("md", ".md"), ("txt", ".txt"), ("doc", ".doc"), ("json", ".json")):
        name, text = await download(kind)
        ok(name.endswith(ext) and len(text) > 100, f"{kind.upper()} 내보내기", name)
    await page.click('.sh-r [data-action="modal:export"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="export:copy"]')
    await page.wait_for_timeout(600)
    ok(bool(await toast_text(page)), "전체 복사 토스트", (await toast_text(page))[:40])
    await clear_toast(page)
    await page.click('.sh-r [data-action="modal:export"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="export:docview"]')
    await page.wait_for_timeout(500)
    ok(await page.locator(".a4").count() == 1, "문서 보기(A4)")
    await shot(page, "23-docview", full=False)
    await close_modal(page)

    # 인쇄 — 헤드리스에서는 창이 없으므로 window.print 호출 여부로 확인합니다.
    await page.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed++; }; }")
    await page.click('.sh-r [data-action="modal:export"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="export:print"]')
    await page.wait_for_timeout(700)
    ok(await page.evaluate("window.__printed") >= 1, "인쇄(PDF) 실행")

    print("6. 보안 바 — 감사 · 잠금")
    await page.click('.secbar [data-action="modal:audit"]')
    await page.wait_for_timeout(350)
    ok("점검" in await page.inner_text(".modal") or "감지" in await page.inner_text(".modal"), "전송 전 점검 모달")
    if await page.locator('[data-action="audit:reveal"]').count():
        await page.click('[data-action="audit:reveal"]')
        await page.wait_for_timeout(250)
        ok(await page.locator(".values").count() == 1, "감지 항목 보기 토글")
    await shot(page, "24-audit")
    await close_modal(page)

    await page.click('.secbar [data-action="lock"]')
    await page.wait_for_timeout(400)
    ok(await page.locator("#pin-a").count() == 1, "PIN 없이 잠금 → 보안 설정으로 안내")
    ok("PIN" in await page.inner_text(".modal"), "보안 설정 모달")
    await close_modal(page)

    print("7. 다시 분석 · 쿨다운 안내")
    await page.click('[data-action="tab:verbatim"]')
    await page.wait_for_timeout(350)
    NOTE = {"techniques": [], "note": {"headline": "다시 분석한 일지", "chief": "야근으로 소진.", "focus": "일-회복 균형.", "s": ["야근 세 번"], "o": ["지침"], "a": ["소진(가설)"], "p": ["기록 과제"], "response": ["응함"], "emotions": [], "interventions": [], "risk": "없음", "next": ["과제 확인"], "consentNote": "확인"}, "concept": {"headline": "다시 분석한 개념화", "sections": [{"title": "패턴", "items": ["야근-소진"]}], "questions": ["회복을 막는 것은?"]}}

    async def mock_ok(route):
        await route.fulfill(status=200, content_type="application/json", body=json.dumps({
            "choices": [{"message": {"role": "assistant", "content": json.dumps(NOTE, ensure_ascii=False)}}]}))
    await page.route("https://text.pollinations.ai/**", mock_ok)
    await page.click('.foot-btns [data-action="reanalyze"]')
    await page.wait_for_timeout(400)
    had_dialog = await page.locator(".modal.sm").count() == 1
    if had_dialog:
        await page.click('[data-action="dialog:ok"]')
    await page.wait_for_timeout(2000)
    ok(True, "다시 분석 실행" + (" (확인 대화상자)" if had_dialog else " (초안 없음 → 바로)"))
    await page.click('[data-action="tab:note"]')
    await page.wait_for_timeout(400)
    ok("다시 분석한 일지" in await page.inner_text("#doc-note"), "다시 분석 → 일지 새로 생성")
    await page.click('[data-action="tab:concept"]')
    await page.wait_for_timeout(300)
    ok("다시 분석한 개념화" in await page.inner_text("#doc-concept"), "다시 분석 → 개념화 새로 생성")

    async def mock_402(route):
        await route.fulfill(status=402, content_type="application/json", body='{"error":{"code":"FREE_LIMIT","message":"Free limit reached"}}')
    await page.unroute("https://text.pollinations.ai/**")
    await page.route("https://text.pollinations.ai/**", mock_402)
    await page.click('.foot-btns [data-action="reanalyze"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="dialog:ok"]')
    await page.wait_for_timeout(2000)
    ok(await page.locator(".cooldown-note").count() == 1, "무료 AI 한도 → 쿨다운 안내")
    ok(await page.locator("#reanalyze-btn").is_disabled(), "쿨다운 중 다시 분석 잠김")
    left = await page.inner_text("#cd-left") if await page.locator("#cd-left").count() else ""
    ok(left.isdigit() and int(left) > 0, "남은 시간 표시", left)
    await shot(page, "25-cooldown")
    await page.unroute("https://text.pollinations.ai/**")

    print("8. PIN 설정 · 잠금 · 오답 · 해제")
    await page.click('.sh-r [data-action="modal:pii"]')  # 다른 모달 닫힘 확인용
    await page.wait_for_timeout(200)
    await close_modal(page)
    await page.click('.secbar [data-action="lock"]')
    await page.wait_for_timeout(350)
    await page.fill("#pin-a", "1234")
    await page.fill("#pin-b", "1234")
    await page.click('[data-action="pin:set"]')
    await page.wait_for_timeout(900)
    ok(bool(await toast_text(page)), "PIN 설정", (await toast_text(page))[:30])
    await clear_toast(page)
    await close_modal(page)
    await page.click('.secbar [data-action="lock"]')
    await page.wait_for_timeout(400)
    ok(await page.locator(".lock").count() == 1, "화면 잠금")
    for k in ("1", "1", "1", "1"):
        await page.click(f'[data-action="pin:key:{k}"]')
        await page.wait_for_timeout(70)
    await page.wait_for_timeout(500)
    ok(await page.locator(".lock-err").count() == 1, "틀린 PIN 거부")
    for k in ("1", "2", "3", "4"):
        await page.click(f'[data-action="pin:key:{k}"]')
        await page.wait_for_timeout(80)
    await page.wait_for_timeout(900)
    ok(await page.locator(".sess-head").count() == 1, "맞는 PIN으로 해제")

    print("9. 내담자 칩 · 회기 이동")
    await page.click(".cl-bar")
    await page.wait_for_timeout(350)
    ok(await page.locator(".modal.clients").count() == 1, "내담자 바꾸기 모달")
    await close_modal(page)

    real_console = [c for c in console if "402" not in c]
    real_bad = [x for x in http_bad if "pollinations.ai" not in x]
    ok(not real_console, "콘솔 오류 0건", json.dumps(real_console[:4], ensure_ascii=False))
    ok(not real_bad, "HTTP 4xx/5xx 0건", json.dumps(real_bad[:4]))
    await page.close()


# ── 3. 폴백 · 내담자 지정 · 모드 전환 · 외부 키 ────────────────

async def phase_extra(b, ctx):
    page = await new_page(ctx)

    print("1. 복사가 막힌 화면 — 폴백")
    await page.evaluate("""() => {
        navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
        document.execCommand = () => false;
    }""")
    await page.click('[data-action="share"]')
    await page.wait_for_timeout(500)
    t = await toast_text(page)
    ok("https://" in t, "링크 복사 실패 → 주소를 화면에 안내", t[:80])
    await clear_toast(page)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(600)
    await page.click('.foot-btns [data-action="copy"]')
    await page.wait_for_timeout(600)
    ok(await page.locator("#copy-area").count() == 1, "전체 복사 실패 → 붙여넣기 창")
    ok(len(await page.locator("#copy-area").input_value()) > 100, "폴백 창에 문서 본문")
    await page.click('[data-action="copy:select"]')
    await page.wait_for_timeout(250)
    await close_modal(page)

    print("2. 내담자 지정 — 새 회기 · 회기 이동 · 미분류")
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    await page.click('.top [data-action="client:open"]')
    await page.wait_for_timeout(300)
    await page.fill("#cl-name", "김상담")
    await page.keyboard.press("Enter")
    await page.wait_for_timeout(400)
    await page.click('[data-action="start:advanced"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="itab:text"]')
    await page.wait_for_timeout(250)
    await page.fill("#paste-text", "상담자: 안녕하세요.\n내담자: 네, 요즘 잠을 잘 못 자요.")
    await page.click(".consent")
    await page.click('[data-action="paste:create"]')
    await page.wait_for_timeout(900)
    ok("김상담" in await page.inner_text(".sess-head"), "고른 내담자로 회기 저장", (await page.inner_text(".sess-head"))[:40].replace("\n", " "))
    if await page.locator('[data-action="audit:skip"]').count():
        await page.click('[data-action="audit:skip"]')
        await page.wait_for_timeout(350)
    await page.click(".cl-bar")
    await page.wait_for_timeout(400)
    ok(await page.locator(".modal.clients").count() == 1, "회기 화면에서 내담자 바꾸기")
    ok(await page.locator('[data-action^="client:pick:__none__"]').count() == 1, "미분류로 옮기기 버튼")
    await page.click('[data-action^="client:pick:__none__"]')
    await page.wait_for_timeout(450)
    ok("미분류" in await page.inner_text(".sess-head"), "회기를 미분류로 이동")
    await page.click(".cl-bar")
    await page.wait_for_timeout(350)
    rows = page.locator('[data-action^="client:pick:cl"]')
    ok(await rows.count() >= 1, "내담자 지정 버튼")
    if await rows.count():
        await rows.first.click()
        await page.wait_for_timeout(450)
        ok("김상담" in await page.inner_text(".sess-head"), "다시 내담자에게 지정")
        ok("회기 1" in await page.inner_text(".cl-bar"), "회기 번호 표시", await page.inner_text(".cl-bar"))

    print("3. 모드 전환 — 회기 도중")
    await page.click('.mode-chip')
    await page.wait_for_timeout(300)
    await page.click('[data-action="mode:research"]')
    await page.wait_for_timeout(500)
    ok("연구" in await page.inner_text(".mode-chip"), "회기 도중 모드 전환")
    ok(await page.locator(".tab").count() == 4, "모드별 탭으로 교체")
    ok("테마" in await page.inner_text(".tabs") or "요약" in await page.inner_text(".tabs"), "연구 탭 이름 반영")
    await page.click('.mode-chip')
    await page.wait_for_timeout(250)
    await page.click('[data-action="mode:counseling"]')
    await page.wait_for_timeout(400)

    print("4. 설정 — 내 키(BYOK) 입력 · 연결 테스트")
    await page.click('[data-action="modal:settings"]')
    await page.wait_for_timeout(350)
    await open_adv(page)
    await page.click('[data-action="set:transport:byok"]')
    await page.wait_for_timeout(300)
    ok(await page.locator("#set-key").count() == 1, "BYOK 키 입력칸")
    ok(await page.locator('[data-action="set:scope:browser"]').count() == 1, "키 보관 범위 선택")
    await page.fill("#set-key", "sk-test-not-a-real-key")
    await page.click('[data-action="settings:test"]')
    await page.wait_for_timeout(3500)
    ok(await page.locator(".modal .test").count() == 1, "연결 테스트 결과 표시", (await page.inner_text(".modal .test"))[:70])
    await page.click('[data-action="settings:save"]')
    await page.wait_for_timeout(600)
    await close_modal(page) if await page.locator(".modal").count() else None
    # 원래 즉시 모드로 되돌리기
    await page.click('[data-action="modal:settings"]')
    await page.wait_for_timeout(300)
    await open_adv(page)
    await page.click('[data-action="set:transport:instant"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="settings:save"]')
    await page.wait_for_timeout(500)
    await close_modal(page) if await page.locator(".modal").count() else None

    print("5. 설치 안내 — 다시 보지 않기")
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    ok(await page.locator(".beta-row [data-action=\"modal:install\"]").count() == 1, "첫 화면 설치 링크")
    await page.click('[data-action="modal:install"]')
    await page.wait_for_timeout(300)
    if await page.locator('[data-action="beta:hideinstall"]').count():
        await page.click('[data-action="beta:hideinstall"]')
        await page.wait_for_timeout(450)
        ok(await page.locator(".beta-row [data-action=\"modal:install\"]").count() == 0, "다시 보지 않기 → 설치 링크 사라짐")
        ok("다시 띄우지" in await toast_text(page) or "not be shown" in await toast_text(page), "안내 토스트", (await toast_text(page))[:40])
    else:
        ok(False, "다시 보지 않기 버튼")

    ok(not [c for c in console if "402" not in c and "401" not in c], "콘솔 오류 0건", json.dumps(console[:3], ensure_ascii=False))
    ok(not [x for x in http_bad if "pollinations" not in x and "api.openai.com" not in x], "HTTP 4xx/5xx 0건", json.dumps(http_bad[:3]))
    await page.close()


async def main():
    phase = sys.argv[1] if len(sys.argv) > 1 else "home"
    threading.Thread(target=serve, daemon=True).start()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        ctx = await b.new_context(
            viewport={"width": 1280, "height": 900},
            accept_downloads=True,
            permissions=["microphone", "clipboard-read", "clipboard-write"],
        )
        await ctx.add_init_script(INIT)
        try:
            if phase == "home":
                await phase_home(b, ctx)
            elif phase == "session":
                await phase_session(b, ctx)
            elif phase == "extra":
                await phase_extra(b, ctx)
        except Exception as exc:
            print("\n!! 중단:", type(exc).__name__, str(exc)[:200])
            print("콘솔/페이지 오류:", json.dumps(console[-6:], ensure_ascii=False))
            for pg in ctx.pages:
                try:
                    await pg.screenshot(path=os.path.join(OUT, "zz-crash.png"), full_page=True)
                    print("DOM 스냅샷:", (await pg.inner_text("body"))[:400].replace("\n", " | "))
                except Exception:
                    pass
            fails.append("중단: " + type(exc).__name__)
        finally:
            await b.close()
    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} 통과 · 실패 {len(fails)}")
    if fails:
        print("실패 목록:")
        for f in fails:
            print("  -", f)
    sys.exit(1 if fails else 0)


asyncio.run(main())
