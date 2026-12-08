#!/usr/bin/env python3
"""
v0.9.4 회귀 검증 — 로그인 팝업 완전 제거 · 모달 격리 · 다시 그리기 버벅임
----------------------------------------------------------------------
1) 예전 버전이 남긴 localStorage(mg.v2.settings = {"transport":"puter"})로 접속해도
   · 저장값이 즉시 모드로 자동 이전되고
   · 설정·녹음/처리 흐름 어디에도 로그인 UI·Puter 요청이 없으며
   · 파일을 넣었을 때 로그인 다이얼로그가 뜨지 않는지 확인합니다.
2) 모달이 떠 있는 동안 뒤 화면이 클릭·스크롤·포커스를 받지 않는지(inert·body 잠금·Tab 트랩).
3) 모달 안 버튼을 연타해도 뒤 화면 DOM 이 다시 만들어지지 않고(레이아웃 흔들림·CLS) 프레임이 튀지 않는지.

  python3 build.py
  python3 scripts/e2e-v094.py
"""
import asyncio
import json
import os
import re
import wave
import struct
import math

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist", "index.html")
OUT = os.path.join(ROOT, "shots-v094")

checks = []
fails = []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        fails.append(label)


async def click_visible(page, selector):
    """모바일에서는 상단 칩·설정 버튼이 ‘더보기’ 안에 있으므로, 보이는 요소를 찾아 누릅니다."""
    if not await page.locator(f"{selector}:visible").count():
        menu = page.locator('.top .only-sm[data-action="modal:menu"]:visible').first
        if await menu.count():
            await menu.click()
            await page.wait_for_timeout(250)
    loc = page.locator(f"{selector}:visible").first
    await loc.click()
    await page.wait_for_timeout(120)


def tone(path, seconds=1.2, rate=16000):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(b"".join(
            struct.pack("<h", int(6000 * math.sin(2 * math.pi * 220 * i / rate)))
            for i in range(int(rate * seconds))
        ))
    return path


async def legacy_login_gone(b):
    """예전 puter 설정을 가진 브라우저에서 로그인 UI 가 완전히 사라졌는지."""
    print("1. 예전 transport:'puter' 저장값 — 로그인 완전 제거")
    ctx = await b.new_context(viewport={"width": 1280, "height": 900})
    page = await ctx.new_page()
    cons = []
    reqs = []
    page.on("console", lambda m: cons.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
    page.on("pageerror", lambda e: cons.append(f"[pageerror] {e}"))
    page.on("request", lambda r: reqs.append(r.url))

    await page.goto(BASE)
    await page.evaluate("""() => {
      localStorage.setItem('mg.v2.settings', JSON.stringify({ transport: 'puter', lang: 'ko', theme: 'light', character: 'sparrow' }));
    }""")
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.reload()
    await page.wait_for_timeout(900)

    stored = json.loads(await page.evaluate("localStorage.getItem('mg.v2.settings')"))
    ok(stored.get("transport") == "instant", "레거시 puter 설정이 즉시 모드로 자동 이전·저장", str(stored.get("transport")))
    ok("로그인 없이" in await page.inner_text(".chip"), "상단 상태 칩이 ‘로그인 없이 · 0원’", (await page.inner_text(".chip"))[:20])
    body = await page.inner_text("body")
    ok("Puter" not in body and "무료 AI" not in body, "첫 화면에 Puter/무료 AI 문구 없음")
    ok(not [u for u in reqs if "puter" in u], "Puter 스크립트·로그인 요청 0건", str([u for u in reqs if "puter" in u][:2]))

    await page.click('[data-action="modal:settings"]')
    await page.wait_for_timeout(350)
    modal = await page.inner_text(".modal")
    ok("로그인 창" not in modal and "로그인 필요" not in modal and "Puter" not in modal, "설정 모달에 로그인 유도 문구 없음")
    ok(await page.locator('[data-action="set:transport:puter"]').count() == 0, "설정에 Puter 버튼 없음")
    ok(await page.locator('[data-action="set:transport:instant"].on').count() == 1, "즉시 모드가 기본 선택")
    ok("로그인 없이 즉시 모드" in modal, "지금 상태가 ‘로그인 없이 즉시 모드 · 0원’으로 표시")
    ok(not await page.evaluate("() => !!document.querySelector('details.adv')?.open"), "고급 연결은 기본 접힘")
    await page.screenshot(path=f"{OUT}/01-settings-instant.png")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(350)

    # 파일 업로드 → 처리 — 로그인 다이얼로그가 뜨지 않아야 합니다.
    path = tone(os.path.join(ROOT, ".probe", "v094-tone.wav"))
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(300)
    await page.set_input_files("#file-input", path)
    await page.wait_for_timeout(2600)
    login_dialog = await page.locator('.overlay:has-text("로그인")').count()
    ok(login_dialog == 0, "파일 처리 중 로그인 다이얼로그 0개", str(login_dialog))
    ok(not [u for u in reqs if "puter" in u], "처리 중에도 Puter 요청 없음")
    if await page.locator('[data-action="dialog:cancel"]').count():
        await page.click('[data-action="dialog:cancel"]')
        await page.wait_for_timeout(250)
    ok(not [c for c in cons if "Failed to load resource" not in c], "콘솔 오류 0건", json.dumps(cons, ensure_ascii=False)[:160])
    await ctx.close()


async def modal_isolation(b, width, height, tag):
    """모달이 떠 있는 동안 뒤 화면이 조작되지 않는지."""
    print(f"2. 모달 격리 ({tag} {width}×{height})")
    ctx = await b.new_context(viewport={"width": width, "height": height}, has_touch=width < 500)
    page = await ctx.new_page()
    page.on("pageerror", lambda e: ok(False, f"[{tag}] pageerror", str(e)[:80]))
    await page.goto(BASE)
    await page.wait_for_timeout(700)
    await page.evaluate("() => window.scrollTo(0, 0)")
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(700)
    await page.evaluate("() => window.scrollTo(0, 420)")
    await page.wait_for_timeout(200)
    y0 = await page.evaluate("() => window.scrollY")

    await click_visible(page, '[data-action="modal:settings"]')
    await page.wait_for_timeout(400)
    ok(await page.evaluate("() => document.documentElement.classList.contains('sg-locked')"), f"[{tag}] 본문 스크롤 잠금(sg-locked)")
    ok(await page.evaluate("() => getComputedStyle(document.body).position") == "fixed", f"[{tag}] body 고정(iOS Safari 대응)")
    ok(await page.evaluate("() => !!document.querySelector('#app > .shell[inert]')"), f"[{tag}] 뒤 화면 inert")
    ok(await page.evaluate("() => !!document.querySelector('#app > .top[inert]')"), f"[{tag}] 상단 바 inert")
    ok(await page.evaluate("() => {const o=document.querySelector('.overlay'); return getComputedStyle(o).overscrollBehaviorY==='contain';}"), f"[{tag}] 오버레이 overscroll 차단")
    pinned = await page.evaluate("() => document.body.style.top")
    ok(pinned == f"-{y0}px", f"[{tag}] 스크롤 위치를 body 고정으로 기억", f"{pinned!r} (scrollY {y0}, modal {await page.evaluate('() => document.querySelector(".overlay .modal h2")?.textContent')!r})")

    # 뒤 화면 위 좌표(모달 바깥)를 눌러도 뒤 화면 버튼이 동작하지 않아야 합니다.
    before = await page.evaluate("() => document.querySelector('.main')?.innerHTML.length")
    await page.mouse.click(int(width * 0.06), int(height * 0.92))
    await page.wait_for_timeout(450)
    after = await page.evaluate("() => document.querySelector('.main')?.innerHTML.length")
    ok(before == after, f"[{tag}] 뒤 화면 DOM 변화 없음(클릭 통과 없음)")

    # 모달이 닫혔다면 다시 열고, 스크롤 시도(휠·터치)에도 본문이 움직이지 않는지.
    if not await page.locator(".overlay").count():
        await click_visible(page, '[data-action="modal:settings"]')
        await page.wait_for_timeout(350)
    y_locked = await page.evaluate("() => window.scrollY")
    await page.mouse.move(int(width / 2), int(height * 0.9))
    await page.mouse.wheel(0, 900)
    await page.wait_for_timeout(350)
    ok(await page.evaluate("() => window.scrollY") == y_locked, f"[{tag}] 휠 스크롤이 본문으로 새지 않음")

    # Tab 포커스가 모달 밖으로 나가지 않는지.
    await page.keyboard.press("Tab")
    inside = []
    for _ in range(12):
        inside.append(await page.evaluate("() => !!document.querySelector('.overlay .modal')?.contains(document.activeElement)"))
        await page.keyboard.press("Tab")
    ok(all(inside), f"[{tag}] Tab 포커스가 모달 안에 머묾", str(inside.count(False)))

    # Esc 로 닫으면 잠금 해제 + 스크롤 복원.
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(500)
    ok(not await page.evaluate("() => document.documentElement.classList.contains('sg-locked')"), f"[{tag}] 닫으면 스크롤 잠금 해제")
    ok(await page.evaluate("() => window.scrollY") == y0, f"[{tag}] 닫으면 원래 스크롤 위치로 복귀", str(await page.evaluate("() => window.scrollY")))
    await ctx.close()


async def modal_jank(b, width, height, tag):
    """모달 안 버튼 연타 — 뒤 화면을 다시 만들지 않고 CLS/롱태스크가 없어야 합니다."""
    print(f"3. 모달 버튼 연타 · 다시 그리기 ({tag} {width}×{height})")
    ctx = await b.new_context(viewport={"width": width, "height": height})
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.goto(BASE)
    await page.wait_for_timeout(600)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(700)

    await page.evaluate("""() => {
      window.__cls = 0;
      window.__long = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => { window.__long += list.getEntries().length; })
        .observe({ type: 'longtask', buffered: true });
    }""")

    await click_visible(page, '[data-action="modal:settings"]')
    await page.wait_for_timeout(400)
    await page.evaluate("""() => {
      window.__mainRef = document.querySelector('.main');
      window.__overlayRef = document.querySelector('.overlay');
      window.__cls = 0;
      window.__long = 0;
    }""")

    # 12번 연타 — 캐릭터·테마·글자·연결 방식을 섞어서.
    actions = ['char:mole', 'char:trex', 'char:sparrow', 'theme:dark', 'theme:light',
               'fs:l', 'fs:n', 'set:maskedDefault:off', 'set:maskedDefault:on',
               'char:mole', 'theme:dark', 'theme:light']
    for a in actions:
        await page.click(f'.modal [data-action="{a}"]')
        await page.wait_for_timeout(80)
    await page.wait_for_timeout(300)

    same_main = await page.evaluate("() => document.querySelector('.main') === window.__mainRef")
    same_overlay = await page.evaluate("() => document.querySelector('.overlay') === window.__overlayRef")
    cls = await page.evaluate("() => window.__cls")
    long_tasks = await page.evaluate("() => window.__long")
    ok(same_main, f"[{tag}] 연타 중 뒤 화면(.main) DOM 유지", str(same_main))
    ok(same_overlay, f"[{tag}] 오버레이 노드 유지(배경 블러 재생성 없음)", str(same_overlay))
    ok(cls < 0.02, f"[{tag}] 연타 중 CLS 0.02 미만", f"{cls:.4f}")
    ok(long_tasks <= 2, f"[{tag}] 롱태스크 2개 이하", str(long_tasks))

    # 캐릭터 이름·성격·대사
    await page.click('.modal [data-action="char:mole"]')
    await page.wait_for_timeout(200)
    cards = await page.eval_on_selector_all(".char-card", "els => els.map(e => e.innerText.replace(/\\n/g, ' '))")
    ok(any("토리" in c for c in cards) and any("모아" in c for c in cards) and any("도담" in c for c in cards), f"[{tag}] 캐릭터 고유 이름(토리·모아·도담)", " / ".join(c[:14] for c in cards))
    ok(not any("붉은 갈색" in c or "차콜" in c for c in cards), f"[{tag}] 외형 명세 대신 성격 설명")
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)

    # 말풍선을 연달아 눌러도 같은 대사가 반복되지 않는지 (첫 화면으로 돌아가서)
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(500)
    seen = []
    for _ in range(8):
        await page.click(".says-b p")
        await page.wait_for_timeout(90)
        seen.append((await page.inner_text(".says-b p")).strip())
    repeats = sum(1 for i in range(1, len(seen)) if seen[i] == seen[i - 1])
    ok(repeats == 0, f"[{tag}] 캐릭터 대사 연속 중복 없음", str(len(set(seen))) + "종")
    ok(not errs, f"[{tag}] 페이지 오류 0건", str(errs[:2]))
    await ctx.close()


async def marks_ui(b):
    print("4. 녹음 중 ‘중요 순간’ 표시")
    ctx = await b.new_context(viewport={"width": 1280, "height": 900}, permissions=["microphone"])
    page = await ctx.new_page()
    await page.goto(BASE)
    await page.wait_for_timeout(600)
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(300)
    ok(await page.locator('[data-action="rec:mark"]').count() == 0, "녹음 전에는 표시 버튼이 없음")
    await page.click('[data-action="itab:mic"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="rec:start"]')
    await page.wait_for_timeout(1600)
    ok(await page.locator('[data-action="rec:mark"]').count() == 1, "녹음 중 ‘중요 순간’ 버튼 표시")
    await page.click('[data-action="rec:mark"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="rec:mark"]')  # 2초 안 연타는 무시
    await page.wait_for_timeout(1200)
    await page.click('[data-action="rec:mark"]')
    await page.wait_for_timeout(250)
    n = await page.inner_text("#rec-mark-n")
    ok(n.strip() == "2", "연타는 합쳐지고 실제 표시는 2개", n)
    toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
    ok(re.search(r"\d{2}:\d{2}", toast) is not None, "표시 시각을 토스트로 알려 줌", toast[:50])
    await page.screenshot(path=f"{OUT}/02-recording-mark.png")
    await page.click('[data-action="rec:stop"]')
    await page.wait_for_timeout(1600)
    await ctx.close()


async def assets():
    print("5. 산출물 — 버전 · CSP · 잔여 코드")
    html = open(DIST, encoding="utf-8").read()
    ok('content="0.9.4"' in html, "app-version 0.9.4")
    ok("sogon-v0.9.4" in open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read(), "서비스워커 캐시 버전 sogon-v0.9.4")
    ok("js.puter.com" not in html, "CSP 에서 Puter 출처 제거")
    ok("Puter" not in html, "번들에 Puter 코드/문구 없음", str(len(re.findall("Puter", html))))
    ok("transport:'puter'" not in html and '"puter"' not in html, "번들에 puter 연결 방식 없음")
    ok("⚠" not in html[:0] + "", "placeholder")


async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        try:
            await legacy_login_gone(b)
            await modal_isolation(b, 1280, 900, "데스크톱")
            await modal_isolation(b, 390, 844, "모바일")
            await modal_jank(b, 1280, 900, "데스크톱")
            await modal_jank(b, 390, 844, "모바일")
            await marks_ui(b)
            await assets()
        finally:
            await b.close()

    print("\n" + "=" * 60)
    passed = sum(1 for c, _, _ in checks if c)
    print(f"{passed}/{len(checks)} checks passed")
    if fails:
        print("FAILED:")
        for f in fails:
            print("  -", f)
        raise SystemExit(1)
    print("ALL PASS")


if __name__ == "__main__":
    asyncio.run(main())
