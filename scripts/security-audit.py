#!/usr/bin/env python3
"""보안 5회전 자동 검증 — 공개 저장소 배포를 전제로 한 공격 페이로드 점검

  python3 build.py && (python3 -m http.server 8799 &)
  python3 scripts/security-audit.py

매 회전마다 다음 다섯 묶음을 실제 브라우저에서 실행합니다.
  1) 시크릿·개인정보·내부 경로 0건 + CSP 해시 무결성
  2) XSS / HTML 인젝션 (커스텀 사전 · 인라인 편집 · 파일명 · 테마 제목)
  3) CSV 수식 인젝션 + Word/Markdown 이스케이프
  4) JSON 프로토타입 오염 (설정 · LLM 응답 · API 경계)
  5) 암호화(IV 재사용 없음) · PIN · Panic Wipe + 서버 프록시 규칙
"""
import asyncio
import base64
import hashlib
import json
import os
import re
import sys

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/dist/index.html"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, "dist", "index.html")
ROUNDS = 5

XSS = [
    '<script>window.__xss=1</script>',
    '<img src=x onerror="window.__xss=1">',
    '<svg onload="window.__xss=1"></svg>',
    '<iframe src="javascript:window.__xss=1"></iframe>',
    '\"><img src=x onerror=window.__xss=1>',
]
CSV = ['=1+1', '+1+1', '-1+1', '@SUM(1,1)', '=CMD|\'/C calc\'!A0']

checks, vulns = [], []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label))
    print(("    PASS " if cond else "    FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        vulns.append(label)


def scan_files():
    """배포 대상에서 시크릿·연락처·내부 경로를 찾습니다."""
    roots = [os.path.join(ROOT, "..", "sogon-free-beta")]
    base = roots[0] if os.path.isdir(roots[0]) else ROOT
    skip_dirs = {"shots", "shots-v092", "legacy-v1", ".probe", "dist", "node_modules", ".git", "__pycache__", "browser", "art-src"}
    files = []
    for d, dirs, names in os.walk(base):
        dirs[:] = [x for x in dirs if x not in skip_dirs]
        for n in names:
            if n.endswith((".png", ".jpg", ".jpeg", ".zip", ".pyc", ".m4a", ".webm")):
                continue
            if n in ("security-audit.py",):
                continue
            files.append(os.path.join(d, n))

    text = {}
    for f in files:
        try:
            text[f] = open(f, encoding="utf-8", errors="ignore").read()
        except Exception:
            pass

    # 허용된(가상) 샘플 전화번호
    allowed_numbers = set()
    for f, s in text.items():
        if "samples" in f or os.sep + "scripts" + os.sep in f:
            allowed_numbers.update(re.findall(r"01[016789][-\s]?\d{3,4}[-\s]?\d{4}", s))
    allowed_numbers = {re.sub(r"\D", "", n) for n in allowed_numbers}

    secrets = []
    patterns = [
        r"sk-[A-Za-z0-9]{20,}",
        r"AKIA[0-9A-Z]{16}",
        r"ghp_[A-Za-z0-9]{20,}",
        r"xox[baprs]-[A-Za-z0-9-]{10,}",
        r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
        r"(?i)(api[_-]?key|secret|password)\s*[:=]\s*['\"][A-Za-z0-9_\-]{12,}['\"]",
    ]
    phones, mails, paths = [], [], []
    for f, s in text.items():
        for pat in patterns:
            for m in re.finditer(pat, s):
                secrets.append((os.path.relpath(f, base), m.group(0)[:24]))
        for m in re.finditer(r"01[016789][-\s]?\d{3,4}[-\s]?\d{4}", s):
            if re.sub(r"\D", "", m.group(0)) not in allowed_numbers:
                phones.append((os.path.relpath(f, base), m.group(0)))
        for m in re.finditer(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", s):
            mail = m.group(0)
            # 문의 수신용 운영 메일 1개는 공개 배포에 포함합니다(사업용 주소).
            allowed_mails = {"jhs92043@gmail.com"}
            if not mail.endswith("@example.com") and "noreply" not in mail and mail not in allowed_mails:
                mails.append((os.path.relpath(f, base), mail))
        for m in re.finditer(r"(/workspace/|/Users/[A-Za-z]|C:\\\\Users\\\\)", s):
            paths.append((os.path.relpath(f, base), m.group(0)))
    return secrets, phones, mails, paths, files


def csp_check():
    html = open(DIST, encoding="utf-8").read()
    m = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)"', html)
    if not m:
        return False, "CSP meta missing", {}
    csp = m.group(1)
    script_hashes = set(re.findall(r"'(sha256-[A-Za-z0-9+/=]+)'", csp.split("style-src")[0]))
    style_hashes = set(re.findall(r"'(sha256-[A-Za-z0-9+/=]+)'", csp.split("style-src")[1].split(";")[0])) if "style-src" in csp else set()
    inline_scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, re.S)
    inline_styles = re.findall(r"<style[^>]*>(.*?)</style>", html, re.S)
    calc_scripts = {"sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() for s in inline_scripts}
    calc_styles = {"sha256-" + base64.b64encode(hashlib.sha256(s.encode()).digest()).decode() for s in inline_styles}
    good = (
        "object-src 'none'" in csp
        and "base-uri 'self'" in csp
        and "script-src" in csp
        and "'unsafe-inline'" not in csp.split("style-src")[0]
        and calc_scripts.issubset(script_hashes)
        and calc_styles.issubset(style_hashes)
    )
    return good, "CSP hashed and strict" if good else "CSP weak or hash mismatch", {"csp": csp[:120], "scripts": len(calc_scripts)}


async def reset(page):
    await page.evaluate("() => { try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} }")
    await page.reload()
    await page.wait_for_timeout(500)
    await page.evaluate("""() => {
      const k = 'mg.v2.settings';
      localStorage.setItem(k, JSON.stringify({ transport: 'byok', theme: 'light', character: 'sparrow', mode: 'counseling', maskedDefault: true, numberingDefault: true, lang: 'ko', noteFormat: { ko: 'soap', en: 'soap' } }));
    }""")
    await page.reload()
    await page.wait_for_timeout(500)


async def run_round(page, i):
    print(f"\n  ── 회전 {i + 1}/{ROUNDS}")
    payload = XSS[i % len(XSS)]
    csv_payload = CSV[i % len(CSV)]
    dialog_hit = []

    async def on_dialog(d):
        dialog_hit.append(d.message)
        await d.dismiss()

    page.on("dialog", lambda d: asyncio.create_task(on_dialog(d)))

    # 2) XSS — 커스텀 사전
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(600)
    await page.click('[data-action="modal:pii"]')
    await page.wait_for_timeout(300)
    await page.fill("#pii-term", payload)
    await page.fill("#pii-label", payload)
    await page.click('[data-action="pii:add"]')
    await page.wait_for_timeout(300)
    list_html = await page.inner_html(".pii-list")
    ok("<script>" not in list_html and "<img src=x" not in list_html.lower() and "<iframe" not in list_html.lower(),
       "custom dictionary escapes HTML", payload[:32])
    if await page.locator(".overlay").count():
        await page.locator(".overlay").first.click(position={"x": 4, "y": 4})
        await page.wait_for_timeout(200)

    # 2) XSS — 인라인 편집
    t = page.locator(".turn.c .turn-txt").first
    await t.click()
    await page.wait_for_timeout(120)
    await page.keyboard.press("End")
    await page.keyboard.type(" " + payload)
    await page.click(".sess-head h1")
    await page.wait_for_timeout(400)
    ok(not await page.evaluate("typeof window.__xss !== 'undefined'"), "inline edit payload does not execute")
    ok("<script>window.__xss" not in (await page.inner_html("#doc-verbatim")), "inline payload escaped in DOM")

    # 3) Word 이스케이프
    await page.click('[data-action="modal:export"]')
    await page.wait_for_timeout(200)
    async with page.expect_download() as dl2:
        await page.click('[data-action="export:doc"]')
    d2 = await dl2.value
    doc = open(await d2.path(), encoding="utf-8", errors="replace").read()
    ok("<script>window.__xss" not in doc and "<img src=x" not in doc and "<iframe" not in doc, "Word export escapes HTML")

    # 3) CSV 수식 인젝션 — 연구 모드 코딩표
    await page.click('[data-action="new"]')
    await page.wait_for_timeout(300)
    await page.click('[data-action="modal:modes"]')
    await page.wait_for_timeout(220)
    await page.click('[data-action="mode:research"]')
    await page.wait_for_timeout(400)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(650)
    t2 = page.locator(".turn.c .turn-txt").first
    await t2.click()
    await page.wait_for_timeout(130)
    await page.keyboard.press("Control+a")
    await page.keyboard.type(csv_payload)
    await page.click(".sess-head h1")
    await page.wait_for_timeout(400)
    await page.click('[data-action="modal:export"]')
    await page.wait_for_timeout(200)
    async with page.expect_download() as dl:
        await page.click('[data-action="export:csv"]')
    d = await dl.value
    raw = open(await d.path(), encoding="utf-8-sig", errors="replace").read()
    dangerous = [ln for ln in raw.splitlines()[1:] if re.search(r'(^|,)"?[=+\-@\t]', ln)]
    ok(not dangerous, "CSV cells cannot start a formula", str(dangerous[:1])[:90])
    ok("'" in raw, "CSV neutralises the formula with an apostrophe")

    # 3) Markdown 이스케이프
    await page.click('[data-action="modal:export"]')
    await page.wait_for_timeout(200)
    async with page.expect_download() as dl3:
        await page.click('[data-action="export:md"]')
    d3 = await dl3.value
    md = open(await d3.path(), encoding="utf-8", errors="replace").read()
    ok("<script>" not in md and "<img src=x" not in md, "Markdown export does not carry live HTML")

    # 4) 프로토타입 오염 — 설정
    await page.evaluate("""() => {
      localStorage.setItem('mg.v2.settings', '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}},"lang":"ko","transport":"byok"}');
    }""")
    await page.reload()
    await page.wait_for_timeout(500)
    polluted = await page.evaluate("() => ({a: ({}).polluted === undefined ? 0 : 1, b: Object.prototype.polluted === undefined ? 0 : 1})")
    ok(polluted["a"] == 0 and polluted["b"] == 0, "settings JSON cannot pollute Object.prototype", str(polluted))

    # 4) 프로토타입 오염 — API 경계
    api = await page.evaluate("""async () => {
      window.process = { env: { OPENAI_API_KEY: 'sk-test', ALLOWED_MODELS: 'gpt-4o-mini' } };
      const m = await import('/api/chat/completions.js');
      const res = await m.POST(new Request('http://x/api/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}},"model":"evil-model","messages":[{"role":"user","content":"hi"}]}',
      }));
      const body = await res.json();
      return { status: res.status, code: body.code, poll: ({}).polluted === undefined ? 0 : 1 };
    }""")
    ok(api["status"] == 400 and api["code"] == "model_not_allowed", "API rejects a non-whitelisted model", str(api))
    ok(api["poll"] == 0, "API body cannot pollute prototypes", str(api))

    # 5) 암호화 IV · PIN · wipe — 상담 모드 샘플로 고정
    if await page.locator('.overlay').count():
        await page.locator('.overlay').first.click(position={'x': 4, 'y': 4})
        await page.wait_for_timeout(200)
    if await page.locator('[data-action="new"]').count():
        await page.click('[data-action="new"]')
        await page.wait_for_timeout(300)
    if not await page.locator('[data-action="start:sample"]').count():
        await page.click('[data-action="modal:modes"]')
        await page.wait_for_timeout(200)
        await page.click('[data-action="mode:counseling"]')
        await page.wait_for_timeout(350)
    await page.click('[data-action="start:sample"]')
    await page.wait_for_timeout(800)
    env1 = await page.evaluate("JSON.parse(sessionStorage.getItem('mg.v3.enc.draft')||'{\"iv\":\"\"}').iv")
    et = page.locator('.turn.c .turn-txt').first
    await et.click()
    await page.wait_for_timeout(120)
    await page.keyboard.press('End')
    await page.keyboard.type(' 확인.')
    await page.click('.sess-head h1')
    await page.wait_for_timeout(500)
    env2 = await page.evaluate("JSON.parse(sessionStorage.getItem('mg.v3.enc.draft')||'{\"iv\":\"\"}').iv")
    ok(env1 and env1 != env2, "fresh 12-byte IV on each save", f"{env1[:6]} vs {env2[:6]}")
    await page.click('[data-action="modal:security"]')
    await page.wait_for_timeout(250)
    await page.fill("#pin-a", "1234")
    await page.fill("#pin-b", "1234")
    await page.click('[data-action="pin:set"]')
    await page.wait_for_timeout(600)
    if await page.locator(".modal [data-action=\"modal:close\"]").count():
        await page.click('.modal [data-action="modal:close"]')
    elif await page.locator(".overlay").count():
        await page.locator(".overlay").first.click(position={"x": 4, "y": 4})
    await page.wait_for_timeout(250)
    await page.click('.secbar [data-action="lock"]')
    await page.wait_for_timeout(300)
    ok(await page.locator(".lock").count() == 1, "PIN lock blocks the session DOM")
    for k in ["9", "9", "9", "9"]:
        await page.click(f'[data-action="pin:key:{k}"]')
        await page.wait_for_timeout(50)
    await page.wait_for_timeout(300)
    ok(await page.locator(".lock").count() == 1, "wrong PIN keeps it locked")
    for k in ["1", "2", "3", "4"]:
        await page.click(f'[data-action="pin:key:{k}"]')
        await page.wait_for_timeout(50)
    await page.wait_for_timeout(500)
    ok(await page.locator(".lock").count() == 0, "correct PIN unlocks")
    await page.click('[data-action="modal:security"]')
    await page.wait_for_timeout(250)
    await page.click('[data-action="panic"]')
    await page.wait_for_timeout(200)
    await page.click('[data-action="dialog:ok"]')
    await page.wait_for_timeout(600)
    left = await page.evaluate("""() => {
      const out = [];
      for (const s of [sessionStorage, localStorage]) for (const k of Object.keys(s)) if (k.startsWith('mg.')) out.push(k);
      return out;
    }""")
    ok(not [k for k in left if "draft" in k or "pii" in k or "apikey" in k or "pin" in k], "panic wipe leaves no session data", str(left)[:100])

    # 5) 서버 규칙 (정적)
    chat = open(os.path.join(ROOT, "api", "chat", "completions.js"), encoding="utf-8").read()
    audio = open(os.path.join(ROOT, "api", "audio", "transcriptions.js"), encoding="utf-8").read()
    ok("allow-origin': '*'" not in chat and "allow-origin': '*'" not in audio, "no wildcard CORS in API functions")
    ok("MAX_BODY" in chat and "MAX_MESSAGES" in chat and "ALLOWED" in chat, "chat body/message/model limits present")
    ok("EXTS" in audio and "STT_MODELS" in audio, "audio extension and model whitelists present")

    ok(not dialog_hit, "no alert/confirm executed by payloads", str(dialog_hit[:2]))


async def main():
    print("보안 5회전 감사 시작")
    secrets, phones, mails, paths, files = scan_files()
    print(f"· 스캔 파일 {len(files)}개")
    for i in range(ROUNDS):
        print(f"\n회전 {i + 1}/{ROUNDS}")
        ok(not secrets, "no API keys or tokens in deploy files", str(secrets[:2]))
        ok(not phones, "no real phone numbers outside fictional samples", str(phones[:2]))
        ok(not mails, "no personal email addresses", str(mails[:2]))
        ok(not paths, "no internal filesystem paths", str(paths[:2]))
        ok(not os.path.exists(os.path.join(ROOT, "..", "sogon-free-beta", ".env")), "no .env in the kit")
        good, msg, detail = csp_check()
        ok(good, msg, json.dumps(detail, ensure_ascii=False)[:140])

        async with async_playwright() as p:
            browser = await p.chromium.launch()
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
            page = await ctx.new_page()
            errors = []
            page.on("console", lambda m: errors.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(f"[pageerror] {e}"))
            await page.goto(BASE)
            await page.wait_for_timeout(500)
            await reset(page)
            await run_round(page, i)
            ok(not errors, "no console errors during attacks", json.dumps(errors, ensure_ascii=False)[:160])
            await browser.close()

    print(f"\n{'=' * 62}")
    print(f"{sum(1 for c in checks if c[0])}/{len(checks)} checks passed · {ROUNDS} rounds")
    if vulns:
        print(f"{len(vulns)} vulnerabilities:", json.dumps(vulns, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("0 vulnerabilities")


asyncio.run(main())
