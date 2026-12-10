#!/usr/bin/env python3
"""v0.9.20 공유 카드(OG 이미지) — 1200×630.

지금 화면(v0.9.19 따뜻한 크림·테라코타·에스프레소)과 같은 재료만 씁니다.
  · 바탕: 크림 (#FFF7EC → #FFEBD6)
  · 그림: 첫 화면 배너와 같은 일러스트(언덕·잎·말풍선 인형) — art-src/banner-c2-crop.webp
  · 로고: 앱 아이콘(클레이 말풍선 인형) + '소곤 SOGON' 워드마크
  · 글자: Noto Sans CJK KR
2배(2400×1260)로 그린 뒤 Lanczos 로 줄여 가장자리를 곱게 만듭니다.

  python3 scripts/og-v0920.py
"""
import asyncio
import base64
import os
import sys

from PIL import Image

LIBS = '/workspace/.sys/libs/usr/lib/x86_64-linux-gnu'
if os.path.isdir(LIBS):
    os.environ['LD_LIBRARY_PATH'] = LIBS + ':' + LIBS + '/nss'
from playwright.async_api import async_playwright  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BANNER = os.path.join(ROOT, 'art-src', 'banner-c2-crop.webp')
ICON = os.path.join(ROOT, 'icon-192.png')
OUT = os.path.join(ROOT, 'og-image.png')
PREVIEW = os.path.join(ROOT, 'shots-v0920', 'og-preview-2x.png')


def data_uri(path, mime):
    with open(path, 'rb') as fp:
        return 'data:%s;base64,%s' % (mime, base64.b64encode(fp.read()).decode())


HTML = """<!doctype html>
<html lang="ko"><head><meta charset="utf-8">
<style>
  @page { margin: 0; }
  html, body { margin: 0; padding: 0; }
  .card {
    position: relative; width: 1200px; height: 630px; overflow: hidden;
    background: linear-gradient(118deg, #FFFAF3 0%, #FFF7EC 46%, #FFEFDD 100%);
    font-family: 'Noto Sans CJK KR', 'Noto Sans KR', sans-serif;
    color: #2A1A12;
  }
  .art {
    position: absolute; right: -58px; top: 0; width: 760px; height: 630px;
    background: url('__BANNER__') no-repeat right bottom / cover;
  }
  .art::after {
    content: ''; position: absolute; inset: 0;
    background: linear-gradient(90deg, #FFF8EF 0%, rgba(255,248,239,0.86) 26%, rgba(255,246,236,0) 62%);
  }
  .grain {
    position: absolute; inset: 0; opacity: .5;
    background-image: radial-gradient(rgba(146,92,52,.05) 1px, transparent 1px);
    background-size: 3px 3px;
  }
  .copy { position: absolute; left: 84px; top: 84px; width: 660px; }
  .brand { display: flex; align-items: center; gap: 16px; }
  .brand img { width: 74px; height: 74px; border-radius: 22px; box-shadow: 0 10px 22px rgba(146,92,52,.18); }
  .word { display: flex; align-items: baseline; gap: 10px; }
  .word b { font-size: 40px; font-weight: 800; letter-spacing: -.055em; color: #241A13; }
  .word i { font-style: normal; font-size: 15px; font-weight: 700; letter-spacing: .2em; color: #B4593C; }
  .pill {
    display: inline-flex; align-items: center; gap: 8px; margin-top: 44px;
    padding: 8px 16px; border-radius: 999px;
    background: rgba(188, 72, 48, .10); color: #9E3A26;
    font-size: 17px; font-weight: 700; letter-spacing: -.01em;
  }
  .pill span.dot { width: 7px; height: 7px; border-radius: 50%; background: #BC4830; }
  h1 { margin: 20px 0 0; font-size: 54px; line-height: 1.24; font-weight: 800; letter-spacing: -.05em; color: #241A13; white-space: nowrap; }
  h1 em { font-style: normal; color: #BC4830; }
  .sub { margin-top: 24px; font-size: 22px; font-weight: 500; color: #6F5A4B; letter-spacing: -.02em; }
  .sub b { font-weight: 700; color: #3E2A1E; }
  .rule { width: 64px; height: 4px; border-radius: 2px; background: #BC4830; margin-top: 30px; opacity: .85; }
  .chips { display: flex; gap: 8px; margin-top: 22px; }
  .chips span {
    padding: 7px 13px; border-radius: 9px; background: rgba(255,255,255,.72);
    border: 1px solid rgba(146,92,52,.16); color: #6F5A4B; font-size: 15px; font-weight: 600;
  }
</style></head>
<body>
  <div class="card">
    <div class="art"></div>
    <div class="grain"></div>
    <div class="copy">
      <div class="brand">
        <img src="__ICON__" alt="">
        <div class="word"><b>소곤</b><i>SOGON</i></div>
      </div>
      <div class="pill"><span class="dot"></span>상담사를 위한 기록 도구</div>
      <h1>녹음만 하면<br>축어록·상담일지<em>까지</em></h1>
      <div class="sub"><b>로그인 없이</b> · 음성은 이 기기 안에서 · 지금은 <b>무료 베타</b></div>
      <div class="rule"></div>
      <div class="chips"><span>사례개념화</span><span>수퍼비전 질문</span><span>한국어 · English</span></div>
    </div>
  </div>
</body></html>
"""


async def main():
    html = HTML.replace('__BANNER__', data_uri(BANNER, 'image/webp')).replace('__ICON__', data_uri(ICON, 'image/png'))
    tmp = os.path.join(ROOT, 'shots-v0920', '_og.html')
    os.makedirs(os.path.dirname(tmp), exist_ok=True)
    with open(tmp, 'w', encoding='utf-8') as fp:
        fp.write(html)
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'])
        page = await b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=2)
        await page.goto('file://' + tmp)
        await page.wait_for_timeout(500)
        await page.screenshot(path=PREVIEW, clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
        await b.close()
    im = Image.open(PREVIEW).convert('RGB')
    im = im.resize((1200, 630), Image.LANCZOS)
    im.save(OUT, 'PNG', optimize=True)
    print('✓', OUT, os.path.getsize(OUT) // 1024, 'KB')
    print('✓', PREVIEW)


asyncio.run(main())
