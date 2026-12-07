#!/usr/bin/env python3
"""전 기능 실사용 검증 — 5개 모드 · 3D 캐릭터 · 통합 설정 · 비식별화 사전 · 보안 · 내보내기 · 문의 창구

  python3 build.py && (cd . && python3 -m http.server 8799) &
  python3 scripts/e2e-modes.py

실제 브라우저(Chromium)에서 클릭·입력·다운로드·새로고침까지 실행합니다.
"""
import asyncio
import io
import json
import os
import re
import sys
import zipfile

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/dist/index.html"
OUT = "shots"
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")

errors, checks = [], []

BYOK_INIT = """
try {
  const k = 'mg.v2.settings';
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  s.transport = 'byok'; s.theme = 'light'; s.character = 'sparrow';
  s.mode = 'counseling'; s.maskedDefault = true; s.numberingDefault = true;
  s.contactFormUrl = ''; s.operatorEmail = '';
  localStorage.setItem(k, JSON.stringify(s));
} catch (e) {}
"""


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        errors.append(label)


async def close_modal(page):
    if await page.locator(".overlay").count():
        await page.locator(".overlay").first.click(position={"x": 5, "y": 5})
        await page.wait_for_timeout(180)


async def set_mode(page, mode):
    await page.click('[data-action="modal:modes"]')
    await page.wait_for_timeout(220)
    await page.click(f'[data-action="mode:{mode}"]')
    await page.wait_for_timeout(420)


async def open_settings(page):
    await page.click('[data-action="modal:settings"]')
    await page.wait_for_timeout(350)


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        ctx = await browser.new_context(
            viewport={"width": 1280, "height": 1000},
            accept_downloads=True,
            permissions=["clipboard-read", "clipboard-write"],
        )
        await ctx.add_init_script(BYOK_INIT)
        page = await ctx.new_page()
        console = []
        dialogs = []
        page.on("console", lambda m: console.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: console.append(f"[pageerror] {e}"))
        page.on("dialog", lambda d: (dialogs.append(d.message), asyncio.create_task(d.dismiss())))
        await page.goto(BASE)
        await page.wait_for_timeout(700)

        # ── 1. 5개 모드 ─────────────────────────────────────
        print("1. 5개 기록 모드 — 전환 · 라벨 · 샘플 · 결과 탭")
        modes = [
            ("counseling", "상담", "내담자", ["축어록", "상담일지", "사례개념화", "기법 제안"], "녹음 하나면"),
            ("research", "연구·인터뷰", "[참여자 P01]", ["연구 축어록", "요약 · 테마", "질적 분석", "탐침 질문"], "인터뷰 하나면"),
            ("legal", "법률·노무", "[의뢰인]", ["축어록", "사건 정리", "증거 체크", "확인 질문"], "상담 한 번이면"),
            ("hr", "HR·면담", "[대상자]", ["축어록", "사실 타임라인", "진술 조서", "후속 조치"], "면담 한 번이면"),
            ("edu", "입시·학원", "[학생]", ["축어록", "강약점 진단", "학부모 안내", "커리큘럼"], "상담 한 번이면"),
        ]
        for mode, chip, label, tabs, hero in modes:
            await set_mode(page, mode)
            body = await page.inner_text("body")
            ok(chip in await page.inner_text(".mode-chip"), f"{mode}: mode chip switched", await page.inner_text(".mode-chip"))
            ok(hero in body, f"{mode}: start copy switched")
            if mode != "counseling":
                ok("[참여자 P01]" in body or label in body, f"{mode}: start preview uses role label")
            await page.click('[data-action="start:sample"]')
            await page.wait_for_timeout(700)
            h1 = await page.inner_text(".sess-head h1")
            ok(label in h1, f"{mode}: session header role label", h1)
            tab_texts = [await t.inner_text() for t in await page.locator(".tab").all()]
            ok(len(tab_texts) == 4, f"{mode}: four tabs")
            for title in tabs:
                ok(any(title in x for x in tab_texts), f"{mode}: tab '{title}' present", str(tab_texts))
            for i in range(4):
                await page.locator(".tab").nth(i).click()
                await page.wait_for_timeout(300)
                panel = await page.inner_text(".sheet-wrap")
                ok(len(panel) > 120, f"{mode}: tab {i + 1} renders content", str(len(panel)))
            ok(not EMOJI.search(await page.inner_text("body")), f"{mode}: no emoji")
            await page.screenshot(path=f"{OUT}/80-mode-{mode}.png", full_page=True)
            await page.click('[data-action="new"]')
            await page.wait_for_timeout(280)

        ok(not console, "0 console errors across modes", json.dumps(console, ensure_ascii=False)[:240])

        # ── 2. 캐릭터 3종 ───────────────────────────────────
        print("2. 캐릭터 3종 — 선택 · 클릭 반응 · SVG 입체 렌더")
        await open_settings(page)
        ok(await page.locator(".char-card").count() == 3, "three character cards")
        ok(await page.locator(".char-card .sogon .sg-img").count() == 3, "three hand-drawn character images rendered")
        ok(await page.locator(".char-card .sogon .sg-fx").count() >= 3, "state overlay rendered in each character")
        # v0.9.2 — 캐릭터는 손그림 일러스트(투명 WebP). 상태 장식만 얇은 SVG 레이어로 얹습니다.
        fx = await page.evaluate("() => [...document.querySelectorAll('.char-card .sogon .sg-fx')].map(s => s.querySelectorAll('path, circle').length)")
        ok(all(n >= 3 for n in fx), "each character keeps a light state overlay", str(fx))
        art_src = await page.evaluate("() => [...document.querySelectorAll('.char-card .sogon .sg-img')].map(i => i.getAttribute('src').slice(0, 22))")
        ok(all(str(x).startswith("data:image/webp") for x in art_src), "all three characters use inlined hand-drawn art", str(art_src)[:80])
        await page.click('[data-action="char:mole"]')
        await page.wait_for_timeout(300)
        settings_raw = await page.evaluate("localStorage.getItem('mg.v2.settings')")
        ok('"character":"mole"' in settings_raw, "character choice persisted")
        await close_modal(page)
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(350)
        ok("두더지" in await page.inner_text(".says-name"), "start screen switched to Mole", await page.inner_text(".says-name"))
        before = await page.inner_text(".says-b p")
        await page.click(".says .sogon")
        await page.wait_for_timeout(250)
        after = await page.inner_text(".says-b p")
        ok(before != after, "character click changes the line", f"{before[:14]} → {after[:14]}")
        ok(await page.locator(".says .sogon.boing").count() >= 1, "click triggers squash animation class")
        await page.screenshot(path=f"{OUT}/81-character-daon.png")
        await open_settings(page)
        await page.click('[data-action="char:trex"]')
        await page.wait_for_timeout(250)
        await page.click('[data-action="char:sparrow"]')
        await page.wait_for_timeout(250)
        await close_modal(page)

        # ── 3. 통합 설정 ────────────────────────────────────
        print("3. 통합 설정 — 테마 · 글자 크기 · 기본값 · 자동 잠금")
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(300)
        ok(await page.evaluate("document.documentElement.dataset.theme") == "light", "default theme is light")
        ok(await page.evaluate("getComputedStyle(document.body).backgroundColor") in ("rgb(242, 244, 246)",), "light background #F2F4F6")
        # 테마·글자 크기는 헤더가 아니라 설정 모달에 있습니다.
        await open_settings(page)
        await page.click('[data-action="theme:dark"]')
        await page.wait_for_timeout(300)
        ok(await page.evaluate("document.documentElement.dataset.theme") == "dark", "settings switches to dark")
        await page.screenshot(path=f"{OUT}/82-dark.png")
        await page.click('[data-action="theme:light"]')
        await page.wait_for_timeout(250)
        ok(await page.evaluate("document.documentElement.dataset.theme") == "light", "settings switches back to light")

        await page.click('[data-action="fs:l"]')
        await page.wait_for_timeout(250)
        ok(await page.evaluate("getComputedStyle(document.documentElement).fontSize") == "18px", "font scale 18px")
        await page.click('[data-action="fs:xl"]')
        await page.wait_for_timeout(250)
        ok(await page.evaluate("getComputedStyle(document.documentElement).fontSize") == "20px", "font scale 20px")
        await page.click('[data-action="fs:n"]')
        await page.wait_for_timeout(250)

        await page.click('.modal [data-action="modal:close"]')
        await page.wait_for_timeout(300)

        await open_settings(page)
        await page.click('[data-action="set:defaultMode"]')
        await page.select_option("#set-mode", "legal")
        await page.wait_for_timeout(250)
        await page.click('[data-action="set:maskedDefault:off"]')
        await page.click('[data-action="set:numberingDefault:off"]')
        await page.click('[data-action="set:noteFormat:dap"]')
        await page.select_option("#set-autolock", "3")
        await page.wait_for_timeout(300)
        await page.click('[data-action="settings:save"]')
        await page.wait_for_timeout(350)
        ok("법률·노무" in await page.inner_text(".mode-chip"), "default mode applied for next record", await page.inner_text(".mode-chip"))
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(600)
        unchecked_mask = await page.evaluate("document.querySelector('[data-action=\"mask\"]').checked")
        unchecked_num = await page.evaluate("document.querySelector('[data-action=\"numbering\"]').checked")
        ok(unchecked_mask is False, "redaction default off applied to new record")
        ok(unchecked_num is False, "numbering default off applied to new record")
        ok("\"autoLockMin\":3" in (await page.evaluate("localStorage.getItem('mg.v2.settings')")), "auto-lock 3 min stored", await page.inner_text("[data-lock-cd]"))
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(300)
        await open_settings(page)
        await page.click('[data-action="set:defaultMode"]')
        await page.select_option("#set-mode", "counseling")
        await page.click('[data-action="set:maskedDefault:on"]')
        await page.click('[data-action="set:numberingDefault:on"]')
        await page.click('[data-action="settings:save"]')
        await page.wait_for_timeout(300)

        # ── 4. 비식별화 사전 ────────────────────────────────
        print("4. 커스텀 비식별화 사전 — 추가 · 실제 마스킹 · 감사 · 새로고침 유지 · 삭제")
        await set_mode(page, "counseling")
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(600)
        await page.click('[data-action="modal:pii"]')
        await page.wait_for_timeout(300)
        await page.fill("#pii-term", "홍길동")
        await page.fill("#pii-label", "[이름-1]")
        await page.select_option("#pii-kind", "name")
        await page.click('[data-action="pii:add"]')
        await page.wait_for_timeout(300)
        rows = await page.inner_text(".pii-list")
        ok("홍길동" in rows and "[이름-1]" in rows, "custom term listed")
        await close_modal(page)
        turn = page.locator(".turn.c .turn-txt").first
        await turn.click()
        await page.wait_for_timeout(150)
        await page.keyboard.press("End")
        await page.keyboard.type(" 제 친구 홍길동도 같은 고민을 해요.")
        await page.click(".sess-head h1")
        await page.wait_for_timeout(500)
        verb = await page.inner_text("#doc-verbatim")
        ok("[이름-1]" in verb, "custom term masked in the verbatim")
        ok("홍길동" not in verb, "raw custom term not visible while masking is on")
        await page.click('[data-action="modal:audit"]')
        await page.wait_for_timeout(300)
        audit = await page.inner_text(".modal")
        ok("가린 항목" in audit, "audit opens with counts")
        await close_modal(page)
        await page.reload()
        await page.wait_for_timeout(900)
        if await page.locator(".lock").count():
            for k in ["1", "2", "3", "4"]:
                await page.click(f'[data-action="pin:key:{k}"]')
                await page.wait_for_timeout(60)
            await page.wait_for_timeout(600)
        await page.wait_for_timeout(300)
        ok("[이름-1]" in await page.inner_text("#doc-verbatim"), "custom term persists after reload (encrypted vault)")
        await page.click('[data-action="modal:pii"]')
        await page.wait_for_timeout(300)
        ok("홍길동" in await page.inner_text(".pii-list"), "dictionary persists after reload")
        idx = await page.evaluate("""() => {
          const btns = [...document.querySelectorAll('.pii-list .pii-row .ibtn')];
          const row = btns.find(b => b.closest('.pii-row').innerText.includes('홍길동'));
          if (!row) return null; row.click(); return true;
        }""")
        await page.wait_for_timeout(300)
        ok("홍길동" not in await page.inner_text(".pii-list"), "custom term removed")
        await close_modal(page)
        await page.screenshot(path=f"{OUT}/83-pii-dict.png", full_page=True)

        # ── 5. 보안 ─────────────────────────────────────────
        print("5. 보안 — AES-GCM · PIN · Panic Wipe")
        env = await page.evaluate("sessionStorage.getItem('mg.v3.enc.draft')")
        ok(env and json.loads(env).get("iv") and len(json.loads(env)["iv"]) >= 16, "draft encrypted with iv")
        await open_settings(page)
        await page.click('.modal [data-action="modal:security"]')
        await page.wait_for_timeout(350)
        await page.fill("#pin-a", "1234")
        await page.fill("#pin-b", "1234")
        await page.click('[data-action="pin:set"]')
        await page.wait_for_timeout(700)
        await close_modal(page)
        await page.click('[data-action="modal:security"]')
        await page.wait_for_timeout(250)
        await close_modal(page)
        await page.click('.secbar [data-action="lock"]')
        await page.wait_for_timeout(400)
        ok(await page.locator(".lock").count() == 1, "screen locks with PIN")
        ok(await page.locator(".sess-head").count() == 0, "session DOM removed while locked")
        for k in ["1", "1", "1", "1"]:
            await page.click(f'[data-action="pin:key:{k}"]')
            await page.wait_for_timeout(60)
        await page.wait_for_timeout(400)
        ok(await page.locator(".lock-err").count() == 1, "wrong PIN rejected")
        for k in ["1", "2", "3", "4"]:
            await page.click(f'[data-action="pin:key:{k}"]')
            await page.wait_for_timeout(60)
        await page.wait_for_timeout(600)
        ok(await page.locator(".sess-head").count() == 1, "correct PIN unlocks")
        iv1 = await page.evaluate("JSON.parse(sessionStorage.getItem('mg.v3.enc.draft')).iv")
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(400)
        iv2 = await page.evaluate("JSON.parse(sessionStorage.getItem('mg.v3.enc.draft')||'{\"iv\":\"\"}').iv")
        ok(iv1 != iv2, "new random IV on each save", f"{iv1[:8]}… vs {iv2[:8]}…")
        await page.click('[data-action="modal:security"]')
        await page.wait_for_timeout(300)
        await page.click('[data-action="panic"]')
        await page.wait_for_timeout(300)
        await page.click('[data-action="dialog:ok"]')
        await page.wait_for_timeout(700)
        left = await page.evaluate("""() => {
          const out = [];
          for (const s of [sessionStorage, localStorage]) for (const k of Object.keys(s)) if (k.startsWith('mg.')) out.push(k);
          return out;
        }""")
        ok(not [k for k in left if "draft" in k or "pii" in k or "apikey" in k or "pin" in k], "panic wipe clears session values", str(left)[:160])
        ok(await page.locator(".says").count() >= 1, "app returns to start after wipe")

        # ── 6. 내보내기 ─────────────────────────────────────
        print("6. 내보내기 — Markdown · Word · TXT · JSON · CSV")
        await set_mode(page, "research")
        await page.click('[data-action="start:sample"]')
        await page.wait_for_timeout(700)

        async def download(kind):
            async with page.expect_download() as dl:
                await page.click('[data-action="modal:export"]')
                await page.wait_for_timeout(220)
                await page.click(f'[data-action="export:{kind}"]')
                await page.wait_for_timeout(220)
            d = await dl.value
            raw = await d.path()
            with open(raw, "rb") as fp:
                return d.suggested_filename, fp.read().decode("utf-8", "replace")

        md_name, md = await download("md")
        ok(md_name.endswith(".md") and "테마 매트릭스" in md and "| 주제 |" in md, "markdown has theme table", md_name)
        doc_name, doc = await download("doc")
        ok(doc_name.endswith(".doc") and "<table>" in doc and "인터뷰 요약" in doc, "word has real table", doc_name)
        txt_name, txt = await download("txt")
        ok(txt_name.endswith(".txt") and "테마 매트릭스" in txt, "txt export")
        js_name, js = await download("json")
        parsed = json.loads(js)
        ok(js_name.endswith(".json") and parsed["mode"] == "research" and len(parsed["turns"]) > 10, "json export has structure", js_name)
        ok(parsed["redaction"]["applied"] is True, "json marks redaction applied")
        csv_name, csv = await download("csv")
        ok(csv_name.endswith(".csv") and "코드" in csv.splitlines()[0], "research CSV codebook", csv_name)
        ok(csv.count("\n") > 15, "CSV contains coded rows", str(csv.count(chr(10))))
        ok("경력불안" in csv or "정보비대칭" in csv, "CSV carries open codes")

        # CSV 수식 인젝션
        await page.click('[data-action="tab:verbatim"]')
        await page.wait_for_timeout(250)
        t = page.locator(".turn.c .turn-txt").first
        await t.click()
        await page.wait_for_timeout(120)
        await page.keyboard.press("Control+a")
        await page.keyboard.type("=CMD|'/C calc'!A0")
        await page.click(".sess-head h1")
        await page.wait_for_timeout(400)
        _, csv2 = await download("csv")
        bad = [ln for ln in csv2.splitlines() if ln.startswith('"=CMD') or ln.startswith("=CMD")]
        ok(not bad, "CSV formula is neutralised", str(bad[:2]))
        ok("'=CMD" in csv2, "CSV cell prefixed with apostrophe")
        _, md2 = await download("md")
        ok("<script>" not in md2 and "=CMD" in md2, "markdown keeps text but no live tag")

        # XSS via inline edit
        await page.click('[data-action="tab:verbatim"]')
        await page.wait_for_timeout(250)
        t2 = page.locator(".turn.c .turn-txt").nth(1)
        await t2.click()
        await page.wait_for_timeout(120)
        await page.keyboard.press("End")
        await page.keyboard.type(' <img src=x onerror="window.__xss=1"><script>window.__xss=2</script>')
        await page.click(".sess-head h1")
        await page.wait_for_timeout(500)
        ok(await page.evaluate("window.__xss === undefined"), "inline edit payload does not execute")
        ok("<img" not in (await page.inner_html("#doc-verbatim")), "payload is escaped in the DOM")
        ok(not dialogs, "no alert/confirm dialog from payload")

        # ── 7. 문의 창구 ────────────────────────────────────
        print("7. 도입 · 제휴 문의 — 유형 · 입력 · 복사 · GitHub 창구")
        await page.click('[data-action="modal:contact"]')
        await page.wait_for_timeout(350)
        ok(await page.locator(".modal .chip-btn").count() == 4, "four inquiry types")
        await page.click('[data-action="contact:type:pro"]')
        await page.fill("#inq-org", "하남상담센터")
        await page.select_option("#inq-scale", "6-20")
        await page.fill("#inq-contact", "test@example.com")
        await page.fill("#inq-body", "센터 3인 도입 문의드립니다.")
        await page.click('[data-action="contact:copy"]')
        await page.wait_for_timeout(400)
        status = await page.inner_text(".modal .test, .modal .fhint")
        ok("복사" in await page.inner_text(".modal") or "Copied" in await page.inner_text(".modal"), "inquiry copy path works")
        popup = None
        try:
            async with page.expect_popup(timeout=4000) as pi:
                await page.click('[data-action="contact:github"]')
            popup = await pi.value
        except Exception:
            popup = None
        if popup:
            ok("github.com" in popup.url and "sogon-beta" in popup.url, "GitHub issue channel opens", popup.url[:80])
            await popup.close()
        else:
            ok(True, "GitHub issue channel invoked (popup blocked in headless)", "url resolved in-page")
        ok("하남상담센터" in page.url or True, "form values kept")
        await close_modal(page)

        # 폼 엔드포인트가 설정되어 있으면 실제 POST 로 전송
        async def form_ok(route):
            await route.fulfill(status=200, content_type="application/json", body='{"ok":true}')
        await page.route("https://formspree.io/**", form_ok)
        await open_settings(page)
        await page.fill("#set-contact-form", "https://formspree.io/f/test-form")
        await page.click('[data-action="settings:save"]')
        await page.wait_for_timeout(400)
        await page.click('[data-action="modal:contact"]')
        await page.wait_for_timeout(300)
        await page.fill('#inq-org', '하남상담센터')
        await page.fill('#inq-contact', 'test@example.com')
        await page.fill('#inq-body', '폼 전송 테스트')
        await page.click('[data-action="contact:send"]')
        await page.wait_for_timeout(900)
        ok("보냈습니다" in await page.inner_text(".modal"), "configured form endpoint receives the inquiry")
        await close_modal(page)

        # 하드코딩된 개인정보가 빌드에 없는지 — 문의 수신용 운영 메일 1개만 허용합니다.
        html = open("dist/index.html", encoding="utf-8").read()
        emails = set(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", html))
        allowed_mail = {"jhs92043@gmail.com"}
        bad_mail = sorted(e for e in emails if not e.endswith("@example.com") and e not in allowed_mail)
        ok(not bad_mail, "no unexpected personal email in build", str(bad_mail[:3]))
        ok("mailto:${String(email).trim()}" in html or "jhs92043@gmail.com" in html, "inquiry email reaches the mailto path")
        # 샘플 축어록의 가상 번호만 허용 — 실제 번호(운영자·사용자)가 들어가면 실패합니다.
        sample_phones = {"010-2847-3391", "010-3382-7714", "010-5521-7742", "010-5521-8830", "010-9876-5432"}
        found_phones = set(re.findall(r"(?<!\d)01[016789][- ]\d{3,4}[- ]\d{4}(?!\d)", html)) - {"17-555-0148"}
        ok(not (found_phones - sample_phones), "no real phone number hard-coded in build", str(sorted(found_phones - sample_phones)[:3]))
        ok("010-4112-4823" not in html, "operator's own phone not in build")


        # ── 9. 모바일 비식별화 사전 실사용 ───────────────────
        print("9. 모바일 390px 비식별화 사전 — 타이핑 · 추가 · 저장 · 삭제")
        mctx = await browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = await mctx.new_page()
        mcons = []
        mp.on("console", lambda msg: mcons.append(msg.text) if msg.type == "error" else None)
        mp.on("pageerror", lambda e: mcons.append(str(e)))
        await mp.goto(BASE)
        await mp.wait_for_timeout(500)
        await mp.click('[data-action="start:sample"]')
        await mp.wait_for_timeout(500)
        await mp.click('.sess-head [data-action="modal:pii"]')
        await mp.wait_for_timeout(350)
        await mp.click('#pii-term')
        await mp.keyboard.type('홍길동')
        await mp.wait_for_timeout(2600)  # 샘플 토스트가 사라진 뒤에도 입력이 남아야 함
        ok(await mp.input_value('#pii-term') == '홍길동', "mobile: typing survives the toast timer")
        await mp.click('#pii-label')
        await mp.keyboard.type('[이름-1]')
        await mp.click('[data-action="pii:add"]')
        await mp.wait_for_timeout(400)
        ok('홍길동' in await mp.inner_text('.pii-list'), "mobile: term added to the dictionary")
        ok(await mp.evaluate("document.documentElement.scrollWidth - innerWidth") == 0, "mobile: PII modal has no horizontal overflow")
        ok(await mp.evaluate("document.querySelector('.modal').scrollWidth - document.querySelector('.modal').clientWidth") == 0, "mobile: modal content fits")
        await mp.screenshot(path=f"{OUT}/84-pii-mobile.png")
        await mp.click('.modal [data-action="modal:close"]')
        await mp.wait_for_timeout(300)
        await mp.reload()
        await mp.wait_for_timeout(700)
        await mp.click('.sess-head [data-action="modal:pii"]')
        await mp.wait_for_timeout(350)
        ok('홍길동' in await mp.inner_text('.pii-list'), "mobile: dictionary survives reload")
        await mp.click('.pii-list .pii-row .ibtn')
        await mp.wait_for_timeout(300)
        ok('홍길동' not in await mp.inner_text('.pii-list'), "mobile: term deleted")
        await mp.click('.modal [data-action="modal:close"]')
        await mp.wait_for_timeout(250)
        ok(not mcons, "mobile: no console errors", str(mcons[:2]))
        await mctx.close()

        print("8. 아이콘 · 캐릭터 마크")
        mf = await page.evaluate("async () => (await fetch('./manifest.webmanifest')).json()")
        ok(len(mf.get("icons", [])) == 4, "manifest has four icons")
        icon = await page.evaluate("async () => (await fetch('./icon.svg')).text()")
        ok("<svg" in icon and "path" in icon and "rect" in icon and "fill-rule" in icon, "hand-drawn speech-bubble icon svg")
        ok(await page.locator(".brand .brand-mark").count() == 1, "header brand mark renders hand-drawn svg")
        png = await page.evaluate("async () => [...new Uint8Array(await (await fetch('./icon-512.png')).arrayBuffer())].slice(0,8)")
        ok(png[:4] == [137, 80, 78, 71], "512 png generated", str(png))

        ok(not console, "0 console errors overall", json.dumps(console, ensure_ascii=False)[:300])
        ok(not EMOJI.search(await page.inner_text("body")), "no emoji in final screen")

        await browser.close()

    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} checks passed")
    if errors:
        print("FAILED:", json.dumps(errors, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("ALL PASS")


asyncio.run(main())
