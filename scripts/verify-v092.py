#!/usr/bin/env python3
"""
verify-v092.py — v0.9.2 검증 + 스크린샷

  · 360 / 390 / 768 / 1280 / 1440 폭에서 첫 화면·회기·내담자 모달·다크
  · 콘솔 에러 0, 가로 넘침(overflow) 0, 레이아웃 시프트(CLS) 측정
  · 한국어 word-break, 캐릭터/로고 렌더 확인
결과: shots-v092/*.png, 콘솔 요약

  python3 build.py && python3 scripts/verify-v092.py
"""
import asyncio
import os
import socket
import subprocess
import sys
import time

# 로컬 검증용 시스템 라이브러리(헤드리스 크롬) — 프로젝트 밖 .sys 에 있을 때만 붙입니다.
_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v092")
OWN_SERVER = os.environ.get("SG_URL") is None


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


CLS_INIT = """
window.__cls = 0;
try {
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
  }).observe({ type: 'layout-shift', buffered: true });
} catch (e) {}
"""


async def tap(page, sel, wait=350):
    """요소가 없으면 한 번 새로고침 후 다시 — 캡처 스크립트가 중간에 멈추지 않게."""
    try:
        await page.click(sel, timeout=4000)
    except Exception:
        await page.reload()
        await page.wait_for_timeout(700)
        await page.click(sel, timeout=6000)
    await page.wait_for_timeout(wait)


async def overflow(page):
    return await page.evaluate("""() => {
      const d = document.documentElement;
      const over = Math.max(0, d.scrollWidth - d.clientWidth);
      const bad = [];
      if (over > 1) {
        document.querySelectorAll('body *').forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.width && r.right > d.clientWidth + 2 && getComputedStyle(el).position !== 'fixed') {
            bad.push(el.className || el.tagName);
          }
        });
      }
      return { over, bad: bad.slice(0, 6) };
    }""")


async def main():
    os.makedirs(OUT, exist_ok=True)
    port = free_port()
    server = None
    if OWN_SERVER:
        server = subprocess.Popen(
            [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", ROOT],
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        time.sleep(0.8)
    base = os.environ.get("SG_URL") or f"http://127.0.0.1:{port}/dist/index.html"
    problems = []
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])
            for w, h, tag in [(1440, 950, "desk"), (1280, 900, "lap"), (768, 1024, "tab"), (390, 844, "mob"), (360, 780, "mob-sm")]:
                ctx = await browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2)
                await ctx.add_init_script(CLS_INIT)
                page = await ctx.new_page()
                errs = []
                page.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type == "error" else None)
                page.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
                await page.goto(base)
                await page.wait_for_timeout(700)
                ov = await overflow(page)
                if ov["over"] > 1:
                    problems.append(f"{tag}@{w}: horizontal overflow {ov['over']}px {ov['bad']}")
                await page.screenshot(path=f"{OUT}/{tag}-{w}-home.png", full_page=True)

                # 내담자 모달
                await tap(page, '[data-action="client:open"]')
                ov2 = await overflow(page)
                if ov2["over"] > 1:
                    problems.append(f"{tag}@{w}: clients modal overflow {ov2['over']}px {ov2['bad']}")
                await page.screenshot(path=f"{OUT}/{tag}-{w}-clients.png")
                await tap(page, '.m-head [data-action="modal:close"]', 250)

                # 샘플 회기
                await tap(page, '[data-action="start:sample"]', 800)
                ov3 = await overflow(page)
                if ov3["over"] > 1:
                    problems.append(f"{tag}@{w}: session overflow {ov3['over']}px {ov3['bad']}")
                await page.screenshot(path=f"{OUT}/{tag}-{w}-session.png", full_page=(w >= 768))

                # 덜그덕임: 탭/버튼을 눌러가며 CLS
                await page.evaluate("window.__cls = 0")
                for act in ['[data-action="tab:note"]', '[data-action="tab:verbatim"]']:
                    try:
                        await page.click(act, timeout=1500)
                        await page.wait_for_timeout(250)
                    except Exception:
                        pass
                cls = await page.evaluate("window.__cls")
                print(f"  {tag}@{w}: CLS {cls:.4f}")
                if cls > 0.02:
                    problems.append(f"{tag}@{w}: layout shift {cls:.3f}")

                if w >= 1280:
                    # 다크 모드
                    await page.evaluate("""() => {
                      const k='mg.v2.settings';
                      const s=JSON.parse(localStorage.getItem(k)||'{}');
                      s.theme='dark'; localStorage.setItem(k, JSON.stringify(s));
                    }""")
                    await page.reload()
                    await page.wait_for_timeout(700)
                    if await page.locator('[data-action="new"]').count():
                        await tap(page, '[data-action="new"]', 500)
                    await page.screenshot(path=f"{OUT}/{tag}-{w}-dark.png", full_page=True)
                    await tap(page, '[data-action="start:sample"]', 700)
                    await page.screenshot(path=f"{OUT}/{tag}-{w}-dark-session.png")
                    await page.evaluate("""() => {
                      const k='mg.v2.settings';
                      const s=JSON.parse(localStorage.getItem(k)||'{}');
                      s.theme='light'; localStorage.setItem(k, JSON.stringify(s));
                    }""")

                if errs:
                    problems.append(f"{tag}@{w}: console {errs[:3]}")
                await ctx.close()

            # 캐릭터 시트
            ctx = await browser.new_context(viewport={"width": 1100, "height": 720}, device_scale_factor=2)
            page = await ctx.new_page()
            await page.goto(base + "?sheet=1")
            await page.wait_for_timeout(400)
            html = await page.evaluate("""async () => {
              const S = await import('/src/lib/sogon.js');
              return ['sparrow','mole','trex'].map((id) => `<figure class="c"><div class="art">${S.sogon(200,'blue','',id)}</div>
                <div class="row">${S.sogon(56,'blue','',id)}${S.sogon(34,'blue','',id)}${S.sogon(24,'blue','',id)}</div>
                <figcaption>${S.CHARACTERS[id].name.ko}</figcaption></figure>`).join('');
            }""")
            await page.set_content(f"""<!doctype html><html lang="ko"><head><meta charset="utf-8">
              <link rel="stylesheet" href="/src/styles.css">
              <style>body{{margin:0;background:#F2F4F6;font-family:'Noto Sans CJK KR',sans-serif;padding:40px}}
              .grid{{display:flex;gap:24px}} figure.c{{margin:0;background:#fff;border-radius:24px;padding:26px;width:330px;text-align:center}}
              .art{{height:240px;display:grid;place-items:center}} .row{{display:flex;gap:18px;justify-content:center;align-items:flex-end}}
              figcaption{{margin-top:10px;font-weight:700;color:#191F28}}</style></head>
              <body><div class="grid">{html}</div></body></html>""")
            await page.wait_for_timeout(600)
            await page.screenshot(path=f"{OUT}/characters.png", full_page=True)
            await ctx.close()
            await browser.close()
    finally:
        if server:
            server.terminate()

    print("\n".join(problems) if problems else "✓ 문제 없음")
    if problems:
        print(f"\n{len(problems)}건 — 위 목록 확인")


asyncio.run(main())
