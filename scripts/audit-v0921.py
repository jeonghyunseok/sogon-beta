#!/usr/bin/env python3
"""
qa-audit-v0921.py — v0.9.21 전수 대비 · 플레이스홀더 · 넘침 감사

  python3 build.py
  python3 scripts/qa-audit.py [scene...]

실제 Chromium 으로 화면을 돌면서
  1) 글자/버튼 대비 (WCAG 2.1 AA: 본문 4.5:1, 큰 글자 3:1, 아이콘 3:1)
  2) 플레이스홀더 잘림·씹힘·대비
  3) 가로 넘침 · 글자 잘림 · 버튼 줄바꿈
을 계산된 스타일로 검사합니다. 결과는 shots-v0911/audit.json.
"""
import asyncio
import functools
import http.server
import json
import os
import socketserver
import sys
import threading

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
DIST = os.path.join(ROOT, "dist")
OUT = os.path.join(ROOT, "shots-v0921")
PORT = 8825
BASE = f"http://127.0.0.1:{PORT}/index.html"

SPEECH_STUB = r"""
(() => {
  const sentences = ['오늘은 지난주 이야기부터 해 볼까요.', '요즘 잠을 잘 못 자고 있어요.',
    '회사에서 있었던 일이 계속 떠올라요.', '아침에 일어나는 게 제일 힘들어요.',
    '그래도 산책은 꾸준히 하고 있어요.', '주말에는 친구를 만나 볼 생각이에요.'];
  let idx = 0;
  class FakeRecognition {
    constructor() { this.lang='ko-KR'; this.continuous=true; this.interimResults=true; this._timers=[]; }
    start() {
      this._stopped = false; let turn = 0;
      const emit = () => {
        if (this._stopped) return;
        const cur = sentences[idx % sentences.length];
        this.onresult && this.onresult({ resultIndex:0, results:[Object.assign([{transcript: cur}], {isFinal:true})] });
        idx += 1; turn += 1;
        if (turn < 8) this._timers.push(setTimeout(emit, 500));
      };
      emit();
    }
    stop() { this._stopped = true; (this._timers||[]).forEach(clearTimeout); this._timers=[]; this.onend && this.onend(); }
    abort() { this.stop(); }
  }
  window.SpeechRecognition = FakeRecognition; window.webkitSpeechRecognition = FakeRecognition;
})();
"""

# ------------------------------------------------------------------ 감사 코드 (브라우저에서 실행)
AUDIT_JS = r"""
() => {
  const parse = (c) => {
    if (!c) return null;
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(',').map((x) => parseFloat(x.trim()));
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  const over = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
  };
  const ratio = (a, b) => {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const bgOf = (el) => {
    let node = el;
    let acc = null;
    while (node && node !== document.documentElement) {
      const st = getComputedStyle(node);
      if (st.backgroundImage && st.backgroundImage !== 'none') {
        // 그라데이션 배경은 평균색을 알 수 없으니 표시만 하고 부모 배경으로 계속
        acc = acc; // no-op
      }
      const c = parse(st.backgroundColor);
      if (c && c.a > 0) {
        acc = acc ? over(acc, c) : c;
        if (acc.a >= 0.999) return acc;
      }
      node = node.parentElement;
    }
    const bodyBg = parse(getComputedStyle(document.body).backgroundColor);
    const base = bodyBg && bodyBg.a > 0 ? bodyBg : { r: 255, g: 255, b: 255, a: 1 };
    return acc ? over(acc, base) : base;
  };

  const visible = (el) => {
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.display === 'none' || parseFloat(st.opacity) < 0.08) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    return true;
  };

  const describe = (el) => {
    const cls = (el.className && typeof el.className === 'string') ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : '';
    const id = el.id ? '#' + el.id : '';
    const txt = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 42);
    return (el.tagName.toLowerCase() + id + cls + (txt ? ` "${txt}"` : '')).slice(0, 120);
  };

  const out = { contrast: [], placeholder: [], overflow: [], clipped: [], smallTargets: [], missingAria: [] };

  const all = [...document.querySelectorAll('body *')];
  for (const el of all) {
    if (!visible(el)) continue;
    // 화면에는 보이지 않고 스크린리더에만 읽히는 글자(.sr-only)는 잘림·대비 검사에서 빠집니다.
    if (el.closest('.sr-only')) continue;
    // ---- 텍스트 대비 (자식 요소가 아니라 자기 텍스트를 가진 요소만)
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    const ownText = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    const decorative = /^[·•|/\\,\-–—:()\\s]+$/.test(ownText);
    if (own && !decorative) {
      const st = getComputedStyle(el);
      const fg = parse(st.color);
      // 요소 자신과 조상의 불투명도까지 반영한 실제 색
      let op = 1, node = el;
      while (node && node !== document.documentElement) { op *= parseFloat(getComputedStyle(node).opacity); node = node.parentElement; }
      if (fg) { fg.a *= op;
        const bg = bgOf(el);
        const eff = fg.a < 1 ? over(fg, bg) : fg;
        const cr = ratio(eff, bg);
        const size = parseFloat(st.fontSize);
        const bold = parseInt(st.fontWeight, 10) >= 700;
        const large = size >= 24 || (bold && size >= 18.66);
        const need = large ? 3 : 4.5;
        if (cr < need) {
          out.contrast.push({
            sel: describe(el), ratio: +cr.toFixed(2), need,
            color: st.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
            size, weight: st.fontWeight, text: (el.innerText || '').trim().slice(0, 60),
          });
        }
      }
    }
    // ---- 버튼·아이콘 그래픽 대비 (테두리/아이콘 색)
    if (el.matches('button, .btn, .chip, [role="button"], .ic')) {
      const st = getComputedStyle(el);
      const cs = parse(st.color);
      const bc = parse(st.borderTopColor);
      const bw = parseFloat(st.borderTopWidth);
      const bg = bgOf(el);
      if (cs && cs.a > 0.05 && !own) {
        const cr = ratio(cs.a < 1 ? over(cs, bg) : cs, bg);
        if (cr < 3) out.contrast.push({ sel: describe(el), ratio: +cr.toFixed(2), need: 3, kind: 'icon', color: st.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})` });
      }
    }
    // ---- 플레이스홀더
    if (el.matches('input, textarea')) {
      const ph = el.getAttribute('placeholder');
      if (ph) {
        const st = getComputedStyle(el);
        const size = parseFloat(st.fontSize);
        const lh = parseFloat(st.lineHeight) || size * 1.4;
        const padT = parseFloat(st.paddingTop), padB = parseFloat(st.paddingBottom);
        const padL = parseFloat(st.paddingLeft), padR = parseFloat(st.paddingRight);
        const innerW = el.clientWidth - padL - padR;
        const innerH = el.clientHeight - padT - padB;
        // 1) placeholder 색 대비
        const phColor = parse(getComputedStyle(el, '::placeholder').color) || parse(st.color);
        const bg = bgOf(el);
        const cr = ratio(phColor.a < 1 ? over(phColor, bg) : phColor, bg);
        // 2) 한 줄일 때 실제 폭
        const isMulti = el.tagName === 'TEXTAREA';
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = `${st.fontStyle} ${st.fontWeight} ${size}px ${st.fontFamily}`;
        const textW = ctx.measureText(ph).width;
        const fitsOneLine = textW <= innerW + 0.5;
        const linesNeeded = isMulti ? Math.ceil(textW / Math.max(1, innerW)) : 1;
        const needsH = linesNeeded * lh;
        const clippedH = innerH + 0.5 < needsH;
        const clippedW = !isMulti && !fitsOneLine;
        if (cr < 4.5 || clippedW || clippedH) {
          out.placeholder.push({
            sel: describe(el), ph, ratio: +cr.toFixed(2),
            textW: Math.round(textW), innerW: Math.round(innerW), innerH: Math.round(innerH),
            needH: Math.round(needsH), lh: Math.round(lh), size,
            clippedW, clippedH, multi: isMulti,
          });
        }
      }
      // ---- 입력 높이/line-height 씹힘
      const st2 = getComputedStyle(el);
      const size2 = parseFloat(st2.fontSize), lh2 = parseFloat(st2.lineHeight) || size2 * 1.4;
      const padT2 = parseFloat(st2.paddingTop), padB2 = parseFloat(st2.paddingBottom);
      if (!el.tagName || el.tagName === 'INPUT') {
        if (el.clientHeight - padT2 - padB2 + 0.6 < lh2) {
          out.clipped.push({ sel: describe(el), kind: 'input-height', inner: +(el.clientHeight - padT2 - padB2).toFixed(1), lh: +lh2.toFixed(1) });
        }
      }
    }
    // ---- 글자 잘림 (넘치는 텍스트)
    if (own && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') {
      out.clipped.push({ sel: describe(el), kind: 'text-clip-x', scrollW: el.scrollWidth, clientW: el.clientWidth });
    }
    if (own && el.scrollHeight > el.clientHeight + 2 && ['hidden', 'clip'].includes(getComputedStyle(el).overflowY)) {
      out.clipped.push({ sel: describe(el), kind: 'text-clip-y', scrollH: el.scrollHeight, clientH: el.clientHeight });
    }
    // ---- 터치 타깃 (모바일) — 누를 수 있는데 24px 미만
    if (el.matches('button, [role="button"], a, .chip[data-action], summary')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.height < 24 || r.width < 24) && getComputedStyle(el).position !== 'absolute') {
        out.smallTargets.push({ sel: describe(el), w: Math.round(r.width), h: Math.round(r.height) });
      }
    }
  }

  // ---- 문서 가로 넘침
  const de = document.documentElement;
  if (de.scrollWidth > de.clientWidth + 1) out.overflow.push({ where: 'document', sw: de.scrollWidth, cw: de.clientWidth });
  for (const el of all) {
    if (!visible(el)) continue;
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX === 'visible' && el.tagName !== 'HTML' && el.tagName !== 'BODY') {
      const r = el.getBoundingClientRect();
      if (r.width > 40) out.overflow.push({ where: describe(el), sw: el.scrollWidth, cw: el.clientWidth });
    }
  }
  return out;
}
"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(Quiet, directory=DIST)

    class S(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True

    httpd = S(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def shot(page, name):
    os.makedirs(OUT, exist_ok=True)
    await page.screenshot(path=os.path.join(OUT, f"audit-{name}.png"), full_page=True)


async def click(page, sel, wait=350):
    loc = page.locator(sel)
    n = await loc.count()
    target = None
    # 모달이 열려 있으면 모달 안의 요소를 우선합니다(바깥은 inert).
    in_overlay = page.locator(".overlay " + sel)
    if await in_overlay.count():
        loc = in_overlay
        n = await loc.count()
    for i in range(n):
        item = loc.nth(i)
        try:
            if await item.is_visible():
                target = item
                break
        except Exception:
            continue
    if target is None:
        print("    (안 보임)", sel)
        return False
    try:
        await target.click(timeout=2500)
    except Exception:
        return False
    await page.wait_for_timeout(wait)
    return True


SCENES = {}


def scene(name, width=390, height=844, dark=False, lang="ko", steps=()):
    SCENES[name] = {"width": width, "height": height, "dark": dark, "lang": lang, "steps": list(steps)}


scene("home-m", 390, 844)
scene("home-d", 1280, 900)
scene("home-320", 320, 720)
scene("home-dark", 390, 844, dark=True)
scene("home-en", 390, 844, lang="en")
scene("settings", 390, 844, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:settings']", 600)])
scene("settings-dark", 390, 844, dark=True, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:settings']", 600)])
scene("modes", 390, 844, steps=[("click", "[data-action='modal:modes']", 500)])
scene("menu", 390, 844, steps=[("click", "[data-action='modal:menu']", 500)])
scene("menu-dark", 390, 844, dark=True, steps=[("click", "[data-action='modal:menu']", 500)])
scene("recording-dark", 390, 844, dark=True, steps=[("click", "[data-action='start:mic']", 1200)])
scene("clients", 390, 844, steps=[("click", "[data-action='client:open']", 500)])
scene("beta", 390, 844, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:beta']", 600)])
scene("contact", 390, 844, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:contact']", 600)])
scene("sample-session", 390, 844, steps=[("click", "[data-action='start:sample']", 900)])
scene("start-text", 390, 844, steps=[("click", "[data-action='start:text']", 600)])
scene("start-file", 390, 844, steps=[("click", "[data-action='start:advanced']", 600)])
scene("recording", 390, 844, steps=[("click", "[data-action='start:mic']", 1200)])
scene("recording-live", 390, 844, steps=[("click", "[data-action='start:mic']", 900), ("click", "[data-action='rec:start']", 2400)])
scene("rec-live-dark", 390, 844, dark=True, steps=[("click", "[data-action='start:mic']", 900), ("click", "[data-action='rec:start']", 2400)])
scene("session-note", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='tab:note']", 700)])
scene("session-concept", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='tab:concept']", 700)])
scene("session-coach", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='tab:coach']", 900)])
scene("pii", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='modal:pii']", 600)])
scene("export", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='modal:export']", 600)])
scene("audit-modal", 390, 844, steps=[("click", "[data-action='start:sample']", 900), ("click", "[data-action='modal:audit']", 600)])
scene("pricing", 390, 844, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:pricing']", 600)])
scene("security", 390, 844, steps=[("click", "[data-action='modal:security']", 600)])
scene("legal-privacy", 390, 844, steps=[("click", "[data-action='legal:privacy']", 700)])
scene("start-text-focus", 390, 844, steps=[("click", "[data-action='start:text']", 600), ("click", "#paste-text", 300)])
scene("session-m", 360, 780, steps=[("click", "[data-action='start:sample']", 900)])
scene("session-d", 1280, 900, steps=[("click", "[data-action='start:sample']", 900)])
scene("sample-320", 320, 720, steps=[("click", "[data-action='start:sample']", 900)])
scene("en-session", 390, 844, lang="en", steps=[("click", "[data-action='start:sample']", 900)])
MFILL = []
for _n in ("김서연", "박준호", "이수민", "최다은", "정하람", "윤지우"):
    MFILL += [("click", "[data-action='client:open']", 420), ("fill", "#cl-name", _n, 120), ("click", "[data-action='client:create']", 360)]
scene("home-six", 390, 844, steps=MFILL)
scene("home-six-dark", 390, 844, dark=True, steps=MFILL)
scene("home-six-320", 320, 780, steps=MFILL)
scene("home-en", 390, 844, lang="en")
scene("home-en-320", 320, 780, lang="en")
scene("home-dark", 1280, 900, dark=True)
scene("session-dark-d", 1280, 900, dark=True, steps=[("click", "[data-action='start:sample']", 900)])
scene("home-six-d", 1280, 900, steps=MFILL)
scene("home-six-dark-d", 1280, 900, dark=True, steps=MFILL)
scene("workbench-d", 1280, 900, steps=[("click", "[data-action='start:file']", 700), ("click", "[data-action='modal:close']", 450)])
scene("recording-d", 1280, 900, steps=[("click", "[data-action='start:file']", 500), ("click", "[data-action='modal:close']", 400), ("click", "[data-action='itab:mic']", 400), ("click", "[data-action='rec:start']", 2200)])
scene("settings-light-320", 320, 780, steps=[("click", "[data-action='modal:menu']", 500), ("click", "[data-action='modal:settings']", 600)])


async def run_scene(browser, name, cfg):
    ctx = await browser.new_context(viewport={"width": cfg["width"], "height": cfg["height"]}, device_scale_factor=2, is_mobile=cfg["width"] < 600, has_touch=cfg["width"] < 600)
    await ctx.add_init_script(SPEECH_STUB)
    await ctx.add_init_script(
        "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s', lang:'%s'}));}catch(e){}"
        % ("dark" if cfg["dark"] else "light", cfg["lang"]))
    page = await ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    await page.goto(BASE)
    await page.wait_for_timeout(800)
    if cfg["dark"] and await page.locator("html[data-theme='dark']").count() == 0:
        await page.evaluate("() => document.documentElement.setAttribute('data-theme','dark')")
        await page.wait_for_timeout(200)
    steps_ok = []
    for step in cfg["steps"]:
        if step[0] == "click":
            steps_ok.append((step[1], await click(page, step[1], step[2] if len(step) > 2 else 260)))
        elif step[0] == "fill":
            try:
                await page.fill(step[1], step[2], timeout=2500)
                await page.wait_for_timeout(step[3] if len(step) > 3 else 200)
                steps_ok.append((step[1], True))
            except Exception:
                steps_ok.append((step[1], False))
        elif step[0] == "eval":
            await page.evaluate(step[1])
            await page.wait_for_timeout(step[2] if len(step) > 2 else 300)
    has_overlay = await page.evaluate("() => !!document.querySelector('.overlay')")
    await shot(page, name)
    data = await page.evaluate(AUDIT_JS)
    data["overlay"] = has_overlay
    data["modalTitle"] = await page.evaluate("() => { const h = document.querySelector('.overlay .m-head h2, .overlay .modal h2'); return h ? h.textContent.trim() : ''; }")
    data["steps"] = steps_ok
    data["scene"] = name
    data["errors"] = errors
    await ctx.close()
    return data


async def main():
    only = sys.argv[1:]
    httpd = serve()
    results = []
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for name, cfg in SCENES.items():
            if only and name not in only:
                continue
            try:
                data = await run_scene(browser, name, cfg)
            except Exception as e:  # noqa: BLE001
                data = {"scene": name, "error": str(e), "contrast": [], "placeholder": [], "overflow": [], "clipped": [], "smallTargets": [], "errors": []}
            results.append(data)
            print(
                f"[{name}] contrast={len(data.get('contrast', []))} placeholder={len(data.get('placeholder', []))} "
                f"overflow={len(data.get('overflow', []))} clipped={len(data.get('clipped', []))} "
                f"small={len(data.get('smallTargets', []))} err={len(data.get('errors', []))} "
                f"modal={data.get('modalTitle') or ('Y' if data.get('overlay') else '-')}"
            )
        await browser.close()
    httpd.shutdown()
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "audit.json")
    merged = {}
    if os.path.exists(path):
        try:
            for row in json.load(open(path, encoding="utf-8")):
                merged[row.get("scene")] = row
        except Exception:
            merged = {}
    for row in results:
        merged[row.get("scene")] = row
    with open(path, "w", encoding="utf-8") as fp:
        json.dump(list(merged.values()), fp, ensure_ascii=False, indent=1)
    print(f"\n→ {os.path.relpath(os.path.join(OUT, 'audit.json'), ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
