#!/usr/bin/env python3
"""v0.9.22 — 수퍼비전 제출 양식 QA

  python3 build.py && python3 scripts/qa-sup-v0922.py

확인하는 것
  1. 내보내기 → 수퍼비전 항목이 나오는가 (상담 모드에서만)
  2. 회기 정보 모달에서 입력 → 저장 → 다시 열면 값이 남아 있는가
  3. A4 제출 양식에 회기 정보 표·발화 번호(상1·내1)·비언어·개입 의도·수퍼비전 메모 칸이 있는가
  4. Word(.doc) 파일이 실제로 내려받아지고, 표·질문·점검이 들어 있는가
  5. 인쇄(print)에서 수퍼비전 장만 인쇄되는가
  6. 390·1280 폭에서 가로 넘침이 없는가, 콘솔 오류가 없는가
  7. 새로 만든 화면에 보라·인디고 색이 없는가
"""
import asyncio
import colorsys
import functools
import http.server
import json
import os
import socketserver
import threading

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
OUT = os.path.join(ROOT, 'shots-v0922')
PORT = 8903
BASE = f'http://127.0.0.1:{PORT}/index.html?v=sup0922'
os.makedirs(OUT, exist_ok=True)

PURPLE = r"""() => {
  const parse = (c) => {
    const m = (c || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x.trim()));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  };
  const hueOf = ([r, g, b]) => {
    const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255;
    const l = (mx + mn) / 2, d = mx - mn;
    if (d === 0) return [0, 0, l];
    const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    let h;
    if (mx === r / 255) h = ((g - b) / 255 / d) % 6;
    else if (mx === g / 255) h = (b - r) / 255 / d + 2;
    else h = (r - g) / 255 / d + 4;
    return [(h * 60 + 360) % 360, s, l];
  };
  const props = ['color', 'backgroundColor', 'borderTopColor', 'borderBottomColor', 'outlineColor', 'fill', 'stroke'];
  const hits = [];
  for (const el of [document.documentElement, document.body, ...document.querySelectorAll('body *')]) {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    for (const p of props) {
      const rgb = parse(st[p]);
      if (!rgb) continue;
      const [h, s, l] = hueOf(rgb);
      if (s > 0.18 && h >= 232 && h <= 305 && l > 0.05) {
        hits.push({ prop: p, color: st[p], hue: Math.round(h), sel: el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/)[0] : '') });
      }
    }
  }
  return hits.slice(0, 12);
}"""

OVERFLOW = r"""() => {
  const W = window.innerWidth;
  const wide = [];
  document.querySelectorAll('body *').forEach((el) => {
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || st.position === 'fixed') return;
    let n = el.parentElement, scroller = false;
    while (n && n !== document.documentElement) {
      const ox = getComputedStyle(n).overflowX;
      if (ox === 'auto' || ox === 'scroll' || ox === 'clip' || ox === 'hidden') { scroller = true; break; }
      n = n.parentElement;
    }
    if (scroller) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > W + 1) {
      wide.push((el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '')).slice(0, 70) + ` ${Math.round(r.right - W)}px`);
    }
  });
  return { docSW: document.documentElement.scrollWidth, bodySW: document.body.scrollWidth, W, wide: wide.slice(0, 8) };
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=DIST)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(('127.0.0.1', PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def tap(page, action, timeout=6000):
    """화면에 보이는 요소만 누릅니다(숨은 사본이 여러 개 있어도)."""
    loc = page.locator(f"[data-action='{action}']:visible").first
    await loc.click(timeout=timeout)


async def close_all(page):
    for _ in range(4):
        n = await page.evaluate("() => document.querySelectorAll('.overlay').length")
        if not n:
            return
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(420)


RESULTS = []


def ok(name, passed, detail=''):
    RESULTS.append((name, bool(passed), detail))
    print(('  ✓ ' if passed else '  ✗ ') + name + (f' — {detail}' if detail else ''))


async def open_ctx(browser, w=390, h=844, lang='ko', theme='light'):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600, device_scale_factor=1)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}" % (theme, lang))
    page = await ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(BASE, wait_until='load')
    await page.wait_for_timeout(700)
    return ctx, page, errors


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])

        # ── 1. 390(폰): 샘플 → 내보내기 → 수퍼비전 항목 ───────────────
        ctx, page, errors = await open_ctx(b, 390, 844)
        await page.click("[data-action='start:sample']", timeout=5000)
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(400)
        body = await page.inner_text('.modal')
        ok('내보내기에 수퍼비전 항목', '수퍼비전' in body and '제출 양식' in body, body.replace('\n', ' / ')[:80])
        await page.screenshot(path=os.path.join(OUT, 'm390-export.png'))

        # ── 2. 회기 정보 모달: 입력 → 저장 → 재확인 ──────────────────
        await tap(page, 'modal:sup')
        await page.wait_for_timeout(400)
        fields = ['sup-supervisor', 'sup-program', 'sup-approach', 'sup-goal', 'sup-focus', 'sup-date']
        present = await page.evaluate("(ids) => ids.every((id) => !!document.getElementById(id))", fields)
        ok('회기 정보 입력칸 6개', present)
        await page.fill('#sup-supervisor', '김수퍼')
        await page.fill('#sup-program', '상담대학원 1학차')
        await page.fill('#sup-approach', '인지행동')
        await page.fill('#sup-focus', '상7 이후 침묵을 다룬 방식')
        await page.fill('#sup-date', '2026-12-11')
        await page.fill('#sup-q0', '상7에서 해석 대신 반영을 먼저 했더라면?')
        qfilled = await page.evaluate("() => document.querySelectorAll('.sup-trow').length")
        ok('발화별 입력 행', qfilled > 0, f'{qfilled}행')
        if qfilled:
            await page.evaluate("""() => {
              const el = document.querySelector('.sup-trow input[data-sup-field="intent"]');
              if (el) { el.value = '반영 — 감정 확인'; el.dispatchEvent(new Event('input', {bubbles:true})); }
            }""")
        await page.screenshot(path=os.path.join(OUT, 'm390-sup-modal.png'))
        await tap(page, 'sup:save')
        await page.wait_for_timeout(600)
        toast = await page.evaluate("() => (document.querySelector('.toast') || {}).innerText || ''")
        ok('저장 토스트', '저장' in toast, toast[:40])

        # 저장값이 다시 열었을 때 남아 있는가
        await tap(page, 'modal:export')
        await page.wait_for_timeout(350)
        await tap(page, 'modal:sup')
        await page.wait_for_timeout(350)
        kept = await page.evaluate("() => document.getElementById('sup-supervisor').value + '|' + document.getElementById('sup-date').value + '|' + document.getElementById('sup-q0').value")
        ok('저장값 유지', kept.startswith('김수퍼|2026-12-11|상7'), kept[:60])
        await close_all(page)
        await page.wait_for_timeout(250)

        # ── 3. A4 제출 양식 ─────────────────────────────────────────
        await tap(page, 'modal:export')
        await page.wait_for_timeout(350)
        await tap(page, 'export:supview')
        await page.wait_for_timeout(600)
        doc = await page.inner_text('.a4')
        checks = {
            '회기 정보 표': '축어록 범위' in doc and '수퍼바이저' in doc,
            '발화 번호': ('상1' in doc) and ('내1' in doc),
            '개입 의도': '개입 의도' in doc,
            '수퍼비전 메모 칸': '수퍼비전 메모' in doc,
            '질문 반영': '상7에서' in doc,
            '비식별 점검': '가명' in doc or '개인정보 가림' in doc,
        }
        for k, v in checks.items():
            ok('A4 — ' + k, v)
        ok('A4 — 개입 의도 값', '반영' in doc)
        rows = await page.evaluate("() => document.querySelectorAll('#doc-supervision .sup-talk tbody tr').length")
        ok('A4 — 축어록 행 수', rows > 3, f'{rows}행')
        ov = await page.evaluate(OVERFLOW)
        ok('A4 390 가로 넘침 없음', ov['docSW'] <= ov['W'] + 1 and not ov['wide'], json.dumps(ov, ensure_ascii=False)[:120])
        pur = await page.evaluate(PURPLE)
        ok('A4 보라 0건', len(pur) == 0, json.dumps(pur, ensure_ascii=False)[:120])
        await page.screenshot(path=os.path.join(OUT, 'm390-sup-a4.png'), full_page=True)

        # ── 4. Word(.doc) 내려받기 ──────────────────────────────────
        await close_all(page)
        await page.wait_for_timeout(250)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        async with page.expect_download(timeout=8000) as dl:
            await tap(page, 'export:supdoc')
        d = await dl.value
        path = os.path.join(OUT, d.suggested_filename)
        await d.save_as(path)
        html = open(path, encoding='utf-8', errors='ignore').read()
        ok('Word — 파일 생성', os.path.getsize(path) > 4000, d.suggested_filename)
        ok('Word — 표/질문/점검', '<table>' in html and '수퍼비전에서 다루고 싶은 점' in html and '제출 전 점검' in html)
        ok('Word — 발화번호', '상1' in html and '내1' in html)
        ok('Word — 질문 반영', '상7에서' in html)

        # ── 5. 인쇄: 수퍼비전 장만 ──────────────────────────────────
        await page.emulate_media(media='print')
        vis = await page.evaluate("""() => {
          const root = document.getElementById('printroot');
          const sup = document.querySelector('#printroot .sup-doc');
          const norm = document.querySelector('#printroot .pdoc:not(.sup-doc)');
          const shellHidden = getComputedStyle(document.querySelector('.shell')).display === 'none';
          return { root: root ? getComputedStyle(root).display : 'none', sup: !!sup, norm: !!norm, shell: shellHidden };
        }""")
        ok('인쇄 — 기본 모드에서 수퍼비전 장 없음', not vis['sup'] and vis['root'] == 'block')
        # 수퍼비전 인쇄 플래그
        await page.emulate_media(media='screen')
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:supview')
        await page.wait_for_timeout(400)
        # 실제 인쇄 대화상자가 뜨지 않게 window.print 를 바꿔 두고, 인쇄 버튼이 부르는지만 확인한다.
        await page.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; }")
        await page.evaluate("""() => {
          const b = [...document.querySelectorAll('.m-head .btn')].find((x) => x.dataset.action === 'export:supprint');
          if (b) b.click();
        }""")
        await page.wait_for_timeout(500)
        vis2 = await page.evaluate("() => ({ sup: !!document.querySelector('#printroot .sup-doc'), printed: window.__printed || 0 })")
        ok('인쇄 — 수퍼비전 장 준비', vis2['sup'] and vis2['printed'] == 1, json.dumps(vis2))

        ok('콘솔 오류 0건(390)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        # ── 6. 1280 PC ────────────────────────────────────────────
        ctx, page, errors = await open_ctx(b, 1280, 900)
        await tap(page, 'start:sample')
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(350)
        await tap(page, 'export:supview')
        await page.wait_for_timeout(600)
        ov = await page.evaluate(OVERFLOW)
        ok('A4 1280 가로 넘침 없음', ov['docSW'] <= ov['W'] + 1 and not ov['wide'], json.dumps(ov, ensure_ascii=False)[:120])
        await page.screenshot(path=os.path.join(OUT, 'pc1280-sup-a4.png'), full_page=True)
        ok('콘솔 오류 0건(1280)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        # ── 7. 영어 화면 ──────────────────────────────────────────
        ctx, page, errors = await open_ctx(b, 390, 844, lang='en')
        await tap(page, 'start:sample')
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(350)
        await tap(page, 'export:supview')
        await page.wait_for_timeout(600)
        entext = (await page.inner_text('.a4')).lower()
        ok('EN — 제목/표', 'supervision submission' in entext and 'utterance' in entext)
        await page.screenshot(path=os.path.join(OUT, 'm390-sup-a4-en.png'), full_page=True)
        ok('콘솔 오류 0건(EN)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        # ── 8. 첫 화면·회기 화면이 그대로인가 (요금 문구 0건) ─────────
        ctx, page, errors = await open_ctx(b, 390, 844)
        home = await page.inner_text('body')
        banned = ['결제', '요금제', '구독', '19,900', '24,900', '수퍼비전 제출']
        found = [w for w in banned if w in home]
        ok('첫 화면 결제·요금 문구 0건', not found, ','.join(found))
        await ctx.close()

        await b.close()
    httpd.shutdown()

    failed = [r for r in RESULTS if not r[1]]
    print(f'\n{len(RESULTS) - len(failed)}/{len(RESULTS)} 통과')
    if failed:
        print('실패:')
        for name, _, detail in failed:
            print('  -', name, detail)
    json.dump([{'name': n, 'ok': o, 'detail': d} for n, o, d in RESULTS],
              open(os.path.join(OUT, 'qa-sup.json'), 'w'), ensure_ascii=False, indent=1)
    return 0 if not failed else 1


raise SystemExit(asyncio.run(main()))
