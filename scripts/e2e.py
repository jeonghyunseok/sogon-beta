import asyncio, os, json, sys
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"
OUT = "shots"
errors = []

async def shot(page, name, full=True):
    await page.screenshot(path=f"{OUT}/{name}.png", full_page=full)

async def check_text(page, needle, label, expect=True):
    body = await page.inner_text("body")
    ok = (needle in body) == expect
    print(("  OK  " if ok else "  FAIL") + f" · {label}: '{needle}'")
    if not ok:
        errors.append(label)

async def close_modal(page):
    """모달 바깥(오버레이 모서리)을 눌러 닫습니다 — 버튼이 여러 개일 때도 안전."""
    if await page.locator(".overlay").count():
        await page.locator(".overlay").first.click(position={"x": 6, "y": 6})
    await page.wait_for_timeout(220)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
        # 이 회귀 검증은 BYOK 기준으로 고정합니다(기본값이 무료 AI 이므로).
        await ctx.add_init_script("""
try {
  const k = 'mg.v2.settings';
  const s = JSON.parse(localStorage.getItem(k) || '{}');
  s.transport = 'byok';
  localStorage.setItem(k, JSON.stringify(s));
} catch (e) {}
""")
        page = await ctx.new_page()
        page.on("console", lambda m: errors.append(f"[console {m.type}] {m.text}") if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        await page.goto(BASE)
        await page.wait_for_timeout(400)

        print("1. workbench (대화형 시작 → 직접 설정)")
        await check_text(page, "녹음 하나면", "start heading")
        await page.click('[data-action="start:advanced"]')
        await page.wait_for_timeout(400)
        await check_text(page, "새 회기", "workbench heading")

        print("2. sample tab")
        await page.click('[data-action="itab:sample"]')
        await page.wait_for_timeout(200)
        await shot(page, "02-samples")

        print("3. open korean sample")
        await page.click('[data-action="sample:ko-career"]')
        await page.wait_for_timeout(700)
        await shot(page, "03-session-verbatim")
        await check_text(page, "상1", "numbering shown")
        await check_text(page, "가린 항목", "mask stat")
        marks = await page.locator(".turn mark.pii").count()
        print("  masked marks:", marks)
        if marks < 1: errors.append("masked marks")
        first_mark = await page.locator(".turn mark.pii").first.inner_text()
        print("  first mark:", first_mark)
        if not first_mark.startswith("["): errors.append("mask label text")

        print("4. inline edit a turn")
        first = page.locator(".turn .turn-txt").first
        await first.click()
        await page.wait_for_timeout(150)
        await page.keyboard.press("End")
        await page.keyboard.type(" (수정)")
        await page.keyboard.press("Escape")
        await page.click(".sess-head h1")
        await page.wait_for_timeout(200)
        await check_text(page, "(수정)", "edit saved", True)

        print("5. swap speaker of turn 2")
        sp_before = await page.locator(".turn").nth(1).locator(".sp").inner_text()
        await page.locator(".turn").nth(1).locator(".sp").click()
        await page.wait_for_timeout(200)
        sp_after = await page.locator(".turn").nth(1).locator(".sp").inner_text()
        print(f"  swap: {sp_before.strip()} -> {sp_after.strip()}")
        if sp_before.strip() == sp_after.strip():
            errors.append("speaker swap")
        await page.locator(".turn").nth(1).locator(".sp").click()
        await page.wait_for_timeout(150)

        print("6. numbering off")
        await page.click('label.sw:has([data-action="numbering"])')
        await page.wait_for_timeout(200)
        await check_text(page, "상1", "numbering hidden", False)
        await page.click('label.sw:has([data-action="numbering"])')
        await page.wait_for_timeout(150)

        print("7. mask off / on")
        await page.click('label.sw:has([data-action="mask"])')
        await page.wait_for_timeout(250)
        await shot(page, "04-unmasked")
        await check_text(page, "서연", "raw name revealed")
        await page.click('label.sw:has([data-action="mask"])')
        await page.wait_for_timeout(250)
        await check_text(page, "서연 씨", "raw name hidden again", False)

        print("8. pii dictionary + custom term")
        await page.click('[data-action="modal:pii"]')
        await page.wait_for_timeout(300)
        await page.fill("#pii-term", "테스트단어")
        await page.fill("#pii-label", "[테스트]")
        await page.click('[data-action="pii:add"]')
        await page.wait_for_timeout(250)
        await page.fill("#pii-preview", "여기는 테스트단어 입니다. 연락처 010-1234-5678")
        await page.wait_for_timeout(250)
        await shot(page, "05-pii-modal")
        await check_text(page, "[테스트]", "custom term applied in preview")
        await close_modal(page)

        print("9. audit")
        await page.click('[data-action="modal:audit"]')
        await page.wait_for_timeout(250)
        await shot(page, "06-audit")
        await check_text(page, "마스킹 완료", "audit zero")
        await page.click('[data-action="audit:reveal"]')
        await page.wait_for_timeout(200)
        await close_modal(page)

        print("10. note tab")
        await page.click('[data-action="tab:note"]')
        await page.wait_for_timeout(300)
        await shot(page, "07-note-soap")

        print("11. concept tab")
        await page.click('[data-action="tab:concept"]')
        await page.wait_for_timeout(300)
        await shot(page, "08-concept")

        print("12. export markdown download")
        await page.click('[data-action="modal:export"]')
        await page.wait_for_timeout(200)
        await shot(page, "09-export", full=False)
        async with page.expect_download() as dl:
            await page.click('[data-action="export:md"]')
        d = await dl.value
        path = await d.path()
        text = open(path, encoding="utf-8").read()
        print("  download:", d.suggested_filename, len(text))
        if "[내담자]" not in text:
            errors.append("markdown: masked label missing")
        if "김서연" in text:
            errors.append("markdown: raw name leaked")
        await page.wait_for_timeout(300)

        print("13. document view")
        await page.click('[data-action="modal:export"]')
        await page.wait_for_timeout(150)
        await page.click('[data-action="export:docview"]')
        await page.wait_for_timeout(350)
        await shot(page, "10-docview")
        await close_modal(page)

        print("14. print media")
        await page.emulate_media(media="print")
        await page.wait_for_timeout(250)
        await shot(page, "11-print", full=True)
        n = await page.locator("#printroot .pdoc").count()
        print("  print docs:", n)
        if n != 3:
            errors.append("print root docs")
        await page.emulate_media(media="screen")

        print("15. language switch EN")
        await page.click('[data-action="lang:en"]')
        await page.wait_for_timeout(300)
        await shot(page, "12-en-ui-session")
        await check_text(page, "Verbatim", "en tab label")

        print("16. open english sample")
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(200)
        await page.click('[data-action="start:advanced"]')
        await page.wait_for_timeout(300)
        await page.click('[data-action="itab:sample"]')
        await page.wait_for_timeout(200)
        await page.click('[data-action="sample:en-burnout"]')
        await page.wait_for_timeout(800)
        await shot(page, "13-en-verbatim")

        print("17. DAP / BIRP")
        await page.click('[data-action="tab:note"]')
        await page.wait_for_timeout(250)
        await page.click('[data-action="fmt:dap"]')
        await page.wait_for_timeout(300)
        await shot(page, "14-en-dap")
        await check_text(page, (await page.inner_text("body")).lower(), "dap data section") if False else await check_text(page, "D · Data", "dap data section")
        await page.click('[data-action="fmt:birp"]')
        await page.wait_for_timeout(300)
        await shot(page, "15-en-birp")
        await check_text(page, "I · Intervention", "birp intervention")
        await check_text(page, "R · Response", "birp response")

        print("18. security: pin set + lock + unlock")
        await page.click('[data-action="modal:security"]')
        await page.wait_for_timeout(250)
        await shot(page, "16-security", full=False)
        await page.fill("#pin-a", "1234")
        await page.fill("#pin-b", "1234")
        await page.click('[data-action="pin:set"]')
        await page.wait_for_timeout(350)
        await page.click('.modal [data-action="lock"]')
        await page.wait_for_timeout(400)
        await shot(page, "17-lock", full=False)
        for k in ["1", "2", "3", "5"]:
            await page.click(f'[data-action="pin:key:{k}"]')
            await page.wait_for_timeout(60)
        await page.wait_for_timeout(300)
        err = await page.locator(".lock-err").count()
        print("  wrong pin error shown:", err)
        if not err: errors.append("wrong pin")
        for k in ["1", "2", "3", "4"]:
            await page.click(f'[data-action="pin:key:{k}"]')
            await page.wait_for_timeout(60)
        await page.wait_for_timeout(400)
        locked = await page.locator(".lock").count()
        print("  lock overlays after correct pin:", locked)
        if locked:
            errors.append("unlock failed")
        back = await page.locator(".sess-head").count()
        print("  session restored after unlock:", back)
        if back != 1:
            errors.append("session not restored after unlock")

        print("19. pricing")
        await page.click('[data-action="lang:ko"]')
        await page.wait_for_timeout(250)
        await page.click('[data-action="modal:pricing"]')
        await page.wait_for_timeout(250)
        await shot(page, "18-pricing", full=False)
        await close_modal(page)

        print("20. settings")
        await page.click('[data-action="modal:settings"]')
        await page.wait_for_timeout(250)
        await shot(page, "19-settings")
        await close_modal(page)

        print("21. console trace of undefined")
        await check_text(page, "undefined", "no undefined text", False)

        print("22. panic wipe")
        await page.click('[data-action="modal:security"]')
        await page.wait_for_timeout(200)
        await page.click('[data-action="panic"]')
        await page.wait_for_timeout(250)
        await shot(page, "20-panic", full=False)
        await page.click('[data-action="dialog:ok"]')
        await page.wait_for_timeout(400)
        n = await page.locator(".r-item").count()
        print("  sessions after wipe:", n)
        if n != 0:
            errors.append("panic wipe")
        await page.screenshot(path=f"{OUT}/21-after-wipe.png")

        print("23. mobile 390x844")
        m = await ctx.new_page()
        await m.set_viewport_size({"width": 390, "height": 844})
        await m.goto(BASE)
        await m.wait_for_timeout(400)
        await m.screenshot(path=f"{OUT}/22-mobile-start.png", full_page=True)
        await m.click('[data-action="start:advanced"]')
        await m.wait_for_timeout(300)
        await m.click('[data-action="itab:sample"]')
        await m.wait_for_timeout(200)
        await m.click('[data-action="sample:ko-career"]')
        await m.wait_for_timeout(800)
        await m.screenshot(path=f"{OUT}/23-mobile-verbatim.png", full_page=True)
        m.on("pageerror", lambda e: errors.append(f"[mobile pageerror] {e}"))
        await m.click('[data-action="tab:note"]')
        await m.wait_for_timeout(300)
        await m.screenshot(path=f"{OUT}/24-mobile-note.png", full_page=True)

        print("\nERRORS:", json.dumps(errors, ensure_ascii=False, indent=1))
        await b.close()

asyncio.run(main())
