"""v0.9.19 배너 CTA 시안 렌더 — 실제 배너 위에 버튼 스타일만 바꿔 찍습니다.

  python3 scripts/lab-v0919.py
결과: shots-v0919/lab-*.png
"""
import asyncio
import functools
import http.server
import os
import socketserver
import sys
import threading

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIBS = os.path.abspath(os.path.join(HERE, "..", "..", ".sys", "libs", "usr", "lib", "x86_64-linux-gnu"))
if os.path.isdir(LIBS):
    os.environ["LD_LIBRARY_PATH"] = LIBS + ":" + LIBS + "/nss"
from playwright.async_api import async_playwright  # noqa: E402

DIST = os.path.join(HERE, "dist")
OUT = os.path.join(HERE, "shots-v0919")
os.makedirs(OUT, exist_ok=True)
PORT = 8892

BASE = {
    "brand": """
    .home-banner { --hb-ink:#2A1A12; }
    .hb-hint { font-size:13px; color:#7A5340; font-weight:520; }
    """,
}

VARIANTS = {
    # A — 다크 에스프레소 필 (잉크 톤 · 테라코타 마이크)
    "a-espresso": """
    .hb-cta {
      background:#241E1B; background-image:none; color:#FBF2E8;
      border-radius:14px; min-height:56px; padding:0 18px 0 16px; gap:10px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 1px 2px rgba(36,30,27,.28),
                  0 14px 22px -16px rgba(36,30,27,.85);
      font-weight:680; font-size:1.16rem;
    }
    .hb-cta-ic { color:#F0A97E; }
    .hb-cta-go { opacity:.55; }
    """,
    # B — 테라코타 솔리드 필
    "b-terracotta": """
    .hb-cta {
      background:#BC4830;
      background-image:linear-gradient(180deg,#C9563C 0%,#BC4830 55%,#A83C26 100%);
      color:#fff; border-radius:14px; min-height:56px; padding:0 18px 0 16px; gap:10px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.26), 0 1px 2px rgba(140,52,34,.30),
                  0 16px 24px -16px rgba(150,58,38,.85);
      font-weight:680; font-size:1.16rem;
    }
    .hb-cta-ic { color:rgba(255,255,255,.92); }
    .hb-cta-go { opacity:.7; }
    """,
    # C — 민무늬: 에스프레소 글자 + 테라코타 원형 마이크
    "c-bare": """
    .hb-cta {
      background:none; background-image:none; color:#2A1A12;
      border-radius:0; min-height:56px; padding:0; gap:13px;
      box-shadow:none; font-weight:700; font-size:1.32rem; letter-spacing:-.028em;
    }
    .hb-cta-ic {
      width:54px; height:54px; border-radius:999px; display:grid; place-items:center;
      background:#BC4830; color:#fff;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.24), 0 12px 20px -12px rgba(150,58,38,.9);
    }
    .hb-cta-ic .ic { width:24px; height:24px; }
    .hb-cta-go { display:none; }
    """,
    # D — 크림 유리 알약 (가는 테라코타 테두리 + 작은 마이크 칩)
    "d-glass": """
    .hb-cta {
      background:rgba(255,252,247,.72); background-image:none; color:#33201A;
      border:1px solid rgba(150,90,58,.24); border-radius:999px;
      min-height:56px; padding:0 16px 0 7px; gap:10px;
      box-shadow: inset 0 1px 0 rgba(255,255,255,.9), 0 10px 20px -16px rgba(120,66,40,.55);
      font-weight:660; font-size:1.12rem; backdrop-filter:blur(4px);
    }
    .hb-cta-ic {
      width:42px; height:42px; border-radius:999px; display:grid; place-items:center;
      background:#BC4830; color:#fff;
    }
    .hb-cta-ic .ic { width:20px; height:20px; }
    .hb-cta-go { opacity:.5; color:#7A5340; }
    """,
}


CSS = {"body": ""}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.startswith("/lab.css"):
            body = CSS["body"].encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/css; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.split("?")[0] in ("/", "/index.html"):
            with open(os.path.join(DIST, "index.html"), encoding="utf-8") as fp:
                html = fp.read()
            html = html.replace("</head>", '<link rel="stylesheet" href="/lab.css">\n</head>', 1)
            body = html.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()


def serve():
    handler = functools.partial(Handler, directory=DIST)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main():
    httpd = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--no-sandbox"])
        for vname, css in VARIANTS.items():
            CSS["body"] = BASE["brand"] + css
            for w, h, label, theme in ((390, 844, "390", "light"), (1280, 800, "1280", "light"),
                                       (390, 844, "390-dark", "dark")):
                ctx = await b.new_context(viewport={"width": w, "height": h},
                                          is_mobile=w < 500, has_touch=w < 500, device_scale_factor=2)
                page = await ctx.new_page()
                await page.add_init_script(
                    "try{localStorage.setItem('mg.v2.settings', JSON.stringify({theme:'%s'}));}catch(e){}" % theme)
                await page.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="load")
                await page.wait_for_timeout(900)
                el = await page.query_selector(".home-banner")
                await el.screenshot(path=f"{OUT}/lab-{vname}-{label}.png")
                await ctx.close()
        await b.close()
    httpd.shutdown()
    print("done")


asyncio.run(main())
