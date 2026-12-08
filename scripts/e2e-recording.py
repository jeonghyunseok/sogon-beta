#!/usr/bin/env python3
"""
v0.9.4 녹음 스튜디오 검증 — 가짜 마이크 + 가짜 받아쓰기로 실시간 UI 확인
----------------------------------------------------------------------
  · REC 펄스 · tabular 타이머 · 일시정지 표시
  · AnalyserNode 레벨에 반응하는 실시간 파형(캔버스 픽셀이 실제로 변하는지)
  · 확정 문장/중간 문장 구분 · 자동 스크롤 · 빈 상태 안내
  · 일시정지/재개 · 중요 순간 북마크 · 취소 확인 · 완료 CTA
  · 데스크톱 1280 · 모바일 390 스크린샷

  python3 build.py
  python3 scripts/e2e-recording.py
"""
import asyncio
import json
import math
import os
import struct
import sys
import wave

from playwright.async_api import async_playwright

BASE = "http://127.0.0.1:8799/index.html"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "shots-v094")
TONE = os.path.join(ROOT, ".probe", "rec-tone.wav")

checks = []
fails = []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        fails.append(label)


def make_tone(path, seconds=200, rate=16000):
    """가짜 마이크 입력 — 말소리처럼 음절 리듬·쉼이 있는 파형.
    (단순 사인톤은 브라우저의 잡음 억제가 '소음'으로 보고 눌러 버립니다.)"""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    frames = bytearray()
    for i in range(rate * seconds):
        t = i / rate
        syl = 0.5 + 0.5 * math.sin(2 * math.pi * 4.2 * t)
        pause = 1.0 if (t % 3.2) < 2.4 else 0.0
        f0 = 120 + 30 * math.sin(2 * math.pi * 0.8 * t)
        v = 0.6 * math.sin(2 * math.pi * f0 * t) + 0.3 * math.sin(2 * math.pi * 2 * f0 * t) + 0.15 * math.sin(2 * math.pi * 3 * f0 * t)
        val = int(16000 * syl * pause * v)
        frames += struct.pack("<h", max(-32767, min(32767, val)))
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(bytes(frames))
    return path


# 브라우저가 Web Speech 를 지원하지 않는 헤드리스 환경에서, 실제 앱 경로(speechCtor)를
# 그대로 타도록 최소 스텁을 끼웁니다. 앱 코드는 손대지 않습니다.
SPEECH_STUB = r"""
(() => {
  const sentences = [
    '오늘은 지난주 이야기부터 해 볼까요.',
    '요즘 잠을 잘 못 자고 있어요.',
    '회사에서 있었던 일이 계속 떠올라요.',
    '아침에 일어나는 게 제일 힘들어요.',
    '그래도 산책은 꾸준히 하고 있어요.',
    '주말에는 친구를 만나 볼 생각이에요.',
  ];
  let idx = 0;
  class FakeRecognition {
    constructor() { this.lang = 'ko-KR'; this.continuous = true; this.interimResults = true; this._timers = []; }
    start() {
      this._stopped = false;
      let turn = 0;
      const emit = () => {
        if (this._stopped) return;
        const cur = sentences[idx % sentences.length];
        // 중간 결과 → 확정 결과 순서로, 실제 인식기처럼 조금씩.
        const interim = cur.slice(0, Math.max(3, Math.floor(cur.length / 2)));
        this.onresult && this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: interim }], { isFinal: false })] });
        this._timers.push(setTimeout(() => {
          if (this._stopped) return;
          this.onresult && this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: cur }], { isFinal: true })] });
          idx += 1;
          turn += 1;
          if (turn < 12) this._timers.push(setTimeout(emit, 700));
        }, 700));
        this._timers.push(setTimeout(emit, 2100));
      };
      emit();
    }
    stop() {
      this._stopped = true;
      (this._timers || []).forEach(clearTimeout);
      this._timers = [];
      this.onend && this.onend();
    }
  }
  window.SpeechRecognition = FakeRecognition;
  window.webkitSpeechRecognition = FakeRecognition;
})();
"""


async def canvas_sig(page):
    return await page.evaluate("""() => {
      const c = document.getElementById('wave');
      if (!c) return null;
      const ctx = c.getContext('2d');
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, lit = 0;
      for (let i = 3; i < d.length; i += 4 * 37) { sum += d[i]; if (d[i] > 8) lit += 1; }
      return { sum, lit };
    }""")


async def run_round(b, width, height, tag):
    print(f"\n■ 녹음 스튜디오 — {tag} {width}×{height}")
    ctx = await b.new_context(viewport={"width": width, "height": height}, permissions=["microphone"],
                              is_mobile=width < 500, has_touch=width < 500)
    page = await ctx.new_page()
    errs = []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: errs.append(m.text) if m.type == "error" and "Failed to load resource" not in m.text else None)
    await page.add_init_script(SPEECH_STUB)
    await page.route("https://cdn.jsdelivr.net/**", lambda r: r.abort())
    await page.goto(BASE)
    await page.wait_for_timeout(800)

    # 첫 화면에 녹음 진입이 있어야 합니다(빼지 말 것).
    home_has = await page.locator('[data-action="start:mic"]').count()
    ok(home_has >= 1, f"[{tag}] 첫 화면에 ‘바로 녹음하기’ 유지")

    await page.click('[data-action="start:mic"]')
    await page.wait_for_timeout(1500)
    ok(await page.locator(".mic-live").count() == 1, f"[{tag}] 녹음 중 화면(mic-live)")
    ok((await page.inner_text(".rec-live")).strip().startswith("REC"), f"[{tag}] REC 인디케이터", (await page.inner_text(".rec-live")).strip())
    ok(await page.locator(".rec-pulse").count() == 1, f"[{tag}] REC 펄스 점")
    t1 = await page.inner_text("#rec-timer")
    ok(bool(__import__("re").match(r"^\d{2}:\d{2}$", t1.strip())), f"[{tag}] 타이머 표기 MM:SS", t1)
    num = await page.evaluate("() => getComputedStyle(document.querySelector('#rec-timer')).fontVariantNumeric")
    ok("tabular" in num or "tnum" in num, f"[{tag}] 타이머 tabular-nums", num)
    await page.wait_for_timeout(2100)
    t2 = await page.inner_text("#rec-timer")
    ok(t2 != t1, f"[{tag}] 타이머가 실제로 흐름", f"{t1} → {t2}")

    # 파형 — 픽셀이 실제로 그려지고, 시간에 따라 변해야 합니다.
    s1 = await canvas_sig(page)
    await page.wait_for_timeout(700)
    s2 = await canvas_sig(page)
    ok(s1 and s1["lit"] > 5, f"[{tag}] 파형이 캔버스에 그려짐", str(s1))
    ok(s1 and s2 and (s1["sum"] != s2["sum"] or s1["lit"] != s2["lit"]), f"[{tag}] 파형이 입력 레벨에 따라 움직임", f"{s1} → {s2}")

    # 실시간 받아쓰기 — 확정/중간 구분 (중간 결과는 짧게 스쳐 지나가므로 잠깐 기다려 잡습니다)
    finals = 0
    interim = 0
    for _ in range(30):
        finals = await page.locator("#live-transcript .lt-final").count()
        interim = await page.locator("#live-transcript .lt-interim").count()
        if finals >= 1 and interim >= 1:
            break
        await page.wait_for_timeout(200)
    ok(finals >= 1, f"[{tag}] 확정 문장이 표시됨", str(finals))
    ok(interim >= 1, f"[{tag}] 듣는 중인 문장(interim) 구분 표시", str(interim))
    style_final = await page.evaluate("() => getComputedStyle(document.querySelector('.lt-final')).fontStyle") if finals else ""
    style_int = await page.evaluate("() => getComputedStyle(document.querySelector('.lt-interim')).fontStyle") if interim else ""
    ok(style_int == "italic" and style_final != "italic", f"[{tag}] 확정=정체, 중간=이탤릭", f"{style_final}/{style_int}")
    await page.wait_for_timeout(2600)
    scrolled = await page.evaluate("() => { const b=document.querySelector('#live-transcript'); return b.scrollHeight - b.scrollTop - b.clientHeight; }")
    ok(scrolled < 24, f"[{tag}] 새 문장이 오면 자동으로 아래로 스크롤", f"남은 거리 {scrolled:.0f}px")
    await page.screenshot(path=f"{OUT}/rec-{tag}-live.png")

    # 일시정지 — 상태·타이머·파형
    await page.click('[data-action="rec:pause"]')
    await page.wait_for_timeout(600)
    ok(await page.locator(".rec-live.paused").count() == 1, f"[{tag}] 일시정지 상태 표시")
    ok("일시정지" in await page.inner_text(".rec-live"), f"[{tag}] 일시정지 문구", (await page.inner_text(".rec-live")).strip())
    tp1 = await page.inner_text("#rec-timer")
    await page.wait_for_timeout(2200)
    tp2 = await page.inner_text("#rec-timer")
    ok(tp1 == tp2, f"[{tag}] 일시정지 중 타이머 정지", f"{tp1} == {tp2}")
    ok(await page.locator(".mic-live.paused").count() == 1, f"[{tag}] 화면도 일시정지 스타일")
    await page.screenshot(path=f"{OUT}/rec-{tag}-paused.png")

    # 재개
    await page.click('[data-action="rec:resume"]')
    await page.wait_for_timeout(2100)
    ok(await page.locator(".rec-live.paused").count() == 0, f"[{tag}] 재개하면 REC 로 복귀")
    tr2 = await page.inner_text("#rec-timer")
    ok(tr2 != tp2, f"[{tag}] 재개 후 타이머가 다시 흐름", f"{tp2} → {tr2}")

    # 중요 순간
    await page.click('[data-action="rec:mark"]')
    await page.wait_for_timeout(2300)
    await page.click('[data-action="rec:mark"]')
    await page.wait_for_timeout(300)
    n = (await page.inner_text("#rec-mark-n")).strip()
    ok(n == "2", f"[{tag}] 중요 순간 2개 표시", n)
    toast = await page.inner_text(".toast") if await page.locator(".toast").count() else ""
    ok(bool(__import__("re").search(r"\d{2}:\d{2}", toast)), f"[{tag}] 북마크 시각을 토스트로", toast[:40])
    await page.screenshot(path=f"{OUT}/rec-{tag}-marked.png")

    # 취소 → 확인 창 → 계속 녹음
    await page.click('[data-action="rec:cancel"]')
    await page.wait_for_timeout(500)
    ok(await page.locator('[data-action="dialog:cancel"]').count() == 1, f"[{tag}] 취소는 확인을 먼저 받음")
    await page.screenshot(path=f"{OUT}/rec-{tag}-cancel.png")
    await page.click('[data-action="dialog:cancel"]')
    await page.wait_for_timeout(500)
    ok(await page.locator(".mic-live").count() == 1, f"[{tag}] ‘계속 녹음’이면 녹음이 이어짐")

    # 취소 확정 → 아무 것도 저장되지 않음
    await page.click('[data-action="rec:cancel"]')
    await page.wait_for_timeout(400)
    await page.click('[data-action="dialog:ok"]')
    await page.wait_for_timeout(900)
    ok(await page.locator(".mic-live").count() == 0, f"[{tag}] 취소 확정 시 녹음 화면이 닫힘")
    ok(await page.locator(".rec-big").count() == 1, f"[{tag}] 취소 후 다시 시작 버튼")
    ok(await page.locator(".sess-head").count() == 0, f"[{tag}] 취소한 녹음으로 회기가 만들어지지 않음")

    # 다시 녹음 → 완료 CTA
    await page.click('[data-action="rec:start"]')
    await page.wait_for_timeout(2500)
    ok(await page.locator(".rec-done").count() == 1, f"[{tag}] 완료 CTA(녹음 끝내고 정리하기)")
    done_style = await page.evaluate("() => { const b=document.querySelector('.rec-done'); const s=getComputedStyle(b); return {w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height, bg: s.backgroundColor}; }")
    ok(done_style["h"] >= 46, f"[{tag}] 완료 버튼 터치 영역 46px 이상", str(done_style["h"]))
    if width < 500:
        ok(done_style["w"] >= width * 0.7, f"[{tag}] 완료 버튼이 가로 폭을 넓게 사용", f"{done_style['w']:.0f}px")
    await page.click('[data-action="rec:stop"]')
    await page.wait_for_timeout(2500)
    ok(await page.locator(".mic-live").count() == 0, f"[{tag}] 완료하면 녹음 화면 종료")
    ok(not errs, f"[{tag}] 페이지/콘솔 오류 0건", json.dumps(errs[:2], ensure_ascii=False)[:120])
    await ctx.close()


async def main():
    os.makedirs(OUT, exist_ok=True)
    make_tone(TONE)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=[
            "--use-fake-device-for-media-stream",
            "--use-fake-ui-for-media-stream",
            f"--use-file-for-fake-audio-capture={TONE}",
        ])
        try:
            await run_round(b, 1280, 900, "데스크톱")
            await run_round(b, 390, 844, "모바일")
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
