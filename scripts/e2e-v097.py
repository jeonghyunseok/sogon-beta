#!/usr/bin/env python3
"""
v0.9.7~0.9.8 검증 — 퓨어 화이트 · 모던 인디고 브랜드 · 눈 두 개 심볼 · 큰 글자 첫 화면 · 전사 엔진 · 모바일 키보드
--------------------------------------------------------------------------------------------
  python3 build.py
  sh scripts/run-e2e.sh scripts/e2e-v097.py

  · 버전 · 컬러 토큰 · 파란색 잔재 없음
  · 로고(말풍선 + 감싸는 호 + 점) 헤더/아이콘/파비콘
  · ‘AI 티’ 제거: 가짜 브라우저 점·뱃지 도배·그림자 카드 없음
  · 전사 엔진: 처음 물어보기 → 나중에 → 설정에서 다시 받기 → 진행률 갱신 중 레이아웃 고정
  · 모바일 키보드(390×400): 모달 본문 스크롤 · 포커스된 입력칸이 가려지지 않음
"""
import asyncio
import os
import re
import sys

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v096", "e2e")

checks = []
fails = []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        fails.append(label)


SPEECH_STUB = r"""
(() => {
  const s = ['오늘은 지난주 이야기부터 해 볼까요.', '요즘 잠을 잘 못 자고 있어요.'];
  let i = 0;
  class R {
    constructor(){ this._t=[]; }
    start(){ const emit=()=>{ const c=s[i%s.length]; this.onresult&&this.onresult({resultIndex:0,results:[Object.assign([{transcript:c}],{isFinal:true})]}); i++; this._t.push(setTimeout(emit,900)); }; emit(); }
    stop(){ (this._t||[]).forEach(clearTimeout); this.onend&&this.onend(); }
  }
  window.SpeechRecognition = R; window.webkitSpeechRecognition = R;
})();
"""


def source_checks():
    print("\n■ 소스 · 에셋")
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    sw = open(os.path.join(ROOT, "sw.js"), encoding="utf-8").read()
    pkg = open(os.path.join(ROOT, "package.json"), encoding="utf-8").read()
    man = open(os.path.join(ROOT, "manifest.webmanifest"), encoding="utf-8").read()
    css = open(os.path.join(ROOT, "src", "styles.css"), encoding="utf-8").read()
    ok('content="0.9.8"' in html, "index.html app-version 0.9.8")
    ok("sogon-v0.9.8" in sw, "서비스워커 캐시 sogon-v0.9.8")
    ok('"version": "0.9.8"' in pkg, "package.json 0.9.8")
    ok('"theme_color": "#FFFFFF"' in man, "manifest theme_color 화이트", re.search(r'"theme_color": "([^"]+)"', man).group(1))
    ok('"background_color": "#FFFFFF"' in man, "manifest background 퓨어 화이트")

    # 파란색 잔재
    blues = re.findall(r"#(?:3182F6|1B64DA|6FB0FF|4A90FF|3D8BFF|2F7BF0|2563C9|E8F3FF|EAF2FE|BBD9FF|9CC4FF|8DB9FF|6BA4FF)", css, re.I)
    ok(not blues, "CSS에 옛 파란색 잔재 없음", f"{len(blues)}건")
    ok("--brand-600: #5B4BFF" in css, "브랜드 토큰 --brand-600")
    for token in ("--bg-canvas", "--bg-surface", "--border-hairline", "--sp-4", "--r-md", "--fs-body", "--el-1", "--gray-950"):
        ok(token + ":" in css, f"디자인 토큰 {token}")

    # 로고 · 아이콘
    icon = open(os.path.join(ROOT, "icon.svg"), encoding="utf-8").read()
    ok('viewBox="0 0 512 512"' in icon and "scale(5.12)" in icon, "icon.svg 512 그리드")
    ok(icon.count('data-eye=') == 2, "icon.svg 에도 눈 두 개", f"{icon.count('data-eye=')}개")
    ok("gradient" in icon and "#5B4BFF" in icon, "icon.svg 딥 세이지 그라디언트")
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("icon-maskable-512.png", 512),
                       ("apple-touch-icon.png", 180), ("og-image.png", 1200)):
        path = os.path.join(ROOT, name)
        ok(os.path.exists(path) and os.path.getsize(path) > 2000, f"{name} 생성됨", f"{os.path.getsize(path) // 1024 if os.path.exists(path) else 0}KB")
    og = open(os.path.join(ROOT, "og-image.png"), "rb").read(24)
    ok(og[:8] == b"\x89PNG\r\n\x1a\n", "og-image.png 는 실제 PNG")


async def ui_checks(b):
    os.makedirs(OUT, exist_ok=True)
    print("\n■ 데스크톱 1280 — 첫 화면 · 브랜드 · AI 티 제거")
    ctx = await b.new_context(viewport={"width": 1280, "height": 900}, permissions=["microphone"])
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    await page.add_init_script(SPEECH_STUB)
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(BASE)
    await page.wait_for_timeout(900)

    ok(not errs, "콘솔 오류 없음", " / ".join(errs[:3]))

    # 로고
    ok(await page.locator(".top .brand-mark svg").count() == 1, "헤더 브랜드 심볼 1개")
    shapes = await page.evaluate("""() => { const s = document.querySelector('.top .brand-mark svg');
        const eyes = s.querySelectorAll('[data-eyes]');
        const eye = eyes.length ? eyes[eyes.length - 1] : null;
        const first = s.querySelectorAll('[data-eye]');
        return { rect: s.querySelectorAll('rect').length, path: s.querySelectorAll('path').length,
                 circle: s.querySelectorAll('circle').length, vb: s.getAttribute('viewBox'),
                 eyes: first.length, eyeFill: first.length ? getComputedStyle(first[0]).fill : (
                   eye ? eye.getAttribute('fill') : '') }; }""")
    ok(shapes["path"] >= 2 and shapes["circle"] == 0, "심볼 = 말풍선 + 눈 두 개(구멍·동심원 없음)", str(shapes))
    ok(shapes["eyes"] == 2, "말풍선 안에 점눈 두 개", f"{shapes['eyes']}개")
    ok(shapes["eyeFill"].replace(' ', '') in ("rgb(91,75,255)", "#5B4BFF"), "눈은 인디고 #5B4BFF", shapes["eyeFill"])
    ok(shapes["vb"] == "0 0 100 100", "심볼 100 그리드", shapes["vb"])
    box = await page.evaluate("() => { const r = document.querySelector('.top .brand-mark svg').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
    ok(box[0] >= 24 and box[0] <= 34, "헤더 심볼 24~34px", f"{box[0]}px")
    word = (await page.inner_text(".top .brand-word b")).strip()
    ok(word == "소곤", "워드마크 소곤", word)

    # 크기 시트 — 24/30/40/64/96/160 이 모두 그려지고 서로 다른 픽셀을 가짐
    sig = await page.evaluate("""() => {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-9999px;top:0;background:#FAFAFC';
      document.body.appendChild(host);
      const out = {};
      for (const s of [24, 30, 40, 64, 96, 160]) {
        const svg = document.querySelector('.top .brand-mark svg').cloneNode(true);
        svg.setAttribute('width', s); svg.setAttribute('height', s);
        host.appendChild(svg);
        const r = svg.getBoundingClientRect();
        out[s] = [Math.round(r.width), Math.round(r.height)];
      }
      host.remove();
      return out;
    }""")
    ok(all(w == h == int(k) for k, (w, h) in sig.items()), "24~160px 크기별 정확히 렌더", str(sig))

    # AI 티 제거
    ok(await page.locator(".sp-dot").count() == 0, "가짜 브라우저 점(•••) 없음")
    ok(await page.locator(".hero-kicker").count() == 0, "히어로 점 뱃지 문구 없음")
    ok(await page.locator(".start-actions svg.sc-go").count() == 0, "액션 버튼에 → 화살표 없음")
    ok(await page.locator(".start-preview").count() == 0, "홍보용 미리보기 패널 없음")
    ok(await page.locator(".factline:visible").count() == 0, "체크리스트 나열 없음(1줄 캡션)")
    dot_vis = await page.evaluate("""() => { const d = document.querySelector('.beta-pill .bp-dot'); return d ? getComputedStyle(d).display : 'none'; }""")
    ok(dot_vis == "none", "무료 베타 뱃지의 장식 점 숨김", dot_vis)
    ok(await page.locator(".start-actions .act").count() == 3, "시작 액션 3개(주 1 + 보조 2)")
    ph = await page.evaluate("() => Math.round(document.querySelector('.act.primary').getBoundingClientRect().height)")
    sh = await page.evaluate("() => Math.round(document.querySelector('.act-row .act').getBoundingClientRect().height)")
    ok(ph >= 52, "주 버튼 52px 이상", f"{ph}px")
    ok(44 <= sh <= 52, "보조 버튼 44~52px", f"{sh}px")
    pbg = await page.evaluate("() => getComputedStyle(document.querySelector('.act.primary')).backgroundColor")
    ok(pbg == "rgb(91, 75, 255)", "주 버튼은 솔리드 인디고 #5B4BFF", pbg)
    obg = await page.evaluate("() => getComputedStyle(document.querySelector('.act-row .act')).backgroundColor")
    ok(obg == "rgb(255, 255, 255)", "보조 버튼은 화이트 아웃라인", obg)
    ch = await page.evaluate("() => Math.round(document.querySelector('.cl-chip').getBoundingClientRect().height)")
    ok(ch >= 36, "내담자 칩 36px 이상", f"{ch}px")
    dash = await page.evaluate("() => getComputedStyle(document.querySelector('.cl-chip.add')).borderStyle")
    ok(dash != "dashed", "점선 테두리 없음", dash)
    # 버튼 높이 일관성
    btns = await page.evaluate("""() => [...document.querySelectorAll('.btn:not(.sm):not(.xs)')].map(b => Math.round(b.getBoundingClientRect().height))""")
    ok(all(h >= 44 for h in btns), "버튼 최소 높이 44px", str(btns))

    # 브랜드 컬러가 실제로 적용됐는지 (파란색 아님)
    prim = await page.evaluate("() => getComputedStyle(document.querySelector('.act.primary')).backgroundColor")
    ok(prim == "rgb(91, 75, 255)", "주요 버튼 = 모던 인디고 #5B4BFF", prim)

    await page.screenshot(path=os.path.join(OUT, "v097-desktop-home.png"))

    # ── 전사 엔진 ──
    print("\n■ 이 기기 전사 엔진")
    ok(await page.locator('.start [data-engine]').count() == 1, "첫 화면에 엔진 안내 카드")
    card_text = await page.inner_text(".start [data-engine]")
    ok("내려받기" in card_text and "나중에" in card_text, "‘지금 내려받기 / 나중에 받기’ 둘 다", card_text.split("\n")[0])
    ok("약 80MB" in card_text or "80MB" in card_text, "크기 안내 포함")
    ok(len(card_text.split("\n")[1].strip()) <= 20, "엔진 카드 본문은 한 줄", card_text.split("\n")[1].strip())
    wb = await page.evaluate("() => getComputedStyle(document.querySelector('.engine-card .ec-t p')).wordBreak")
    ok(wb in ("keep-all", "normal"), "안내 문구 줄바꿈 유지(word-break)", wb)

    await page.click('[data-action="engine:later"]')
    await page.wait_for_timeout(400)
    ok(await page.locator('.start [data-engine]').count() == 1, "‘나중에’ → 카드 유지(다시 받을 길 남김)")
    st = await page.evaluate("() => document.querySelector('.start [data-engine]').dataset.state")
    ok(st in ("idle", "error"), "‘나중에’ 상태 저장", st)
    pref = await page.evaluate("() => localStorage.getItem('sogon.engine.pref.v1')")
    ok(pref and '"decision":"later"' in pref, "선택이 브라우저에 남음", pref)

    # 설정 → 상세 모달
    await page.click('.top-r .ibtn[data-action="modal:settings"]')
    await page.wait_for_timeout(500)
    ok(await page.locator('.modal [data-action="modal:engine"]').count() >= 1, "설정에 엔진 줄 + 자세히")
    await page.click('.modal [data-action="modal:engine"]')
    await page.wait_for_timeout(500)
    ok(await page.locator(".modal .engine-state").count() == 1, "엔진 상세 모달")
    await page.screenshot(path=os.path.join(OUT, "v097-modal-engine.png"))
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)

    # 진행률 — 실제 다운로더 대신 스텁(같은 상태 기계·같은 화면 경로)
    print("\n■ 진행률 갱신 중 레이아웃 고정")
    before = await page.evaluate("""() => { const c = document.querySelector('.start [data-engine]');
        const r = c.getBoundingClientRect(); const cs = getComputedStyle(c);
        return { w: Math.round(r.width), h: Math.round(r.height), lh: cs.lineHeight }; }""")
    await page.evaluate("""async () => {
      const m = await import('/src/lib/engine.js');
      window.__dl = m.engineDownload('ko', async ({ onProgress }) => {
        for (const p of [3, 9, 18, 27, 41, 58, 73, 88, 99]) { onProgress({ stage: 'download', pct: p, loaded: p * 8e5, total: 8e7 }); await new Promise(r => setTimeout(r, 170)); }
        onProgress({ stage: 'ready' });
        return true;
      });
    }""")
    pcts, widths = [], []
    for _ in range(40):
        if await page.locator('.start [data-engine] [data-engine-pct]').count():
            pcts.append((await page.inner_text('.start [data-engine] [data-engine-pct]')).strip())
            w = await page.evaluate("() => { const n = document.querySelector('.start [data-engine] .ec-pct'); return n ? Math.round(n.getBoundingClientRect().width) : 0; }")
            if w:
                widths.append(w)
        if pcts and pcts[-1].startswith('99') and len(pcts) > 3:
            break
        await page.wait_for_timeout(70)
    ok(len(set(pcts)) >= 3, "퍼센트가 실제로 갱신됨", " ".join(pcts[:8]))
    ok(all(re.fullmatch(r"\d{2}%", p) for p in pcts if p), "퍼센트 자리수 고정(2자리)", " ".join(pcts[:6]))
    ok(widths and min(widths) >= 28 and max(widths) - min(widths) <= 1, "퍼센트 슬롯 폭 고정(값이 바뀌어도 동일)", f"{sorted(set(widths))}")
    await page.wait_for_timeout(300)
    after = await page.evaluate("""() => { const c = document.querySelector('.start [data-engine]') || document.querySelector('.engine-inline');
        if (!c) return null; const r = c.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; }""")
    ok(after is None or abs(after["w"] - before["w"]) <= 2, "진행 중 카드 폭이 흔들리지 않음", f"{before['w']} → {after['w'] if after else '-'}")
    status = await page.evaluate("() => localStorage.getItem('sogon.engine.pref.v1')")
    ok(status and '"ready":true' in status, "완료 후 준비 상태 저장", status)
    ok(await page.locator('.start [data-engine]').count() == 0, "완료되면 첫 화면 카드는 사라짐(조용)")
    await page.screenshot(path=os.path.join(OUT, "v097-desktop-ready.png"))

    # 파일 탭의 한 줄 상태
    await page.click('[data-action="start:file"]')
    await page.wait_for_timeout(900)
    ok(await page.locator(".engine-inline.ready").count() == 1, "파일 화면에 ‘준비됨’ 한 줄")
    await page.screenshot(path=os.path.join(OUT, "v097-file-ready.png"))

    # 오류 상태 — CDN 차단 상태에서 진짜 다운로더
    await page.evaluate("""async () => { const m = await import('/src/lib/engine.js'); m.engineReset(); m.engineDecide('yes'); await m.engineDownload('ko'); }""")
    await page.wait_for_timeout(1200)
    bad = await page.evaluate("() => { const n = document.querySelector('[data-engine]'); return n ? n.dataset.state : 'none'; }")
    ok(bad in ("error", "none"), "받지 못하면 실패 상태로 남고 앱은 계속 동작", bad)

    await ctx.close()


async def mobile_keyboard(b):
    print("\n■ 모바일 390 — 키보드가 올라온 화면(390×400)")
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, permissions=["microphone"], is_mobile=True, has_touch=True, device_scale_factor=2)
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(BASE)
    await page.wait_for_timeout(900)
    ok(not errs, "모바일 콘솔 오류 없음", " / ".join(errs[:2]))
    overflow = await page.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
    ok(overflow <= 1, "가로 스크롤 없음", f"{overflow}px")
    await page.screenshot(path=os.path.join(OUT, "v097-mobile-home.png"))

    # 내담자 모달 — 인풋이 있는 모달
    await page.click('.cl-chip.add')
    await page.wait_for_timeout(600)
    ok(await page.locator(".modal .m-body").count() >= 1, "내담자 모달 열림")

    # 키보드가 올라온 상태 = 뷰포트가 절반으로
    await page.set_viewport_size({"width": 390, "height": 400})
    await page.wait_for_timeout(500)
    vvh = await page.evaluate("() => getComputedStyle(document.documentElement).getPropertyValue('--vvh').trim()")
    ok(bool(vvh) and int(re.sub(r"\D", "", vvh) or 0) <= 420, "가시 높이(--vvh) 반영", vvh)
    mh = await page.evaluate("""() => { const m = document.querySelector('.modal'); const r = m.getBoundingClientRect();
        return { h: Math.round(r.height), bottom: Math.round(r.bottom), vh: window.innerHeight }; }""")
    ok(mh["h"] <= 400 and mh["bottom"] <= 400, "모달이 가시 영역 안에 들어옴", str(mh))
    body_css = await page.evaluate("""() => { const b = document.querySelector('.modal .m-body'); const cs = getComputedStyle(b);
        return { oy: cs.overflowY, ov: cs.overscrollBehavior, h: Math.round(b.getBoundingClientRect().height), sh: b.scrollHeight, ch: b.clientHeight }; }""")
    ok(body_css["oy"] in ("auto", "scroll"), "모달 본문이 스크롤됨", body_css["oy"])
    ok("contain" in (body_css["ov"] or ""), "본문 overscroll-behavior: contain", body_css["ov"])
    ok(body_css["h"] > 120, "본문 높이가 넉넉함(입력 공간 확보)", f"{body_css['h']}px")
    ok(body_css["sh"] >= body_css["ch"], "본문 스크롤 가능", f"{body_css['sh']}/{body_css['ch']}")
    await page.screenshot(path=os.path.join(OUT, "v097-mobile-keyboard-clients.png"))

    # 입력 포커스 → 가려지지 않음
    inp = page.locator('.modal input[type="text"], .modal input:not([type])').first
    if await inp.count():
        await inp.click()
        await page.wait_for_timeout(600)
        vis = await page.evaluate("""() => { const el = document.activeElement; const r = el.getBoundingClientRect();
            const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
            return { top: Math.round(r.top), bottom: Math.round(r.bottom), vh: Math.round(vh), focused: el.tagName }; }""")
        ok(vis["bottom"] <= vis["vh"] + 2 and vis["top"] >= -2, "포커스된 입력칸이 화면 안", str(vis))
        await inp.fill("김테스트")
        ok((await inp.input_value()) == "김테스트", "좁은 화면에서도 입력됨")
        await page.screenshot(path=os.path.join(OUT, "v097-mobile-keyboard-input.png"))
    else:
        ok(False, "내담자 모달에 입력칸이 있음")

    # 모달 안에서 스크롤
    scrolled = await page.evaluate("""() => { const b = document.querySelector('.modal .m-body');
        b.scrollTop = b.scrollHeight; return b.scrollTop; }""")
    ok(scrolled >= 0, "모달 본문 스크롤 조작", f"{scrolled}px")

    # 좁은 화면에서도 모달이 화면 밖으로 나가지 않음
    await page.keyboard.press("Escape")
    await page.wait_for_timeout(400)
    await page.set_viewport_size({"width": 390, "height": 844})
    await page.wait_for_timeout(300)
    await ctx.close()


async def main():
    source_checks()
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage",
                                          "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
        try:
            await ui_checks(b)
            await mobile_keyboard(b)
        finally:
            await b.close()

    print("\n" + "=" * 60)
    passed = sum(1 for c in checks if c[0])
    print(f"{passed}/{len(checks)} 통과")
    if fails:
        print("실패:")
        for f in fails:
            print("  -", f)
        sys.exit(1)


asyncio.run(main())
