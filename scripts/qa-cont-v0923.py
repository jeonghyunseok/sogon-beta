#!/usr/bin/env python3
"""v0.9.23 — 회기 누적 맥락 · 수퍼비전 풀패키지 · 비식별화 확인 QA

  python3 build.py && python3 scripts/qa-cont-v0923.py

확인하는 것
  1. 같은 내담자의 두 번째 회기에서 '이전 회기에서 이어집니다' 줄이 뜨는가
  2. 그 화면이 이전 회기 요약·주제·과제·정서 흐름을 실제 기록에서 읽어 오는가
  3. 규칙 기반 초안(로그인·키 없음)에 회기 간 맥락이 들어가는가
  4. 내보내기에 풀패키지 3종(가림 확인·A4·Word)이 있고, A4·Word 에 다섯 절이 다 있는가
  5. Word 에 원본 이름·연락처가 없고, 가림 내역은 종류·건수만 있는가
  6. 가림 확인 화면은 원본을 화면에서만 보여 주는가
  7. 첫 화면 회귀(결제 문구 0건) · 보라 0건 · 가로 넘침 0 · 콘솔 오류 0
"""
import asyncio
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
OUT = os.path.join(ROOT, 'shots-v0923')
PORT = 8911
BASE = f'http://127.0.0.1:{PORT}/index.html?v=cont0923'
os.makedirs(OUT, exist_ok=True)

PASTE = """상담자: 지난주에 하루 한 줄 기록은 어떻게 되셨어요?
내담자: 세 번은 썼어요. 화요일엔 또 팀장님한테 못난 소리 들었는데 그걸 적었어요.
상담자: 그 순간을 적어 두니 어땠어요?
내담자: 적고 나서 보니까 또 내 탓으로 끝나 있더라고요. 자책하는 말이 계속 나와요.
상담자: 그 문장을 읽으면서 몸은 어땠어요?
내담자: 어깨가 올라가고 심장이 좀 빨랐어요. 요즘 잠도 다시 안 와요.
상담자: 지난 회기에 이어서, 그 문장이 언제 배운 말인지 같이 볼까요?
내담자: 엄마가 늘 하던 말이에요. 그게 제 말이 된 것 같아요.
"""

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
        hits.push({ prop: p, color: st[p], hue: Math.round(h), sel: el.tagName.toLowerCase() });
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
      if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') { scroller = true; break; }
      n = n.parentElement;
    }
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    if (!scroller && (r.right > W + 1 || r.left < -1)) wide.push(el.className && typeof el.className === 'string' ? el.className.slice(0, 40) : el.tagName);
  });
  return { W, docSW: document.documentElement.scrollWidth, wide: wide.slice(0, 6) };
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


RESULTS = []


def ok(name, passed, detail=''):
    RESULTS.append((name, bool(passed), detail))
    print(('  ✓ ' if passed else '  ✗ ') + name + (f' — {detail}' if detail else ''))


async def tap(page, action, timeout=6000):
    await page.locator(f"[data-action='{action}']:visible").first.click(timeout=timeout)


async def close_all(page):
    for _ in range(4):
        n = await page.evaluate("() => document.querySelectorAll('.overlay').length")
        if not n:
            return
        await page.keyboard.press('Escape')
        await page.wait_for_timeout(400)


async def open_ctx(browser, w=390, h=844, lang='ko'):
    ctx = await browser.new_context(viewport={'width': w, 'height': h}, is_mobile=w < 600, has_touch=w < 600, device_scale_factor=1)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'light', lang:'%s'}));}catch(e){}" % lang)
    # 무료 AI(Pollinations)는 이 환경에서 402 를 돌려줍니다. 빈 응답으로 바꿔
    # 규칙 기반(이 기기) 초안 경로를 그대로 검사합니다(브라우저 콘솔 오류도 생기지 않게).
    await ctx.route('**text.pollinations.ai/**', lambda route: route.fulfill(
        status=200, content_type='application/json', body='{"choices":[{"message":{"content":"{}"}}]}'))
    page = await ctx.new_page()
    errors = []
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    await page.goto(BASE, wait_until='load')
    await page.wait_for_timeout(700)
    return ctx, page, errors


async def make_next_session(page):
    """샘플(내담자 A·3회기)을 연 뒤, 같은 내담자의 다음 회기를 붙여넣기로 만든다."""
    await page.click("[data-action='start:sample']", timeout=6000)
    await page.wait_for_timeout(900)
    # 왼쪽 레일/모달에서 내담자 A 의 '새 회기'
    await tap(page, 'client:open')
    await page.wait_for_timeout(400)
    clicked = await page.evaluate("""() => {
      const cards = [...document.querySelectorAll('.cl-card')];
      const card = cards.find((c) => c.innerText.includes('내담자 A'));
      if (!card) return false;
      const b = [...card.querySelectorAll('button')].find((x) => (x.dataset.action || '').startsWith('client:new-session:'));
      if (!b) return false;
      b.click();
      return true;
    }""")
    await page.wait_for_timeout(700)
    if not clicked:
        return False
    await tap(page, 'start:text')
    await page.wait_for_timeout(600)
    if not await page.evaluate("() => { const el = document.querySelector('[data-action=\"consent\"]'); return !!(el && el.checked); }"):
        await page.locator('label.consent').first.click(timeout=3000)
        await page.wait_for_timeout(200)
    await page.fill('#paste-text', PASTE, timeout=4000)
    await tap(page, 'paste:create', 1500)
    # 전송 전 점검 → 분석
    if await page.locator("[data-action='audit:send']:visible").count():
        await tap(page, 'audit:send', 300)
    # 무료 AI 실패 → 기기 초안. 끝날 때까지(일지 형식 버튼이 살아 있을 때까지) 기다립니다.
    for _ in range(40):
        await page.wait_for_timeout(500)
        empty = await page.evaluate("() => !document.querySelector('.busy') && !document.querySelector('.overlay')")
        has = await page.evaluate("() => !!document.querySelector('[data-edit=\"note/s/0/text\"]') || !!document.querySelector('.sheet-wrap .it-txt')")
        if empty and has:
            break
    return True


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'])

        # ── 1. 샘플 회기: 내보내기에 풀패키지 항목 ────────────────
        ctx, page, errors = await open_ctx(b, 390, 844)
        await page.click("[data-action='start:sample']", timeout=6000)
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(400)
        body = await page.inner_text('.modal')
        ok('내보내기 — 풀패키지 3종', all(w in body for w in ['가림 확인', '풀패키지 A4', '풀패키지 Word']), body.replace('\n', ' / ')[:110])
        ok('내보내기 — 기존 제출 양식 유지', '제출 양식 A4' in body and '제출 양식 Word' in body)
        await page.screenshot(path=os.path.join(OUT, 'm390-export.png'))

        # ── 2. 가림 확인 화면 ────────────────────────────────────
        await tap(page, 'modal:supmask')
        await page.wait_for_timeout(500)
        mask = await page.inner_text('.modal')
        total = await page.evaluate("() => Number((document.querySelector('.audit-num b') || {}).textContent || 0)")
        ok('가림 확인 — 건수', total > 0, f'{total}건')
        ok('가림 확인 — 종류/치환 표기', '내담자' in mask and '건' in mask)
        raw_before = await page.evaluate("() => document.querySelectorAll('.mask-raw').length")
        await tap(page, 'supmask:reveal')
        await page.wait_for_timeout(400)
        raw_after = await page.evaluate("() => document.querySelectorAll('.mask-raw').length")
        ok('가림 확인 — 원본은 누를 때만', raw_before == 0 and raw_after > 0, f'{raw_before} → {raw_after}')
        ok('가림 확인 — 원본이 화면에 있음', '서연' in (await page.inner_text('.modal')))
        await page.screenshot(path=os.path.join(OUT, 'm390-mask.png'))
        await tap(page, 'supmask:reveal')
        await page.wait_for_timeout(300)
        await close_all(page)

        # ── 3. 풀패키지 A4 (다섯 장) ────────────────────────────
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(800)
        doc = await page.inner_text('.a4')
        checks = {
            '회기 정보': '축어록 범위' in doc and '수퍼바이저' in doc,
            '상담일지': '상담일지' in doc and '주호소' in doc,
            '사례개념화': '사례개념화' in doc,
            '축어록': '상1' in doc and '내1' in doc,
            '가림 내역': '비식별화 처리 내역' in doc and '[내담자]' in doc,
            '점검표': '제출 전 점검' in doc,
        }
        for k, v in checks.items():
            ok('풀패키지 A4 — ' + k, v)
        pages = await page.evaluate("() => document.querySelectorAll('.a4 .pdoc').length")
        ok('풀패키지 A4 — 장 수', pages >= 5, f'{pages}장')
        ok('풀패키지 A4 — 원본 이름 없음', '김서연' not in doc and '010-2847-3391' not in doc)
        ov = await page.evaluate(OVERFLOW)
        ok('풀패키지 390 가로 넘침 없음', ov['docSW'] <= ov['W'] + 1 and not ov['wide'], json.dumps(ov, ensure_ascii=False)[:110])
        pur = await page.evaluate(PURPLE)
        ok('풀패키지 보라 0건', len(pur) == 0, json.dumps(pur, ensure_ascii=False)[:110])
        await page.screenshot(path=os.path.join(OUT, 'm390-pack-a4.png'), full_page=False)

        # ── 4. 풀패키지 Word ─────────────────────────────────────
        await close_all(page)
        await page.wait_for_timeout(250)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        async with page.expect_download(timeout=9000) as dl:
            await tap(page, 'export:packdoc')
        d = await dl.value
        path = os.path.join(OUT, d.suggested_filename)
        await d.save_as(path)
        html = open(path, encoding='utf-8', errors='ignore').read()
        ok('Word — 파일', os.path.getsize(path) > 6000, d.suggested_filename)
        for name, needle in [
            ('회기 정보', '회기 정보'), ('상담일지', '상담일지'), ('사례개념화', '사례개념화'),
            ('축어록', '축어록 (비식별화)'), ('가림 내역', '비식별화 처리 내역'), ('점검', '제출 전 점검'),
        ]:
            ok('Word — ' + name, needle in html)
        ok('Word — 원본 값 없음', '김서연' not in html and '010-2847-3391' not in html and '한성물산' not in html)
        ok('Word — 치환된 이름', '[내담자]' in html)
        await ctx.close()

        # ── 5. 같은 내담자의 다음 회기 → 누적 맥락 ─────────────────
        ctx, page, errors = await open_ctx(b, 390, 844)
        made = await make_next_session(page)
        ok('다음 회기 생성', made)
        session = await page.evaluate("() => document.querySelector('.cl-bar') ? document.querySelector('.cl-bar').innerText.replace(/\\s+/g, ' ') : ''")
        ok('다음 회기 — 내담자 A 붙음', '내담자 A' in session and '4' in session, session[:50])
        bar = await page.evaluate("() => { const el = document.querySelector('.cont-bar'); return el ? el.innerText : ''; }")
        ok('이전 회기 줄 표시', bar.strip() != '', bar.replace('\n', ' ')[:80])
        await page.screenshot(path=os.path.join(OUT, 'm390-cont-bar.png'))
        await tap(page, 'continuity:open')
        await page.wait_for_timeout(500)
        modal = await page.inner_text('.modal')
        ok('맥락 화면 — 이전 회기 카드', '3회기' in modal and '2026-12-04' in modal, modal.replace('\n', ' / ')[:110])
        ok('맥락 화면 — 이전 과제', '과제' in modal)
        await page.screenshot(path=os.path.join(OUT, 'm390-cont-modal.png'))
        await close_all(page)

        # ── 6. 규칙 기반 초안에 회기 간 맥락이 들어갔는가 ───────────
        await page.wait_for_timeout(400)
        note = await page.evaluate("""() => {
          const el = document.querySelector('.sheet-wrap');
          return el ? el.innerText : '';
        }""")
        await tap(page, 'tab:note')
        await page.wait_for_timeout(500)
        note = await page.inner_text('.sheet-wrap')
        await tap(page, 'tab:concept')
        await page.wait_for_timeout(400)
        concept = await page.inner_text('.sheet-wrap')
        ok('초안 — 이전 회기 언급', ('이전' in note or '지난' in note) and ('회기' in note), note.replace('\n', ' ')[:90])
        ok('초안 — 회기 간 맥락 절', '회기 간 맥락' in concept or '이전 회기' in concept, concept.replace('\n', ' ')[:90])
        ok('초안 — 지난 과제 확인 계획', '과제' in note)

        # 분석이 끝난 뒤에는 이번 회기의 정서가 흐름에 붙습니다.
        await tap(page, 'continuity:open')
        await page.wait_for_timeout(400)
        modal2 = await page.inner_text('.modal')
        ok('맥락 화면 — 정서 흐름(이번 회기 포함)', '정서 강도 흐름' in modal2 and '→' in modal2, modal2.replace('\n', ' / ')[:110])
        await close_all(page)
        await page.wait_for_timeout(250)
        await page.screenshot(path=os.path.join(OUT, 'm390-cont-concept.png'), full_page=False)

        # ── 6. 풀패키지 인쇄(다섯 장) ───────────────────────────────
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(700)
        await page.evaluate("() => { window.__printed = 0; window.print = () => { window.__printed += 1; }; }")
        await page.evaluate("""() => {
          const b = [...document.querySelectorAll('.m-head .btn')].find((x) => x.dataset.action === 'export:packprint');
          if (b) b.click();
        }""")
        await page.wait_for_timeout(700)
        pr = await page.evaluate("() => ({ pages: document.querySelectorAll('#printroot .pkg-doc').length, printed: window.__printed || 0 })")
        ok('풀패키지 인쇄 — 다섯 장 준비', pr['pages'] >= 5 and pr['printed'] == 1, json.dumps(pr))
        await page.emulate_media(media='print')
        prvis = await page.evaluate("""() => {
          const sup = document.querySelector('#printroot .sup-doc');
          const shell = getComputedStyle(document.querySelector('.shell')).display;
          return { sup: !!sup, shell };
        }""")
        ok('인쇄 미리보기 — 패키지만 남고 화면 숨김', prvis['sup'] and prvis['shell'] == 'none', json.dumps(prvis))
        await page.emulate_media(media='screen')
        await close_all(page)
        await page.wait_for_timeout(350)

        # ── 7. 회기가 쌓이면 이전 두 회기를 함께 본다 ────────────────
        await tap(page, 'client:open')
        await page.wait_for_timeout(400)
        await page.evaluate("""() => {
          const cards = [...document.querySelectorAll('.cl-card')];
          const card = cards.find((c) => c.innerText.includes('내담자 A'));
          [...card.querySelectorAll('button')].find((x) => (x.dataset.action || '').startsWith('client:new-session:')).click();
        }""")
        await page.wait_for_timeout(700)
        await tap(page, 'start:text')
        await page.wait_for_timeout(600)
        if not await page.evaluate("() => { const el = document.querySelector('[data-action=\"consent\"]'); return !!(el && el.checked); }"):
            await page.locator('label.consent').first.click(timeout=3000)
            await page.wait_for_timeout(200)
        await page.fill('#paste-text', PASTE, timeout=4000)
        await tap(page, 'paste:create', 1500)
        if await page.locator("[data-action='audit:send']:visible").count():
            await tap(page, 'audit:send', 300)
        for _ in range(40):
            await page.wait_for_timeout(500)
            if await page.evaluate("() => !document.querySelector('.busy') && document.querySelector('[data-edit=\"note/s/0/text\"]')"):
                break
        await page.wait_for_timeout(400)
        bar2 = await page.evaluate("() => { const el = document.querySelector('.cont-bar'); return el ? el.innerText.replace(/\\s+/g, ' ') : ''; }")
        ok('회기 누적 — 이전 2회기', '이전 2회기' in bar2, bar2[:70])
        await tap(page, 'continuity:open')
        await page.wait_for_timeout(500)
        modal3 = await page.inner_text('.modal')
        ok('회기 누적 — 4회기·3회기 카드', '4회기' in modal3 and '3회기' in modal3, modal3.replace('\n', ' / ')[:100])
        await page.screenshot(path=os.path.join(OUT, 'm390-cont-two.png'))

        # ── 8. 카드에서 지난 회기 바로 열기 ────────────────────────
        await page.evaluate("() => { const b = [...document.querySelectorAll('.cont-card .mini')][0]; if (b) b.click(); }")
        await page.wait_for_timeout(900)
        opened = await page.evaluate("() => (document.querySelector('.cl-bar') || {}).innerText.replace(/\\s+/g, ' ') || ''")
        ok('지난 회기 열기', '4' in opened or '3' in opened, opened[:40])
        await close_all(page)
        await page.wait_for_timeout(300)

        ov = await page.evaluate(OVERFLOW)
        ok('회기 화면 390 가로 넘침 없음', ov['docSW'] <= ov['W'] + 1 and not ov['wide'], json.dumps(ov, ensure_ascii=False)[:110])
        pur = await page.evaluate(PURPLE)
        ok('회기 화면 보라 0건', len(pur) == 0, json.dumps(pur, ensure_ascii=False)[:110])
        ok('콘솔 오류 0건(390)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        # ── 7. 1280 PC · 영어 · 첫 화면 ────────────────────────────
        ctx, page, errors = await open_ctx(b, 1280, 900)
        await page.click("[data-action='start:sample']", timeout=6000)
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(700)
        ov = await page.evaluate(OVERFLOW)
        ok('풀패키지 1280 가로 넘침 없음', ov['docSW'] <= ov['W'] + 1 and not ov['wide'], json.dumps(ov, ensure_ascii=False)[:110])
        await page.screenshot(path=os.path.join(OUT, 'pc1280-pack-a4.png'), full_page=False)
        ok('콘솔 오류 0건(1280)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        ctx, page, errors = await open_ctx(b, 390, 844, lang='en')
        await page.click("[data-action='start:sample']", timeout=6000)
        await page.wait_for_timeout(900)
        await tap(page, 'modal:export')
        await page.wait_for_timeout(300)
        await tap(page, 'export:packview')
        await page.wait_for_timeout(700)
        entext = (await page.inner_text('.a4')).lower()
        ok('EN — 풀패키지 절', 'progress note' in entext and 'conceptualization' in entext and 'redaction applied' in entext)
        await page.screenshot(path=os.path.join(OUT, 'm390-pack-a4-en.png'))
        ok('콘솔 오류 0건(EN)', len(errors) == 0, ' | '.join(errors[:3]))
        await ctx.close()

        ctx, page, errors = await open_ctx(b, 390, 844)
        home = await page.inner_text('body')
        banned = ['결제', '요금제', '구독', '19,900', '24,900', '풀패키지', '가림 확인']
        found = [w for w in banned if w in home]
        ok('첫 화면 결제·수퍼비전 문구 0건', not found, ','.join(found))
        pur = await page.evaluate(PURPLE)
        ok('첫 화면 보라 0건', len(pur) == 0, json.dumps(pur, ensure_ascii=False)[:110])
        await page.screenshot(path=os.path.join(OUT, 'm390-home.png'))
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
              open(os.path.join(OUT, 'qa-cont.json'), 'w'), ensure_ascii=False, indent=1)
    return 0 if not failed else 1


raise SystemExit(asyncio.run(main()))
