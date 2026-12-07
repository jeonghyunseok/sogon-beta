#!/usr/bin/env python3
"""배포 패키지 검증 — kit 폴더 · zip · Vercel 함수 · 압축본 구조

  python3 scripts/e2e-package.py

검증 항목
  1) kit(projects/sogon-free-beta) 구성과 금지 폴더(shots/, legacy-v1/, dist/) 부재
  2) 설치형 앱(PWA): manifest·아이콘·서비스워커 응답과 등록
  3) Vercel 서버리스 함수 3개를 브라우저에서 실제로 import 해서 동작 확인(fetch 대역)
  4) vercel.json · supabase/schema.sql 의 내용 규칙
  5) 실행기(serve.py · start-mac.command · start-windows.bat) 와 zip 내용·권한
  6) 이모지 0개
"""

import asyncio
import json
import os
import re
import socket
import subprocess
import sys
import time
import zipfile

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECTS = os.path.dirname(ROOT)
KIT = os.path.join(PROJECTS, ".kit", "sogon-free-beta")
if not os.path.isdir(KIT):
    KIT = os.path.join(PROJECTS, "sogon-free-beta")
ZIP = os.path.join(PROJECTS, "sogon-free-beta-kit.zip")
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]")

errors, checks = [], []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        errors.append(label)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


async def main():
    port = free_port()
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", KIT],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    time.sleep(1.0)

    try:
        print("1. kit 구성")
        required = [
            "index.html", "manifest.webmanifest", "sw.js", "icon.svg", "icon-192.png",
            "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "robots.txt",
            "start-mac.command", "start-windows.bat", "serve.py", "vercel.json",
            "api/health.js", "api/audio/transcriptions.js", "api/chat/completions.js",
            "supabase/schema.sql", "LEGAL.md", "BETA-GUIDE.md", "package.json",
            "legal/privacy.ko.md", "src/services/puter.js", "build.py",
        ]
        missing = [p for p in required if not os.path.exists(os.path.join(KIT, p))]
        ok(not missing, "required files present", str(missing))
        forbidden = [d for d in ("shots", "legacy-v1", ".probe", "dist") if os.path.exists(os.path.join(KIT, d))]
        ok(not forbidden, "no dev-only folders", str(forbidden))
        sw = open(os.path.join(KIT, "sw.js"), encoding="utf-8").read()
        idx = open(os.path.join(KIT, "index.html"), encoding="utf-8").read()
        import re as _re
        swv = _re.search(r"sogon-v([0-9.]+)", sw)
        mtv = _re.search(r'name="app-version" content="([0-9.]+)"', idx)
        ok(swv and mtv and swv.group(1) == mtv.group(1), "sw cache version matches app-version meta", f"{swv and swv.group(1)} vs {mtv and mtv.group(1)}")
        pkg = json.load(open(os.path.join(KIT, "package.json"), encoding="utf-8"))
        ok(pkg.get("type") == "module", "kit package.json is ESM", pkg.get("type"))
        ok("scripts" not in pkg, "no build script for Vercel to run", str(pkg.get("scripts")))
        ok(os.access(os.path.join(KIT, "start-mac.command"), os.X_OK), "mac launcher is executable")

        print("2. 설치형 앱(PWA)")
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
            page = await ctx.new_page()
            cons = []
            page.on("console", lambda m: cons.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: cons.append(f"[pageerror] {e}"))
            await page.goto(f"{base}/index.html")
            await page.wait_for_timeout(700)

            mf = await page.evaluate("async () => { const r = await fetch('./manifest.webmanifest'); return r.ok ? await r.json() : null; }")
            ok(mf and mf.get("short_name") == "소곤", "manifest served with app name", str(mf and mf.describe if False else (mf or {}).get("short_name")))
            ok(mf and len(mf.get("icons", [])) == 4, "four icons declared", str(len((mf or {}).get("icons", []))))
            icons = await page.evaluate("""async () => {
                const list = ['./icon.svg','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./apple-touch-icon.png'];
                const out = {};
                for (const u of list) out[u] = (await fetch(u)).status;
                return out;
            }""")
            ok(all(v == 200 for v in icons.values()), "all icon files respond 200", str(icons))
            sw = await page.evaluate("async () => (await fetch('./sw.js')).status")
            ok(sw == 200, "service worker file served", str(sw))
            reg = await page.evaluate("async () => !!(await navigator.serviceWorker.getRegistration())")
            ok(reg, "service worker registers")
            ok(not any("js.puter.com" in c for c in cons), "no CDN errors on load", str(cons[:2]))

            print("3. Vercel 함수 (브라우저에서 import 해서 호출)")
            health = await page.evaluate("""async () => {
                window.process = { env: {} };
                const m = await import('/api/health.js');
                const res = await m.GET();
                return { status: res.status, body: await res.json() };
            }""")
            ok(health["status"] == 200 and health["body"]["ok"] is True, "GET /api/health ok")
            ok(health["body"]["hasKey"] is False, "health reports missing key honestly")
            ok(health["body"]["beta"]["freeRuns"] == 3, "health advertises 3 free runs")
            ok(health["body"]["retention"] == "zero", "health advertises zero retention")

            nokey = await page.evaluate("""async () => {
                const m = await import('/api/chat/completions.js');
                const req = new Request('http://x/api/chat/completions', {
                  method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: 'hi' }] }),
                  headers: { 'content-type': 'application/json' },
                });
                const res = await m.POST(req);
                return { status: res.status, body: await res.json() };
            }""")
            ok(nokey["status"] == 503 and nokey["body"]["code"] == "no_key", "chat refuses without a server key", str(nokey))

            stt = await page.evaluate("""async () => {
                window.process = { env: { OPENAI_API_KEY: 'sk-test', OPENAI_BASE_URL: 'https://api.openai.com/v1' } };
                const seen = {};
                window.fetch = async (url, init) => {
                  seen.url = String(url);
                  seen.model = init.body.get('model');
                  seen.lang = init.body.get('language');
                  seen.format = init.body.get('response_format');
                  seen.auth = init.headers && init.headers.Authorization;
                  const payload = {
                    duration: 95,
                    segments: [
                      { start: 0, end: 30, speaker: 'A', text: '안녕하세요, 지난주는 어땠어요?' },
                      { start: 30, end: 80, speaker: 'B', text: '야근이 많았어요.' },
                    ],
                  };
                  return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
                };
                const m = await import('/api/audio/transcriptions.js');
                const fd = new FormData();
                fd.append('file', new Blob([new Uint8Array(2048)], { type: 'audio/m4a' }), 'session_20261206_01.m4a');
                fd.append('model', 'gpt-4o-transcribe-diarize');
                fd.append('language', 'ko');
                const res = await m.POST(new Request('http://x/api/audio/transcriptions', { method: 'POST', body: fd }));
                return { status: res.status, body: await res.json(), seen };
            }""")
            ok(stt["status"] == 200, "transcriptions handler returns 200", str(stt.get("status")))
            ok(stt["body"]["segments"][0]["speaker"] == "k" and stt["body"]["segments"][1]["speaker"] == "c",
               "first speaker mapped to clinician, second to client", str([s["speaker"] for s in stt["body"]["segments"]]))
            ok(stt["body"]["durationSec"] == 95, "duration passed through", str(stt["body"].get("durationSec")))
            ok(stt["seen"]["url"].endswith("/audio/transcriptions"), "upstream URL is OpenAI", stt["seen"]["url"])
            ok(stt["seen"]["format"] == "diarized_json", "diarized_json requested upstream", str(stt["seen"]["format"]))
            ok(stt["seen"]["auth"] == "Bearer sk-test", "server key used upstream")

            chat = await page.evaluate("""async () => {
                let captured = null;
                window.fetch = async (url, init) => {
                  captured = JSON.parse(init.body);
                  return new Response(JSON.stringify({ choices: [{ message: { content: '{"note":{}}' } }] }), {
                    status: 200, headers: { 'content-type': 'application/json' },
                  });
                };
                const m = await import('/api/chat/completions.js');
                const res = await m.POST(new Request('http://x/api/chat/completions', {
                  method: 'POST',
                  body: JSON.stringify({ messages: [{ role: 'user', content: 'masked turns' }] }),
                  headers: { 'content-type': 'application/json' },
                }));
                const body = await res.json();
                return { status: res.status, content: body.choices[0].message.content, sent: captured };
            }""")
            ok(chat["status"] == 200 and chat["content"] == '{"note":{}}', "chat passthrough works")
            ok(chat["sent"]["model"] == "gpt-4o-mini", "default model applied", str(chat["sent"].get("model")))
            ok(chat["sent"].get("max_tokens") == 4000, "output capped by default", str(chat["sent"].get("max_tokens")))

            bad = await page.evaluate("""async () => {
                const m = await import('/api/chat/completions.js');
                const res = await m.POST(new Request('http://x/api/chat/completions', {
                  method: 'POST', body: '{"messages":[]}', headers: { 'content-type': 'application/json' },
                }));
                return { status: res.status, body: await res.json() };
            }""")
            ok(bad["status"] == 400 and bad["body"]["code"] == "bad_request", "empty messages rejected", str(bad))

            await browser.close()

        print("4. 배포 설정 · DB 스키마")
        vj = json.load(open(os.path.join(KIT, "vercel.json"), encoding="utf-8"))
        ok(vj.get("functions", {}).get("api/**/*.js", {}).get("maxDuration") == 60, "functions maxDuration set")
        hdr = json.dumps(vj, ensure_ascii=False)
        ok("Service-Worker-Allowed" in hdr, "service worker header present")
        ok("manifest+json" in hdr, "manifest content-type header present")

        sql = open(os.path.join(KIT, "supabase", "schema.sql"), encoding="utf-8").read()
        ok("create table if not exists public.usage_logos" not in sql, "no typo tables")
        for table in ("profiles", "beta_credits", "usage_logs"):
            ok(f"public.{table}" in sql, f"table {table} defined")
        ok("enable row level security" in sql, "RLS enabled")
        ok("balance    integer not null default 3" in sql, "default 3 free credits")
        ok(not re.search(r"transcript\s+(text|jsonb)|audio\s+(bytea|text)", sql), "no transcript/audio columns in schema")

        print("5. 실행기 · 압축본")
        serve = open(os.path.join(KIT, "serve.py"), encoding="utf-8").read()
        ok("http.server" in serve and "webbrowser.open" in serve, "serve.py starts a server and opens a browser")
        ok("serve.py" in open(os.path.join(KIT, "start-mac.command"), encoding="utf-8").read(), "mac launcher calls serve.py")
        ok("serve.py" in open(os.path.join(KIT, "start-windows.bat"), encoding="utf-8").read(), "windows launcher calls serve.py")
        subprocess.run([sys.executable, "-m", "py_compile", os.path.join(KIT, "serve.py")], check=True)

        ok(os.path.exists(ZIP), "zip exists", f"{os.path.getsize(ZIP) / 1024:.0f} KB" if os.path.exists(ZIP) else "")
        if os.path.exists(ZIP):
            with zipfile.ZipFile(ZIP) as zf:
                names = zf.namelist()
                ok("index.html" in names and "api/health.js" in names, "zip has app and api", str(len(names)))
                ok(not any(n.startswith(("shots/", "legacy-v1/", "dist/")) for n in names), "zip excludes dev folders")
                zipped = zf.read("index.html")
                ok(zipped == open(os.path.join(KIT, "index.html"), "rb").read(), "zip index.html matches build")
                attr = zf.getinfo("start-mac.command").external_attr >> 16
                ok(bool(attr & 0o111), "executable bit kept in zip")

        print("6. 이모지 · 문구")
        text = ""
        for path in ("index.html", "BETA-GUIDE.md", "LEGAL.md", "legal/privacy.ko.md", "legal/consent.ko.md"):
            text += open(os.path.join(KIT, path), encoding="utf-8").read()
        ok(not EMOJI.search(text), "no emoji in shipped text", str(EMOJI.findall(text))[:60])
        ok("로그인 없이" in text, "no-login instant mode is named in the guide and app")
        ok("Pollinations" in text, "free AI provider is disclosed by name")
        ok("Puter" in text, "optional Puter path is still disclosed by name")

    finally:
        server.terminate()

    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} checks passed")
    if errors:
        print("FAILED:", json.dumps(errors, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("ALL PASS")


asyncio.run(main())
