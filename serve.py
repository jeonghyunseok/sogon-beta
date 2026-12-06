#!/usr/bin/env python3
"""
소곤 · Sogon — 로컬 실행기 (표준 라이브러리만 사용)

  python3 serve.py

하는 일
  1) 빈 포트를 하나 골라 이 폴더를 http://127.0.0.1:<포트> 로 엽니다.
     (file:// 로 열면 브라우저가 모듈·서비스워커를 막습니다. 그래서 작은 서버를 씁니다.)
  2) 기본 브라우저를 자동으로 엽니다.
  3) 이 창을 닫으면 서버도 함께 꺼집니다. 비용은 0원입니다.

  dist/index.html 이 있으면(개발 체크아웃) dist 를, 없으면(배포용 압축본) 이 폴더를 서빙합니다.
"""

import functools
import http.server
import os
import socket
import socketserver
import sys
import threading
import webbrowser

try:
    sys.stdout.reconfigure(line_buffering=True)
except Exception:
    pass

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, "dist")
DOCROOT = DIST if os.path.exists(os.path.join(DIST, "index.html")) else HERE


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    """콘솔을 어지럽히지 않는 로그 + 캐시 금지(개발 중 새로고침이 바로 반영되게)."""

    def log_message(self, fmt, *args):  # noqa: A003
        sys.stdout.write("  · %s\n" % (fmt % args))

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main() -> int:
    index = os.path.join(DOCROOT, "index.html")
    if not os.path.exists(index):
        print("! index.html 을 찾지 못했습니다:", index)
        print("  압축을 푼 폴더에서 serve.py 가 index.html 과 같은 곳에 있어야 합니다.")
        return 1

    port = free_port()
    handler = functools.partial(QuietHandler, directory=DOCROOT)
    with Server(("127.0.0.1", port), handler) as httpd:
        url = f"http://127.0.0.1:{port}/index.html"
        print("", flush=True)
        print("  소곤 · Sogon")
        print("  ─────────────────────────────────────────────")
        print(f"  주소   {url}")
        print(f"  폴더   {DOCROOT}")
        print("  끄기   이 창에서 Ctrl+C (또는 창 닫기)")
        print("  ─────────────────────────────────────────────")
        print("  브라우저에서 '앱 설치'를 누르면 바탕화면에서 바로 열 수 있습니다.")
        print("")
        threading.Timer(0.9, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n  종료했습니다.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
