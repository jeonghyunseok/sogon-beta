#!/usr/bin/env python3
"""
logo-sheet-v0911.py — v0.9.11 최종 로고 시트 (후보 → 확정 → 적용 크기 → 이전 버전 비교)

  python3 scripts/logo-sheet-v0911.py
"""
import asyncio
import base64
import os

_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

ROOT = _HERE
OUT = os.path.join(ROOT, "shots-v0911")


def uri(path):
    with open(path, "rb") as fp:
        return "data:image/png;base64," + base64.b64encode(fp.read()).decode()


def main():
    icon = uri(os.path.join(ROOT, "icon-512.png"))
    maskable = uri(os.path.join(ROOT, "icon-maskable-512.png"))
    apple = uri(os.path.join(ROOT, "apple-touch-icon.png"))
    og = uri(os.path.join(ROOT, "og-image.png"))
    old = uri(os.path.join(ROOT, "shots-v0910", "logo-sheet-v0910.png")) if os.path.exists(
        os.path.join(ROOT, "shots-v0910", "logo-sheet-v0910.png")) else ""
    old_icon = uri(os.path.join(OUT, "prev-icon-512.png")) if os.path.exists(
        os.path.join(OUT, "prev-icon-512.png")) else ""
    cands = "".join(
        f'<img src="{uri(os.path.join(OUT, f"cand-{c}.png"))}" style="width:96px;height:96px;border-radius:14px">'
        for c in ("A", "B", "C", "D", "E", "F")
    )

    fav32 = uri(os.path.join(ROOT, "favicon-32.png"))
    fav16 = uri(os.path.join(ROOT, "favicon-16.png"))
    ladder = [(160, icon), (128, icon), (96, icon), (64, icon), (48, icon), (32, fav32), (16, fav16)]
    sizes = "".join(
        f'<div style="display:flex;flex-direction:column;align-items:center;gap:7px">'
        f'<img src="{src}" style="width:{s}px;height:{s}px;border-radius:{max(4, round(s * 0.22))}px">'
        f'<span style="font:600 11px/1 -apple-system,sans-serif;color:#8A919C">{s}px</span></div>'
        for s, src in ladder
    )

    html = f"""<html><body style="margin:0;background:#F7F6FB;color:#111827;
      font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR',sans-serif">
      <div style="padding:44px 54px 54px;width:1560px;box-sizing:border-box">
        <div style="font:800 11px/1 -apple-system,sans-serif;letter-spacing:.28em;color:#5B4BFF">SOGON · BRAND</div>
        <h1 style="margin:10px 0 6px;font-size:34px;letter-spacing:-.045em;font-weight:800">소곤 v0.9.11 — 하프톤(망점) 캐릭터</h1>
        <p style="margin:0 0 26px;font-size:15px;color:#5B6472">
          인쇄 망점으로 명암을 그린 캐릭터. 점 지름 = 격자 간격 × √(먹 농도), 오른쪽 아래로 갈수록 점이 커지고 끝에서 잉크로 붙습니다.
          16px 파비콘은 점을 성기게 줄이고 눈·입을 굵게 다시 그립니다.</p>

        <div style="display:flex;gap:22px;align-items:stretch">
          <div style="background:#fff;border-radius:22px;padding:26px;box-shadow:0 8px 26px rgba(24,20,60,.06);display:flex;align-items:center;justify-content:center">
            <img src="{icon}" style="width:330px;height:330px;border-radius:74px;box-shadow:0 18px 40px rgba(59,45,196,.22)">
          </div>
          <div style="flex:1;background:#fff;border-radius:22px;padding:24px 26px;box-shadow:0 8px 26px rgba(24,20,60,.06)">
            <div style="font:700 12px/1 -apple-system,sans-serif;color:#8A919C;letter-spacing:.14em;margin-bottom:18px">SIZE LADDER</div>
            <div style="display:flex;align-items:flex-end;gap:20px;flex-wrap:wrap">{sizes}</div>
            <div style="display:flex;align-items:center;gap:26px;margin-top:22px;padding-top:18px;border-top:1px solid #EFF0F4">
              <div style="display:flex;align-items:center;gap:10px"><img src="{fav32}"><span style="font:600 11px/1 -apple-system,sans-serif;color:#8A919C">favicon 32</span></div>
              <div style="display:flex;align-items:center;gap:10px"><img src="{fav16}"><span style="font:600 11px/1 -apple-system,sans-serif;color:#8A919C">favicon 16</span></div>
              <div style="display:flex;align-items:center;gap:9px">
                <img src="{icon}" style="width:30px;height:30px;border-radius:8px">
                <span style="font:800 17px/1 -apple-system,sans-serif;letter-spacing:-.04em">소곤</span>
                <span style="font:700 9px/1 ui-monospace,monospace;letter-spacing:.2em;color:#9BA3AF">SOGON</span>
              </div>
              <div style="display:flex;align-items:center;gap:9px;background:#111827;border-radius:10px;padding:9px 13px">
                <img src="{icon}" style="width:30px;height:30px;border-radius:8px">
                <span style="font:800 17px/1 -apple-system,sans-serif;letter-spacing:-.04em;color:#fff">소곤</span>
              </div>
            </div>
          </div>
        </div>

        <div style="display:flex;gap:22px;margin-top:22px;align-items:flex-start">
          <div style="background:#fff;border-radius:22px;padding:22px;box-shadow:0 8px 26px rgba(24,20,60,.06);
               display:flex;flex-direction:column;align-items:center;gap:10px;width:236px">
            <img src="{maskable}" style="width:190px;height:190px;border-radius:42px">
            <span style="font:600 11px/1.4 -apple-system,sans-serif;color:#8A919C;text-align:center">maskable 512<br>안전 영역 76%</span>
          </div>
          <div style="background:#fff;border-radius:22px;padding:22px;box-shadow:0 8px 26px rgba(24,20,60,.06);
               display:flex;flex-direction:column;align-items:center;gap:10px;width:236px">
            <img src="{apple}" style="width:180px;height:180px;border-radius:40px">
            <span style="font:600 11px/1.4 -apple-system,sans-serif;color:#8A919C;text-align:center">apple-touch 180</span>
          </div>
          <div style="flex:1;background:#fff;border-radius:22px;padding:22px 24px;box-shadow:0 8px 26px rgba(24,20,60,.06)">
            <div style="font:700 12px/1 -apple-system,sans-serif;color:#8A919C;letter-spacing:.14em;margin-bottom:14px">OG 카드</div>
            <img src="{og}" style="width:100%;border-radius:12px;border:1px solid #EFF0F4">
          </div>
        </div>

        <div style="display:flex;gap:22px;margin-top:22px;align-items:flex-start">
          <div style="background:#fff;border-radius:22px;padding:22px 24px;box-shadow:0 8px 26px rgba(24,20,60,.06);flex:1">
            <div style="font:700 12px/1 -apple-system,sans-serif;color:#8A919C;letter-spacing:.14em;margin-bottom:14px">후보 6종 중 1번(도트 버블) 계열 확정</div>
            <div style="display:flex;gap:12px">{cands}</div>
            <div style="font:600 11px/1.5 -apple-system,sans-serif;color:#5B6472;margin-top:12px">
              A 도트 버블 · B 하프톤 타일 · C 닷 오브 · D 리소 두색 · E 속삭임 · F 네거티브 → A를 둥근 몸통 + 짧은 꼬리로 다듬어 확정</div>
          </div>
          {'<div style="background:#fff;border-radius:22px;padding:18px;box-shadow:0 8px 26px rgba(24,20,60,.06);width:300px"><div style="font:700 12px/1 -apple-system,sans-serif;color:#8A919C;letter-spacing:.14em;margin-bottom:10px">v0.9.10 (매끈한 말풍선)</div><img src="' + old_icon + '" style="width:180px;height:180px;border-radius:40px;margin:4px auto 0;display:block"><div style="font:600 12px/1.6 -apple-system,sans-serif;color:#5B6472;margin-top:12px">매끈한 그라데이션 · 눈 점 두 개 · 미소 — 형태는 이어받고 질감만 인쇄 망점으로 바꿨습니다.</div></div>' if old_icon else ''}
        </div>
      </div>
    </body></html>"""

    async def run():
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            page = await browser.new_page(viewport={"width": 1560, "height": 1300}, device_scale_factor=1)
            await page.set_content(html)
            await page.wait_for_timeout(400)
            h = await page.evaluate("document.body.scrollHeight")
            await page.set_viewport_size({"width": 1560, "height": h})
            await page.screenshot(path=os.path.join(OUT, "logo-sheet-v0911.png"), full_page=True)
            await browser.close()

    asyncio.run(run())
    print("✓ shots-v0911/logo-sheet-v0911.png")


if __name__ == "__main__":
    main()
