#!/usr/bin/env python3
"""
qa-v0916.py — 첫 화면·메뉴·연필 수정·넘침 없음 검수 (Playwright)

  python3 scripts/qa-v0916.py

확인하는 것
  1) 첫 화면 버튼 5개(녹음·파일·텍스트·샘플·새 내담자)가 모두 동작
  2) ... 메뉴의 모든 항목이 해당 모달/동작을 연다
  3) 모델이 없을 때 파일 올리기 → 전사 엔진 안내 → 받고 나면 파일 화면으로 이어짐
  4) 샘플 회기에서 연필로 고치기(연필 → 입력 → Enter)가 그대로 동작
  5) 320·360·390·1280 에서 가로 넘침이 없다
"""
import asyncio
import functools
import http.server
import os
import socketserver
import threading

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
PORT = 8803
ok, bad = [], []


def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)

    class Quiet(socketserver.TCPServer):
        allow_reuse_address = True

    httpd = Quiet(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def check(name, cond, detail=""):
    if cond:
        ok.append(name)
        print(f"  ✓ {name}")
    else:
        bad.append(f"{name} {detail}")
        print(f"  ✗ {name} {detail}")


async def page_for(b, width, height, mobile=True):
    ctx = await b.new_context(viewport={"width": width, "height": height}, is_mobile=mobile, has_touch=mobile,
                              device_scale_factor=2, permissions=["microphone"])
    page = await ctx.new_page()
    errs = []
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(f"http://127.0.0.1:{PORT}/index.html")
    await page.wait_for_timeout(800)
    return ctx, page, errs


async def open_sample(page):
    """회기가 이미 있으면 첫 화면에는 샘플 링크가 없습니다 — ... 메뉴에서 엽니다."""
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(350)
    if await page.locator('.start [data-action="start:sample"]').count():
        await page.click('.start [data-action="start:sample"]')
    else:
        await page.click('.top-r [data-action="modal:menu"]')
        await page.wait_for_timeout(350)
        await page.click('.modal [data-action="start:sample"]')
    await page.wait_for_timeout(1400)


async def test_home(page):
    for action, label in (("start:mic", "녹음 시작"), ("start:file", "파일 올리기"),
                          ("start:text", "텍스트 붙여넣기"), ("client:open", "새 내담자")):
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(300)
        await page.click(f'.start [data-action="{action}"]')
        await page.wait_for_timeout(600)
        opened = await page.evaluate("() => !!document.querySelector('.overlay .modal') || !!document.querySelector('.work')")
        check(f"첫 화면 · {label}", opened)
        await page.keyboard.press("Escape")
        await page.wait_for_timeout(300)
    # 샘플
    await open_sample(page)
    check("첫 화면 · 샘플 회기 보기", await page.locator(".sess-head").count() > 0)


async def test_menu(page):
    rows = [
        ("modal:engine", "전사 엔진"), ("modal:pii", "비식별화 사전"), ("modal:consent", "동의 안내문"),
        ("modal:settings", "설정"), ("modal:security", "보안"), ("modal:pricing", "요금제"),
        ("modal:install", "앱으로 설치"), ("modal:beta", "무료 베타"), ("modal:contact", "도입·제휴"),
    ]
    for action, label in rows:
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(250)
        await page.click('.top-r [data-action="modal:menu"]')
        await page.wait_for_timeout(350)
        check(f"메뉴에 {label} 있음", await page.locator(f'.modal [data-action="{action}"]').count() > 0)
        if await page.locator(f'.modal [data-action="{action}"]').count():
            await page.click(f'.modal [data-action="{action}"]')
            await page.wait_for_timeout(600)
            check(f"메뉴 · {label} 열림", await page.locator(".overlay .modal").count() > 0)
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(350)
        else:
            await page.keyboard.press("Escape")
            await page.wait_for_timeout(300)
    # 내담자 관리 · 샘플
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(250)
    await page.click('.top-r [data-action="client:open"]')
    await page.wait_for_timeout(600)
    check("상단 · 내담자 관리", await page.locator(".overlay .modal").count() > 0)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(300)
    # 화면 잠금 — PIN 이 없으면 잠금 대신 안내가 뜨고 메뉴는 그대로입니다.
    await page.click('.top-r [data-action="modal:menu"]')
    await page.wait_for_timeout(350)
    await page.click('.modal [data-action="lock"]')
    await page.wait_for_timeout(600)
    locked = await page.locator(".lock").count()
    toast = await page.locator(".toast").count()
    check("메뉴 · 화면 잠금(잠금 화면 또는 PIN 안내)", locked > 0 or toast > 0)
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)


async def test_pencil(page):
    await open_sample(page)
    n = await page.locator(".ed-btn").count()
    check("축어록에 연필 버튼 있음", n > 0, f"({n})")
    if n:
        btn = page.locator(".ed-btn").first
        await btn.click()
        await page.wait_for_timeout(300)
        editor = page.locator("textarea.edit, input.edit, .ed-input, [contenteditable='true']").first
        check("연필 → 편집기 열림", await editor.count() > 0)
        if await editor.count():
            await editor.fill("수정 확인 문장")
            await page.keyboard.press("Enter")
            await page.wait_for_timeout(500)
            body = await page.inner_text("body")
            check("편집 내용 반영", "수정 확인 문장" in body)


async def test_engine_file(b):
    """모델 없이 파일 올리기 → 엔진 안내 → 받은 뒤 파일 화면."""
    ctx, page, errs = await page_for(b, 390, 844)
    await page.click('.start [data-action="start:file"]')
    await page.wait_for_timeout(700)
    check("파일 올리기 → 전사 엔진 안내", await page.locator('.modal [data-action="engine:yes"]').count() > 0)
    await page.click('.modal [data-action="engine:yes"]')
    # 실제 내려받기(76MB) — 끝나면 파일 화면으로 이어집니다.
    for _ in range(60):
        await page.wait_for_timeout(1000)
        if not await page.locator(".overlay .modal").count():
            break
    await page.wait_for_timeout(800)
    tab = await page.evaluate("() => document.querySelector('.seg-tab .on')?.textContent?.trim() || ''")
    check("모델을 받으면 파일 화면으로 이어짐", tab.startswith("파일"), f"(tab={tab})")
    check("파일 화면에 드롭존", await page.locator("#dropzone").count() > 0)
    check("엔진 오류 없음(콘솔)", not [e for e in errs if "ERR_" not in e], str(errs[:3]))
    await ctx.close()


async def test_overflow(b):
    for w, h in ((320, 720), (360, 780), (390, 844), (1280, 800)):
        ctx, page, errs = await page_for(b, w, h, mobile=w < 700)
        bad_w = await page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        check(f"첫 화면 가로 넘침 없음 ({w}px)", bad_w <= 0, f"(+{bad_w}px)")
        # 내담자 3명
        for name in ("가○○", "나○○", "다○○"):
            await page.click('.cl-strip [data-action="client:open"]')
            await page.wait_for_timeout(300)
            await page.fill("#cl-name", name)
            await page.click('[data-action="client:create"]')
            await page.wait_for_timeout(500)
        bad_w2 = await page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        check(f"내담자 3명 가로 넘침 없음 ({w}px)", bad_w2 <= 0, f"(+{bad_w2}px)")
        # 회기 화면
        await open_sample(page)
        bad_w3 = await page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        check(f"회기 화면 가로 넘침 없음 ({w}px)", bad_w3 <= 0, f"(+{bad_w3}px)")
        check(f"콘솔 오류 없음 ({w}px)", not errs, str(errs[:2]))
        await ctx.close()


async def main():
    srv = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage",
                                          "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        ctx, page, errs = await page_for(b, 390, 844)
        print("── 첫 화면")
        await test_home(page)
        print("── 메뉴")
        await test_menu(page)
        print("── 연필 수정")
        await test_pencil(page)
        check("콘솔 오류 없음", not errs, str(errs[:3]))
        await ctx.close()
        print("── 파일 올리기 ↔ 전사 엔진")
        await test_engine_file(b)
        print("── 가로 넘침")
        await test_overflow(b)
        await b.close()
    srv.shutdown()
    print(f"\n결과: 통과 {len(ok)} · 실패 {len(bad)}")
    for x in bad:
        print("  ✗", x)


asyncio.run(main())
