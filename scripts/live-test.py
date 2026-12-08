import asyncio, json
from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"
errors = []

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 900}, permissions=["microphone"])
        pg = await ctx.new_page()
        pg.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
        pg.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
        await pg.goto(BASE)
        await pg.wait_for_timeout(300)

        # 1) proxy 설정
        await pg.click('[data-action="modal:settings"]')
        await pg.wait_for_timeout(200)
        if not await pg.evaluate("() => !!document.querySelector('details.adv')?.open"):
            await pg.click("details.adv > summary")
            await pg.wait_for_timeout(200)
        await pg.click('[data-action="set:transport:proxy"]')
        await pg.wait_for_timeout(200)
        await pg.fill("#set-proxy", "http://127.0.0.1:8801/api")
        # 2) 연결 확인
        await pg.click('[data-action="settings:test"]')
        await pg.wait_for_timeout(900)
        t = await pg.inner_text(".test") if await pg.locator(".test").count() else "(no result)"
        print("connection test:", t.replace("\n", " ")[:80])
        await pg.click('[data-action="settings:save"]')
        await pg.wait_for_timeout(300)
        # v3: 첫 화면은 대화형 시작 → 직접 설정 화면으로 이동해야 업로드 입력이 있습니다.
        await pg.click('[data-action="start:advanced"]')
        await pg.wait_for_timeout(300)

        # 3) 동의 체크
        await pg.click("label.consent")
        await pg.wait_for_timeout(150)

        # 4) 가짜 파일 업로드 → 전사 → 전송 전 점검
        await pg.set_input_files("#file-input", files=[{"name": "session.m4a", "mimeType": "audio/mp4", "buffer": b"\x00" * 4096}])
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path="shots/30-live-audit.png")
        body = await pg.inner_text("body")
        print("audit modal:", "전송 전 점검" in body, "| turns:", await pg.locator(".turn").count())
        print("leaks:", "노출" in body)

        # 5) 분석 실행
        await pg.click('[data-action="audit:send"]')
        await pg.wait_for_timeout(1600)
        body = await pg.inner_text("body")
        print("analysis merged:", "MOCK" in body)
        await pg.screenshot(path="shots/31-live-verbatim.png", full_page=True)
        await pg.click('[data-action="tab:note"]')
        await pg.wait_for_timeout(300)
        await pg.screenshot(path="shots/32-live-note.png", full_page=True)
        body = await pg.inner_text("body")
        print("note rendered:", "MOCK 주호소" in body, "| technique tags:", await pg.locator(".turn .tag").count())

        # 6) 내보내기 md에 마스킹 확인
        await pg.click('[data-action="modal:export"]')
        await pg.wait_for_timeout(200)
        async with pg.expect_download() as dl:
            await pg.click('[data-action="export:md"]')
        d = await dl.value
        text = open(await d.path(), encoding="utf-8").read()
        print("md has mock:", "MOCK" in text, "| phone masked:", "010-9988-7766" not in text, "| label:", "[연락처]" in text)

        print("ERRORS:", errors)
        await b.close()

asyncio.run(main())
