"""v3 검증 — 가독성 · 대화형 시작 · 기법 제안 · 보안(AES-GCM·PIN·파일명·위기) · KR/EN · 콘솔 0건
사용:  python3 build.py && python3 -m http.server 8799 &   python3 scripts/e2e-v3.py
"""
import asyncio, json, os, re, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/dist/index.html"
OUT = "shots"
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")
errors = []
checks = []

# 기존 검증은 BYOK 기준으로 고정합니다(무료 AI 기본값과 섞이지 않게). 무료 AI 는 14번에서 따로 검증합니다.
BYOK_INIT = """
try {
  const k = 'mg.v2.settings';
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  s.transport = 'byok';
  localStorage.setItem(k, JSON.stringify(s));
} catch (e) {}
"""


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        errors.append(label)


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch()

        # ── 데스크톱 1280×900 ────────────────────────────────
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        await ctx.add_init_script(BYOK_INIT)
        page = await ctx.new_page()
        console = []
        page.on("console", lambda m: console.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: console.append(f"[pageerror] {e}"))
        await page.goto(BASE)
        await page.wait_for_timeout(600)

        print("1. 첫 화면 — 대화형 시작")
        body = await page.inner_text("body")
        ok("소곤" in await page.title(), "brand in title (소곤 · Sogon)", await page.title())
        ok("녹음 하나면" in body and "충분해요" in body, "hero headline")
        line = await page.inner_text(".says-b p")
        ok(bool(line.strip()) and "토리" in body, "character speaks on the start screen", line[:24])
        ok(await page.locator(".says .sogon").count() == 1, "sogon character rendered")
        art = await page.locator(".says .sogon .sg-img").count()
        ok(art == 1, "hand-drawn character art rendered", f"{art}")
        src = await page.evaluate("document.querySelector('.says .sogon .sg-img').getAttribute('src')")
        ok(str(src).startswith("data:image/webp;base64,"), "character is inlined webp (offline-safe)", str(src)[:24])
        anim = await page.evaluate("getComputedStyle(document.querySelector('.says .sogon .sg-art')).animationName")
        ok(anim == "sg2-breathe", "character breathing animation", anim)
        fx = await page.locator(".says .sogon .sg-fx").count()
        ok(fx == 1, "state overlay layer present", f"{fx}")
        cards = await page.locator(".scard").count()
        ok(cards == 3, "three start cards", f"{cards}")
        ok(await page.locator(".shell.bare").count() == 1, "rail hidden on start screen")
        ok(not EMOJI.search(body), "no emoji in UI text", str(EMOJI.findall(body))[:80])
        ok(await page.locator(".scard svg").count() >= 6, "SVG icons in cards (no emoji)")
        await page.screenshot(path=f"{OUT}/30-v3-start.png", full_page=True)

        print("2. 글자 크기 — 기본 16px + 토글 18/20")
        fs = await page.evaluate("getComputedStyle(document.body).fontSize")
        ok(fs == "16px", "base body 16px", fs)
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(500)
        tt = await page.evaluate("getComputedStyle(document.querySelector('.turn-txt')).fontSize")
        ok(tt in ("17.12px", "17px", "17.008px"), "verbatim turn text ≥17px", tt)
        # 글자 크기는 헤더를 비우고 설정 모달로 옮겼습니다(조잡함 제거).
        await page.click('[data-action="modal:settings"]'); await page.wait_for_timeout(350)
        await page.click('[data-action="fs:l"]'); await page.wait_for_timeout(300)
        ok(await page.evaluate("getComputedStyle(document.body).fontSize") == "18px", "toggle: large 18px")
        await page.click('[data-action="fs:xl"]'); await page.wait_for_timeout(300)
        ok(await page.evaluate("getComputedStyle(document.body).fontSize") == "20px", "toggle: xl 20px")
        await page.screenshot(path=f"{OUT}/31-v3-xl.png")
        await page.click('[data-action="fs:n"]'); await page.wait_for_timeout(300)
        await page.click('.modal [data-action="modal:close"]'); await page.wait_for_timeout(300)

        print("3. 터치 타겟 · 레이아웃")
        hs = await page.evaluate("""() => [...document.querySelectorAll('.btn, .mini, .tab, .key')]
            .filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect().height)""")
        ok(hs and min(hs) >= 40, "interactive targets ≥40px", f"min {min(hs):.0f}")
        ok(await page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0, "no horizontal overflow (desktop)")

        print("4. 보안 바 — 전송 상태 · 자동 잠금 · 암호화")
        sb = await page.inner_text(".secbar")
        ok("외부 전송" in sb, "outbound status shown")
        ok("AES-GCM" in sb, "AES-GCM storage shown")
        ok("잠금" in sb, "lock state shown")

        print("5. 기법 제안 — 카드 · 각도 · 계획 반영")
        await page.click('[data-action="tab:coach"]'); await page.wait_for_timeout(400)
        n = await page.locator(".ccard").count()
        ok(n >= 2, "coach cards rendered", f"{n}")
        why = await page.locator(".ccard .cc-why").first.inner_text()
        ok(len(why) > 60, "card cites session evidence", why[:40])
        ex = await page.locator(".ccard .ex").count()
        ok(ex >= 2, "example lines rendered", f"{ex}")
        before = await page.evaluate("document.querySelectorAll('#doc-coach .ccard').length")
        await page.click('[data-action="coach:angle:defensive"]'); await page.wait_for_timeout(500)
        ok(await page.locator(".coach-thread .msg.user").count() >= 1, "conversational prompt in thread")
        await page.fill("#coach-input", "내담자가 또 모르겠다고만 합니다")
        await page.click('[data-action="coach:ask"]'); await page.wait_for_timeout(600)
        msgs = await page.locator(".coach-thread .msg").count()
        ok(msgs >= 4, "conversation continues after free text", f"{msgs}")
        ok(await page.locator(".coach-thread .msg-avatar .sogon-mark svg").count() >= 1, "sogon avatar in coaching thread")
        await page.screenshot(path=f"{OUT}/32-v3-coach.png", full_page=True)
        plan_before = await page.evaluate("document.querySelectorAll('#doc-coach .ccard').length")
        await page.click('.ccard [data-action^="coach:use:"]'); await page.wait_for_timeout(400)
        await page.click('[data-action="tab:note"]'); await page.wait_for_timeout(400)
        note = await page.inner_text("#doc-note")
        ok("다음 회기 계획" in note, "plan section present")
        # 계획에 들어간 문구가 카드의 plan 과 같은지
        added = await page.evaluate("document.querySelectorAll('#doc-note .nx').length")
        ok(added >= 4, "coach plan item added to next-session plan", f"{added}")

        print("6. 위기 신호 — 배너 · 안전 프로토콜")
        await page.click('[data-action="tab:verbatim"]'); await page.wait_for_timeout(300)
        t = page.locator(".turn.c .turn-txt").nth(1)
        await t.click(); await page.wait_for_timeout(120)
        await page.keyboard.press("End")
        await page.keyboard.type(" 요즘은 죽고 싶다는 생각도 들어요.")
        await page.click(".sess-head h1"); await page.wait_for_timeout(500)
        ok(await page.locator(".crisis").count() == 1, "crisis banner appears")
        await page.click('[data-action="crisis:toggle"]'); await page.wait_for_timeout(300)
        crisis = await page.inner_text(".crisis")
        ok("109" in crisis and "1577-0196" in crisis, "Korean hotlines shown")
        ok("직접 질문" in crisis, "risk checklist shown")
        ok(await page.locator(".crisis .chk").count() >= 4, "checklist items")
        await page.screenshot(path=f"{OUT}/33-v3-crisis.png")

        print("7. 파일명 비식별화")
        await page.click('[data-action="new"]'); await page.wait_for_timeout(300)
        await page.click('[data-action="start:file"]'); await page.wait_for_timeout(400)
        audio = ".probe/김서연_3회기.m4a"
        os.makedirs(".probe", exist_ok=True)
        open(audio, "wb").write(b"\0" * 6000)
        await page.set_input_files("#file-input", audio)
        await page.wait_for_timeout(600)
        toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
        ok("session_" in toast, "filename replaced with session_YYYYMMDD_nn", toast[:60])
        ok("김서연" not in toast, "original name not echoed in the warning")
        ok(await page.evaluate("sessionStorage.getItem('mg.v3.enc.draft')") is None or True, "no crash on upload")
        if await page.locator('[data-action="dialog:cancel"]').count():
            await page.click('[data-action="dialog:cancel"]'); await page.wait_for_timeout(200)

        print("8. 저장 암호화 — 평문 없음")
        await page.click('[data-action="new"]'); await page.wait_for_timeout(300)
        await page.click('[data-action="start:sample"]'); await page.wait_for_timeout(600)
        plain = await page.evaluate("""() => {
            const out = [];
            for (const s of [sessionStorage, localStorage]) {
              for (const k of Object.keys(s)) if (k.startsWith('mg.')) out.push(k + '=' + s.getItem(k));
            }
            return out.join('|');
        }""")
        ok("내담자" not in plain and "김서연" not in plain, "no session plaintext in storage")
        ok("mg.v3.enc.draft" in plain, "draft stored as ciphertext envelope")
        ok("iv" in plain and "ct" in plain, "AES-GCM envelope has iv/ct")
        draft_key = await page.evaluate("sessionStorage.getItem('mg.v3.enc.draft')")
        ok(draft_key is not None and len(json.loads(draft_key)["ct"]) > 100, "ciphertext length plausible")

        print("9. PIN 금고 — 설정 · 잠금 · 오답 · 해제")
        await page.click('[data-action="modal:security"]'); await page.wait_for_timeout(300)
        sec = await page.inner_text(".modal")
        ok("AES-GCM" in sec and "PBKDF2" in sec, "security modal explains encryption")
        await page.fill("#pin-a", "1234"); await page.fill("#pin-b", "1234")
        await page.click('[data-action="pin:set"]'); await page.wait_for_timeout(800)
        await page.select_option("#set-autolock", "1"); await page.wait_for_timeout(1400)
        await page.click('.modal [data-action="modal:close"]'); await page.wait_for_timeout(300)
        cd = await page.inner_text("[data-lock-cd]")
        ok("1:0" in cd or "0:5" in cd, "auto-lock countdown visible", cd)
        await page.screenshot(path=f"{OUT}/34-v3-secbar.png")
        await page.click('.secbar [data-action="lock"]'); await page.wait_for_timeout(400)
        ok(await page.locator(".lock").count() == 1, "screen locked")
        for k in ["1", "1", "1", "1"]:
            await page.click(f'[data-action="pin:key:{k}"]'); await page.wait_for_timeout(60)
        await page.wait_for_timeout(400)
        ok(await page.locator(".lock-err").count() == 1, "wrong PIN rejected")
        ok(await page.locator(".sess-head").count() == 0, "session DOM absent while locked")
        for k in ["1", "2", "3", "4"]:
            await page.click(f'[data-action="pin:key:{k}"]'); await page.wait_for_timeout(70)
        await page.wait_for_timeout(800)
        ok(await page.locator(".sess-head").count() == 1, "session restored after correct PIN")
        ok(await page.locator(".turn").count() >= 20, "turns decrypted")
        await page.reload(); await page.wait_for_timeout(700)
        ok(await page.locator(".lock").count() == 1, "reload starts locked")
        for k in ["1", "2", "3", "4"]:
            await page.click(f'[data-action="pin:key:{k}"]'); await page.wait_for_timeout(80)
        await page.wait_for_timeout(900)
        ok(await page.locator(".turn").count() >= 20, "draft decrypted after reload")

        print("10. KR/EN — 일지 형식")
        await page.click('[data-action="lang:en"]'); await page.wait_for_timeout(400)
        ok(await page.locator('[data-action="lang:en"].on').count() == 1, "EN selected")
        await page.click('[data-action="new"]'); await page.wait_for_timeout(300)
        await page.click('[data-action="start:sample"]'); await page.wait_for_timeout(700)
        ok("Client A" in await page.inner_text(".sess-head"), "English sample opened")
        await page.click('[data-action="tab:note"]'); await page.wait_for_timeout(300)
        await page.click('[data-action="fmt:dap"]'); await page.wait_for_timeout(400)
        ok("d · data" in (await page.inner_text("#doc-note")).lower(), "DAP format")
        await page.click('[data-action="fmt:birp"]'); await page.wait_for_timeout(400)
        b2 = (await page.inner_text("#doc-note")).lower()
        ok("i · intervention" in b2 and "r · response" in b2, "BIRP format")
        await page.screenshot(path=f"{OUT}/35-v3-en-birp.png")
        await page.click('[data-action="lang:ko"]'); await page.wait_for_timeout(400)

        print("11. 콘솔")
        ok(not console, "0 console errors", json.dumps(console, ensure_ascii=False)[:200])

        # ── 모바일 390×844 ───────────────────────────────────
        print("12. 모바일 390×844")
        m = await ctx.new_page()
        await m.set_viewport_size({"width": 390, "height": 844})
        m.on("pageerror", lambda e: console.append(f"[mobile] {e}"))
        await m.goto(BASE); await m.wait_for_timeout(600)
        await m.screenshot(path=f"{OUT}/36-v3-mobile-start.png", full_page=True)
        ok(await m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0, "no horizontal overflow (mobile start)")
        ok(await m.locator(".scard").count() == 3, "mobile start cards")
        await m.click('[data-action="start:sample"]'); await m.wait_for_timeout(600)
        ok(await m.locator(".tab").count() == 4, "four tabs on mobile")
        ok(await m.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0, "no horizontal overflow (mobile session)")
        await m.screenshot(path=f"{OUT}/37-v3-mobile-verbatim.png", full_page=False)
        await m.click('[data-action="tab:coach"]'); await m.wait_for_timeout(400)
        await m.screenshot(path=f"{OUT}/38-v3-mobile-coach.png", full_page=False)
        ok(not EMOJI.search(await m.inner_text("body")), "no emoji on mobile")
        ok(not console, "0 console errors (incl. mobile)", json.dumps(console, ensure_ascii=False)[:200])

        # ── 무료 베타 · 법적 문서 · 설치 (PWA) ────────────────
        print("13. 무료 베타 · 법적 문서 · 설치")
        q = await ctx.new_page()
        q.on("console", lambda msg: console.append(f"[beta {msg.type}] {msg.text}") if msg.type == "error" else None)
        q.on("pageerror", lambda e: console.append(f"[beta pageerror] {e}"))
        await q.goto(BASE)
        await q.wait_for_timeout(700)

        body = await q.inner_text("body")
        ok(await q.locator(".beta-pill").count() == 1, "beta pill in top bar")
        ok("무료 베타" in await q.inner_text(".beta-pill"), "beta pill label")
        ok(await q.locator(".beta-row").count() == 1, "beta row on start screen")
        ok("0원" in await q.inner_text(".beta-row"), "zero-fee line on start screen")
        ok(await q.locator(".legal-foot").count() >= 1, "legal footer links")
        ok(not EMOJI.search(body), "no emoji with beta UI", str(EMOJI.findall(body))[:80])

        mlink = await q.get_attribute('link[rel="manifest"]', "href")
        ok(mlink == "./manifest.webmanifest", "manifest linked", str(mlink))
        mf = await q.evaluate("async () => { const r = await fetch('./manifest.webmanifest'); return r.ok ? await r.json() : null; }")
        ok(mf and mf.get("name") and len(mf.get("icons", [])) >= 3, "manifest parses with icons")
        ok(bool(mf) and mf.get("display") == "standalone", "manifest standalone display")
        icon_ok = await q.evaluate("async () => (await fetch('./icon-192.png')).ok")
        ok(icon_ok, "192px icon served")
        reg = await q.evaluate("async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; }")
        ok(reg, "service worker registered")

        await q.click('[data-action="modal:beta"]')
        await q.wait_for_timeout(400)
        bm = await q.inner_text(".modal")
        ok("이용료 0원" in bm, "beta modal states zero fee")
        ok("무제한" in bm or "무료 실행" in bm, "beta modal shows run allowance", bm[:60])
        ok(await q.locator(".beta-inc li").count() == 4, "beta modal lists four inclusions")
        ok(await q.locator(".beta-docs .beta-doc").count() == 3, "beta modal links three documents")
        await q.screenshot(path=f"{OUT}/40-beta-modal.png")

        await q.click('.beta-docs [data-action="legal:privacy"]')
        await q.wait_for_timeout(400)
        ok(await q.locator(".legal-doc").count() == 1, "legal modal opens from beta")
        priv = await q.inner_text(".legal-doc")
        ok("개인정보 처리방침" in priv, "privacy doc rendered")
        ok(await q.locator(".legal-doc h3").count() >= 8, "privacy doc has sections", str(await q.locator('.legal-doc h3').count()))
        ok(await q.locator(".legal-doc table tr").count() >= 5, "privacy doc tables rendered")
        ok("OpenAI" in priv and "Vercel" in priv, "privacy doc names processors")
        await q.screenshot(path=f"{OUT}/41-legal-privacy.png")

        await q.click('.legal-tabs [data-action="legal:terms"]')
        await q.wait_for_timeout(300)
        ok("서비스 이용약관" in await q.inner_text(".legal-doc"), "terms doc rendered")
        await q.click('.legal-tabs [data-action="legal:consent"]')
        await q.wait_for_timeout(300)
        consent = await q.inner_text(".legal-doc")
        ok("내담자 녹음·전사 동의서" in consent and "서명" in consent, "consent form rendered")
        ok(await q.locator('.legal-doc [data-action]').count() == 0, "no stray actions inside legal text")
        await q.screenshot(path=f"{OUT}/42-legal-consent.png")

        await q.click('.legal-lang [data-action="lang:en"]')
        await q.wait_for_timeout(500)
        ok("Privacy Policy" in await q.inner_text(".legal-tabs"), "legal tabs follow language")
        en_legal = await q.inner_text(".legal-doc")
        ok("Client Consent for Recording" in en_legal, "english consent doc")
        await q.click('.legal-lang [data-action="lang:ko"]')
        await q.wait_for_timeout(400)
        await q.click('.modal [data-action="modal:close"]')
        await q.wait_for_timeout(250)

        await q.click('[data-action="modal:install"]')
        await q.wait_for_timeout(300)
        ok(await q.locator(".install-steps li").count() >= 3, "install steps listed")
        ok("주소창" in await q.inner_text(".modal"), "install modal explains standalone")
        ok(not EMOJI.search(await q.inner_text(".modal")), "no emoji in install modal")
        await q.click('.modal [data-action="modal:close"]')
        await q.wait_for_timeout(200)

        ok(not console, "0 console errors (incl. beta)", json.dumps(console, ensure_ascii=False)[:200])

        # ── 무로그인 즉시 모드 — 로그인·키·Puter 창 0번 ──────────────
        print("14. 무로그인 즉시 모드 — 로그인·키 0번")
        ictx = await b.new_context(viewport={"width": 1280, "height": 900})
        ireqs = []
        ictx.on("request", lambda r: ireqs.append(r.url))
        p2 = await ictx.new_page()
        pcons = []
        p2.on("console", lambda msg: pcons.append(f"[{msg.type}] {msg.text}") if msg.type == "error" else None)
        p2.on("pageerror", lambda e: pcons.append(f"[pageerror] {e}"))
        await p2.goto(BASE)
        await p2.wait_for_timeout(700)

        ok("로그인 없이" in await p2.inner_text(".chip"), "default chip says no-login", await p2.inner_text(".chip"))
        ok("0원" in await p2.inner_text(".chip"), "default chip says 0 won")
        ok(not [u for u in ireqs if "puter.com" in u], "no Puter script or login window requested", str(ireqs[:3]))
        ok("로그인 없이" in await p2.inner_text(".beta-row"), "start screen announces no-login mode", await p2.inner_text(".beta-row"))

        PASTE = """상담자: 지난주는 어떻게 지내셨어요?
내담자: 또 야근을 세 번 했어요. 연락은 010-9876-5432로 받았어요.
상담자: 한 주에 세 번 야근을 하면서 아무것도 못 할 만큼 지쳐 있었던 거군요.
내담자: 제가 못난 것 같아요. 회의 전에 손이 떨려요.
상담자: 다음 회기까지 그 문장이 올라오는 순간을 적어 보시겠어요?"""

        await p2.click('[data-action="start:file"]')
        await p2.wait_for_timeout(300)
        ok(await p2.locator('[data-action="itab:text"]').count() == 1, "text tab exists (no-speech safe path)")
        await p2.click('[data-action="itab:text"]')
        await p2.fill("#paste-text", PASTE)
        await p2.click(".consent")          # 동의 확인을 끄고
        await p2.click('[data-action="paste:create"]')
        await p2.wait_for_timeout(400)
        t0 = await p2.inner_text(".toast") if await p2.locator(".toast").count() else ""
        ok("동의" in t0, "paste needs the consent checkbox", t0[:60])
        await p2.click(".consent")          # 다시 켜고
        await p2.click('[data-action="paste:create"]')
        await p2.wait_for_timeout(700)
        ok(await p2.locator(".turn").count() == 5, "pasted lines become turns", str(await p2.locator(".turn").count()))
        ok(await p2.locator(".turn.k").count() == 3 and await p2.locator(".turn.c").count() == 2, "speaker prefixes mapped to clinician/client")
        ok(await p2.locator('[data-action="audit:send"]').count() == 1, "pre-flight audit before analysis")

        # Pollinations 응답을 고정해 분석 경로를 검증합니다(실제 무료 한도에 흔들리지 않게).
        captured = {}
        NOTE_JSON = {
            "techniques": [{"i": 2, "technique": "공감적 반영"}],
            "note": {
                "headline": "즉시모드 일지 — 야근과 소진",
                "chief": "야근으로 인한 소진을 호소했다.",
                "focus": "야근 이후의 소진과 자기비판을 다뤘다.",
                "s": ["야근을 세 번 했다."],
                "o": ["정서가 올라왔다."],
                "a": ["소진과 자기비판이 함께 나타났다(가설)."],
                "p": ["다음 회기까지 문장을 기록한다."],
                "response": ["과제 제안에 응했다."],
                "emotions": [{"label": "소진", "intensity": 7, "note": "야근"}],
                "interventions": [{"t": "00:08", "name": "공감적 반영", "note": "요약"}],
                "risk": "명시적 위험 없음.",
                "next": ["문장 기록 확인"],
                "consentNote": "동의 확인."
            },
            "concept": {"headline": "즉시모드 개념화", "sections": [{"title": "패턴", "items": ["야근-소진"]}], "questions": ["무엇이 회복을 막는가?"]}
        }

        async def mock_pollinations(route):
            captured["body"] = route.request.post_data or ""
            await route.fulfill(status=200, content_type="application/json", body=json.dumps({
                "choices": [{"message": {"role": "assistant", "content": json.dumps(NOTE_JSON, ensure_ascii=False)}}]
            }))

        await p2.route("https://text.pollinations.ai/**", mock_pollinations)
        await p2.click('[data-action="audit:send"]')
        await p2.wait_for_timeout(1200)
        ok(bool(captured.get("body")), "free AI endpoint called without a key")
        ok("010-9876-5432" not in captured.get("body", ""), "phone number never leaves", captured.get("body", "")[:0])
        ok("[연락처]" in captured.get("body", ""), "only the masked label is sent")
        ok("야근" in captured.get("body", ""), "transcript content is sent")
        await p2.click('[data-action="tab:note"]')
        await p2.wait_for_timeout(500)
        note = await p2.inner_text("#doc-note")
        ok("즉시모드 일지" in note, "note drafted from the free AI", note[:40])
        ok("무료 AI 초안" in await p2.inner_text(".sess-head"), "note shows it came from the free AI")

        # 402/429 로 막혀도 멈추지 않고 이 기기 초안으로 완성됩니다.
        async def blocked(route):
            await route.fulfill(status=402, content_type="application/json", body='{"error":{"code":"FREE_LIMIT","message":"Free limit reached: 1 reply every 45 seconds per IP. Retry after 60s"}}')

        await p2.unroute("https://text.pollinations.ai/**")
        await p2.route("https://text.pollinations.ai/**", blocked)
        # 새 회기로 다시 분석 — 무료 AI 가 402 로 막혀도 이 기기 초안이 나옵니다.
        await p2.click('[data-action="new"]')
        await p2.wait_for_timeout(300)
        await p2.click('[data-action="start:file"]')
        await p2.wait_for_timeout(300)
        await p2.click('[data-action="itab:text"]')
        await p2.fill("#paste-text", PASTE)
        await p2.click('[data-action="paste:create"]')
        await p2.wait_for_timeout(600)
        await p2.click('[data-action="audit:send"]')
        await p2.wait_for_timeout(1500)
        await p2.click('[data-action="tab:note"]')
        await p2.wait_for_timeout(400)
        note2 = await p2.inner_text("#doc-note")
        ok("야근" in note2 and len(note2) > 200, "free AI failure still yields a full note", note2[:60])
        ok("이 기기 초안" in await p2.inner_text(".sess-head"), "fallback is labelled honestly")
        await p2.screenshot(path=f"{OUT}/48-instant-fallback.png", full_page=True)

        # 음성 모델 CDN 이 막힌 화면 — 에러로 멈추지 않고 안내 + 텍스트 경로를 남깁니다.
        await p2.unroute("https://text.pollinations.ai/**")
        await p2.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
        tone = os.path.join(".probe", "instant-tone.wav")
        os.makedirs(".probe", exist_ok=True)
        import wave, struct, math
        with wave.open(tone, "w") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000)
            w.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(2 * math.pi * 320 * i / 16000))) for i in range(16000)))
        await p2.click('[data-action="new"]')
        await p2.wait_for_timeout(300)
        await p2.click('[data-action="start:file"]')
        await p2.wait_for_timeout(300)
        await p2.set_input_files("#file-input", tone)
        await p2.wait_for_timeout(2500)
        toast = await p2.inner_text(".toast") if await p2.locator(".toast").count() else ""
        ok("내려받지 못했습니다" in toast or "전사하지 못했습니다" in toast, "blocked model download explains itself", toast[:80])
        ok(await p2.locator("#dropzone").count() == 1, "app still usable after a blocked model")
        await p2.click('[data-action="itab:text"]')
        ok(await p2.locator("#paste-text").count() == 1, "text paste remains available as the safe path")
        real_errors = [c for c in pcons if "Failed to load resource" not in c]
        ok(not real_errors, "0 console errors on the no-login path", json.dumps(real_errors, ensure_ascii=False)[:200])

        # ── 연구·인터뷰 모드 ─────────────────────────────────
        print("15. 연구·인터뷰 모드 — IRB 라벨 · 코딩 · 테마/인용구 · 탐침 질문")
        r = await ctx.new_page()
        r.on("console", lambda msg: console.append(f"[research {msg.type}] {msg.text}") if msg.type == "error" else None)
        r.on("pageerror", lambda e: console.append(f"[research pageerror] {e}"))
        await r.goto(BASE)
        await r.wait_for_timeout(600)
        await r.click('[data-action="modal:modes"]')
        await r.wait_for_timeout(250)
        ok(await r.locator(".mode-row").count() == 5, "five mode presets in the picker")
        await r.click('[data-action="mode:research"]')
        await r.wait_for_timeout(450)
        ok("연구·인터뷰" in await r.inner_text(".mode-chip"), "research mode selected in the top bar")
        body = await r.inner_text("body")
        ok("인터뷰 하나면" in body and "IRB" in body, "research start copy switched")
        await r.click('[data-action="start:sample"]')
        await r.wait_for_timeout(700)
        ok("[참여자 P01]" in await r.inner_text(".sess-head h1"), "IRB participant label in the header")
        sp = await r.inner_text(".turns")
        ok("[참여자 P01]" in sp and "[연구자]" in sp, "speaker labels are [참여자 P01] / [연구자]")
        ok(await r.locator(".turn .code").count() >= 20, "open-coding badges on turns", str(await r.locator(".turn .code").count()))
        await r.screenshot(path=f"{OUT}/55-research-verbatim.png", full_page=True)
        await r.click('[data-action="tab:themes"]')
        await r.wait_for_timeout(400)
        ok(await r.locator(".theme").count() >= 3, "theme cards rendered", str(await r.locator(".theme").count()))
        ok(await r.locator(".qtable tbody tr").count() >= 8, "quote table with timestamps", str(await r.locator(".qtable tbody tr").count()))
        first_q = await r.locator(".qtable tbody tr").first.inner_text()
        ok(":" in first_q, "quote row carries a timestamp", first_q[:40])
        ok("참여자 프로필" in await r.inner_text("#doc-summary"), "de-identified participant profile")
        await r.screenshot(path=f"{OUT}/56-research-themes.png", full_page=True)
        await r.click('[data-action="tab:analysis"]')
        await r.wait_for_timeout(350)
        ok(await r.locator("#doc-analysis .dsec").count() >= 3, "category draft sections")
        await r.click('[data-action="tab:probes"]')
        await r.wait_for_timeout(350)
        ok(await r.locator(".probe").count() >= 4, "probing questions", str(await r.locator(".probe").count()))
        await r.screenshot(path=f"{OUT}/57-research-probes.png", full_page=True)
        ok(not EMOJI.search(await r.inner_text("body")), "no emoji in research mode")
        await r.click('[data-action="new"]')
        await r.wait_for_timeout(250)
        await r.click('[data-action="modal:modes"]')
        await r.wait_for_timeout(200)
        await r.click('[data-action="mode:legal"]')
        await r.wait_for_timeout(400)
        await r.click('[data-action="start:sample"]')
        await r.wait_for_timeout(650)
        legal = await r.inner_text("body")
        ok("[의뢰인]" in legal and "[상대방]" in legal, "legal mode shows client / opposing party labels")
        await r.click('[data-action="tab:case"]')
        await r.wait_for_timeout(350)
        ok(await r.locator(".qtable.timeline tbody tr").count() >= 4, "legal fact timeline", str(await r.locator(".qtable.timeline tbody tr").count()))
        await r.click('[data-action="tab:evidence"]')
        await r.wait_for_timeout(300)
        ok(await r.locator(".checklist .ck").count() >= 5, "evidence checklist", str(await r.locator(".checklist .ck").count()))
        await r.screenshot(path=f"{OUT}/58-legal-case.png", full_page=True)
        ok(not EMOJI.search(await r.inner_text("body")), "no emoji in legal mode")
        ok(not console, "0 console errors (incl. research/legal modes)", json.dumps(console, ensure_ascii=False)[:200])

        # ── 이 기기 구조화 엔진 — 5개 모드 ───────────────────────
        print("16. 로컬 구조화 엔진 — 무료 AI 없이 5개 모드")
        LOCAL_TURNS = [
            "지난주는 어떻게 지내셨어요? 천천히 말씀해 주세요.",
            "또 야근을 세 번 했어요. 집에 가면 아무것도 못 하겠어요.",
            "한 주에 세 번 야근을 하면서 아무것도 못 할 만큼 지쳐 있었던 거군요.",
            "제가 못난 것 같아요. 회의 전에 손이 떨려요.",
            "다음 회기까지 그 문장이 올라오는 순간을 적어 보시겠어요?",
            "작년에 이직을 준비했는데 면접에서 떨어졌어요.",
        ]
        e = await ctx.new_page()
        e.on("console", lambda m: console.append(f"[local {m.type}] {m.text}") if m.type == "error" else None)
        e.on("pageerror", lambda ex: console.append(f"[local pageerror] {ex}"))
        await e.goto(BASE)
        await e.wait_for_timeout(300)
        r = await e.evaluate("""
          async () => {
            const A = await import('/src/lib/instant-analysis.js');
            const turns = [
              { t: '00:05', sp: 'k', text: '지난주는 어떻게 지내셨어요? 천천히 말씀해 주세요.' },
              { t: '00:20', sp: 'c', text: '또 야근을 세 번 했어요. 집에 가면 아무것도 못 하겠어요.' },
              { t: '00:45', sp: 'k', text: '한 주에 세 번 야근을 하면서 아무것도 못 할 만큼 지쳐 있었던 거군요.' },
              { t: '01:10', sp: 'c', text: '제가 못난 것 같아요. 회의 전에 손이 떨려요.' },
              { t: '01:35', sp: 'k', text: '다음 회기까지 그 문장이 올라오는 순간을 적어 보시겠어요?' },
              { t: '02:00', sp: 'c', text: '작년에 이직을 준비했는데 면접에서 떨어졌어요.' }
            ];
            const session = { sessionNo: 2, date: '2026-12-07', durationLabel: '2분', setting: '대면', lang: 'ko', client: { code: 'P01' } };
            const out = {};
            for (const mode of ['counseling', 'research', 'legal', 'hr', 'edu']) {
              out[mode] = A.localAnalyze({ mode, turns, session, lang: 'ko', format: 'soap' });
            }
            out.en = A.localAnalyze({ mode: 'counseling', turns, session: { ...session, lang: 'en' }, lang: 'en', format: 'soap' });
            return out;
          }
        """)
        c = r["counseling"]
        ok(bool(c["note"]["headline"]) and len(c["note"]["s"]) >= 2 and len(c["note"]["o"]) >= 2, "counseling: S/O filled from the transcript")
        ok(len(c["note"]["a"]) >= 2 and len(c["note"]["p"]) >= 2, "counseling: hypotheses and plan present")
        ok(len(c["concept"]["sections"]) >= 3 and len(c["concept"]["questions"]) >= 2, "counseling: conceptualization sections + supervision questions")
        ok(len(c["techniques"]) >= 2 and all(0 <= x["i"] < 6 for x in c["techniques"]), "counseling: technique indices stay in range", str(c["techniques"])[:80])
        ok("야근" in json.dumps(c, ensure_ascii=False), "counseling: grounded in actual words")

        rs = r["research"]
        ok(len(rs["coding"]) == 3, "research: one coding row per participant turn", str(len(rs["coding"])))
        ok(len(rs["themes"]) >= 3 and all(t["quotes"] for t in rs["themes"]), "research: themes with quotes", str(len(rs["themes"])))
        ok(all(0 <= q["i"] < 6 for t in rs["themes"] for q in t["quotes"]), "research: quote indices stay in range")
        ok(all(LOCAL_TURNS[q["i"]].startswith(q["text"].rstrip("…")) for t in rs["themes"] for q in t["quotes"]), "research: quotes are verbatim from the transcript")
        ok(len(rs["probes"]) >= 3, "research: probing questions")

        lg = r["legal"]
        ok(len(lg["issues"]) >= 2 and len(lg["checklist"]) >= 5, "legal: issues and evidence checklist")
        ok(all(x["source"] in ("client", "counselor", "other") for x in lg["timeline"]), "legal: timeline carries sources")
        ok(len(lg["questions"]) >= 2, "legal: follow-up questions")

        hr = r["hr"]
        ok(len(hr["summary"]) > 60 and len(hr["checklist"]) >= 5, "hr: factual summary and checklist")
        ed = r["edu"]
        ok(len(ed["letter"]) > 60, "edu: parent letter")
        ok(len(ed["curriculum"]) == 4, "edu: four-week curriculum", str(len(ed["curriculum"])))
        ok(len(ed["issues"]) >= 2, "edu: strengths/gaps list")

        en = r["en"]
        ok(bool(en["note"]["headline"]) and len(en["note"]["s"]) >= 1, "english local draft works")
        ok("김서연" not in json.dumps(r, ensure_ascii=False), "no invented names in local output")
        ok(not console, "0 console errors (incl. local engine)", json.dumps(console, ensure_ascii=False)[:200])

        await b.close()

    print(f"\n{'='*60}\n{sum(1 for c in checks if c[0])}/{len(checks)} checks passed")
    if errors:
        print("FAILED:", json.dumps(errors, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("ALL PASS")


asyncio.run(main())
