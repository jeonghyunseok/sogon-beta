#!/usr/bin/env python3
"""
app-icons.py — 손그림 마크로 앱 아이콘 · OG 카드 만들기

  icon.svg            (512, 둥근 모서리 118)
  icon-192/512.png    (둥근 모서리, 모서리 투명)
  icon-maskable-512   (안전 영역 안쪽, 꽉 찬 크림 배경)
  apple-touch-icon    (180, 꽉 찬 정사각형)
  og-image.png        (1200×630 공유 카드 — 마크 + 명조 워드마크 + 참새)

  python3 scripts/app-icons.py
"""
import asyncio
import base64
import json
import os
import sys

# 로컬 검증용 시스템 라이브러리(헤드리스 크롬) — 프로젝트 밖 .sys 에 있을 때만 붙입니다.
_HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(_HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"

from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARKS = os.path.join(ROOT, "art-src", "marks")
FONT = os.path.join(ROOT, "art-src", "sogon-serif.woff")

D = json.load(open(os.path.join(MARKS, "mark-c4-glyph.json"), encoding="utf-8"))["d"]


def tile_svg(radius, glyph_scale, ids="a"):
    s = glyph_scale
    tx = 256 - 50 * s
    ty = 256 - 50 * s
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="소곤 — 상담 축어록">
  <defs>
    <radialGradient id="bg{ids}" cx="30%" cy="10%" r="98%">
      <stop offset="0" stop-color="#FFFDF8"/>
      <stop offset="1" stop-color="#F6E9D2"/>
    </radialGradient>
    <radialGradient id="wash{ids}" cx="48%" cy="54%" r="52%">
      <stop offset="0" stop-color="#E4893F" stop-opacity="0.20"/>
      <stop offset="1" stop-color="#E4893F" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="{radius}" fill="url(#bg{ids})"/>
  <rect width="512" height="512" rx="{radius}" fill="url(#wash{ids})"/>
  <g transform="translate({tx:.2f} {ty:.2f}) scale({s})">
    <path fill-rule="evenodd" fill="#26282F" d="{D}"/>
  </g>
</svg>'''


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--no-sandbox", "--disable-dev-shm-usage"])

        svg = tile_svg(118, 3.35)
        with open(os.path.join(ROOT, "icon.svg"), "w", encoding="utf-8") as fp:
            fp.write(svg)

        from PIL import Image

        targets = [
            ("icon-192.png", 192, tile_svg(118, 3.35, "b"), True),
            ("icon-512.png", 512, tile_svg(118, 3.35, "c"), True),
            ("icon-maskable-512.png", 512, tile_svg(0, 2.85, "d"), False),
            ("apple-touch-icon.png", 180, tile_svg(0, 3.15, "e"), False),
        ]
        for name, size, markup, transparent in targets:
            # 512 로 한 번 그리고(렌더 안정) 필요한 크기는 PIL 로 줄입니다.
            page = await browser.new_page(viewport={"width": 512, "height": 512}, device_scale_factor=1)
            bg = "transparent" if transparent else "#FBF3E4"
            await page.set_content(
                f"<!doctype html><html><body style='margin:0;background:{bg}'>"
                f"<div style='width:512px;height:512px'>{markup}</div></body></html>")
            await page.wait_for_timeout(250)
            raw = os.path.join(ROOT, "art-src", ".tmp", name)
            await page.screenshot(path=raw, omit_background=transparent,
                                  clip={"x": 0, "y": 0, "width": 512, "height": 512})
            out = os.path.join(ROOT, name)
            img = Image.open(raw).convert("RGBA")
            if size != 512:
                img = img.resize((size, size), Image.LANCZOS)
            img.save(out, optimize=True)
            print(f"✓ {name}  {size}px  {os.path.getsize(out) / 1024:.0f}KB")
            await page.close()

        # ── OG 카드 ──────────────────────────────────────────
        font_b64 = base64.b64encode(open(FONT, "rb").read()).decode() if os.path.exists(FONT) else ""
        char_b64 = ""
        char_path = os.path.join(ROOT, "art-src", ".tmp", "sparrow.webp")
        if os.path.exists(char_path):
            char_b64 = base64.b64encode(open(char_path, "rb").read()).decode()

        html = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
          @font-face {{ font-family:'SogonSerif'; src:url(data:font/woff;base64,{font_b64}) format('woff'); font-weight:400 800; }}
          * {{ box-sizing:border-box; }}
          body {{ margin:0; width:1200px; height:630px; overflow:hidden;
                 font-family:'Noto Sans CJK KR','Noto Sans KR',sans-serif;
                 background: radial-gradient(120% 90% at 18% 6%, #FFFDF8 0%, #FAF3E6 46%, #F1E7D4 100%); }}
          .wrap {{ position:relative; width:1200px; height:630px; padding:64px 68px; display:flex; flex-direction:column; }}
          .top {{ display:flex; align-items:center; gap:16px; }}
          .mark {{ width:96px; height:96px; border-radius:26px; background:#FFFCF6; box-shadow:0 10px 26px rgba(60,40,16,.13), 0 0 0 1px rgba(60,40,16,.06); display:grid; place-items:center; }}
          .brand {{ display:flex; align-items:baseline; gap:12px; }}
          .brand b {{ font-family:'SogonSerif',serif; font-size:46px; font-weight:600; color:#20222B; letter-spacing:.01em; }}
          .brand i {{ font-style:normal; font-size:15px; letter-spacing:.34em; color:#8A8272; font-weight:700; }}
          h1 {{ margin:52px 0 0; font-size:66px; line-height:1.18; letter-spacing:-.045em; color:#191F28; font-weight:800; }}
          h1 em {{ font-style:normal; color:#C2601F; }}
          .sub {{ margin:22px 0 0; font-size:25px; line-height:1.55; color:#5A5347; letter-spacing:-.02em; max-width:660px; }}
          .chips {{ margin-top:auto; display:flex; gap:10px; }}
          .chip {{ display:inline-flex; align-items:center; gap:8px; height:44px; padding:0 18px; border-radius:999px;
                  background:rgba(255,255,255,.72); border:1px solid rgba(60,40,16,.10); font-size:19px; font-weight:650; color:#3A3428; }}
          .dot {{ width:9px; height:9px; border-radius:50%; background:#C2601F; }}
          .art {{ position:absolute; right:52px; bottom:26px; width:400px; height:400px; }}
          .art img {{ width:100%; height:100%; object-fit:contain; filter:drop-shadow(0 18px 26px rgba(60,40,16,.16)); }}
          .url {{ position:absolute; right:70px; top:74px; font-size:16px; letter-spacing:.02em; color:#9A9282; font-weight:600; }}
        </style></head><body>
          <div class="wrap">
            <div class="top">
              <span class="mark">{tile_svg(26, 3.1, "og").replace('width="512" height="512"', 'width="96" height="96"')}</span>
              <span class="brand"><b>소곤</b><i>SOGON</i></span>
            </div>
            <h1>녹음 하나면<br><em>축어록·상담일지</em>까지</h1>
            <p class="sub">개인정보를 먼저 가리고, 음성은 이 기기 안에서.<br>로그인도 결제도 없이 쓰는 상담 기록 도구.</p>
            <div class="chips">
              <span class="chip"><span class="dot"></span>무료 베타</span>
              <span class="chip">상담 · 연구 · 법률 · HR · 입시 5가지 모드</span>
              <span class="chip">한국어 / English</span>
            </div>
            <span class="url">jeonghyunseok.github.io/sogon-beta</span>
            <div class="art">{f'<img src="data:image/webp;base64,{char_b64}" alt="">' if char_b64 else ''}</div>
          </div></body></html>"""
        page = await browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        await page.set_content(html)
        await page.wait_for_timeout(450)
        out = os.path.join(ROOT, "og-image.png")
        await page.screenshot(path=out, clip={"x": 0, "y": 0, "width": 1200, "height": 630})
        print(f"✓ og-image.png  1200×630  {os.path.getsize(out) / 1024:.0f}KB")
        await page.close()
        await browser.close()


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
