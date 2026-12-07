#!/usr/bin/env python3
"""
build.py — 의존성 없는 단일 파일 빌드

src/ 의 ES 모듈 그래프를 아주 작은 모듈 레지스트리로 묶어
dist/index.html (CSS·JS 인라인, 오프라인에서도 브라우저에서 열림) 을 만듭니다.
dist/mini.html 은 미니앱용 사본(짧은 제목)입니다.

  python3 build.py
"""

import base64
import hashlib
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
ENTRY = os.path.join(SRC, "main.js")
OUT_DIR = os.path.join(ROOT, "dist")
OUT = os.path.join(OUT_DIR, "index.html")
MINI_DIR = os.path.join(OUT_DIR, "mini")
MINI = os.path.join(MINI_DIR, "index.html")

IMPORT_FROM = re.compile(r"^import\s+\{([^}]*)\}\s+from\s+['\"]([^'\"]+)['\"];\s*$", re.M)
IMPORT_NS = re.compile(r"^import\s+\*\s+as\s+([A-Za-z_$][\w$]*)\s+from\s+['\"]([^'\"]+)['\"];\s*$", re.M)
IMPORT_BARE = re.compile(r"^import\s+['\"]([^'\"]+)['\"];\s*$", re.M)
EXPORT_DECL = re.compile(r"^export\s+(?:async\s+)?(?:const|let|var|function|class)\s+([A-Za-z_$][\w$]*)", re.M)
EXPORT_LIST = re.compile(r"^export\s*\{([^}]*)\};?\s*$", re.M)


def rel_id(path):
    return os.path.relpath(path, SRC).replace(os.sep, "/")


def resolve(spec, importer):
    base = os.path.dirname(importer)
    target = os.path.normpath(os.path.join(base, spec))
    if not target.endswith(".js"):
        target += ".js" if os.path.exists(target + ".js") else ""
    return target


def transform(path, order, seen):
    """모듈을 IIFE로 감싸고 import를 __req 로 바꾼다."""
    if path in seen:
        return ""
    seen.add(path)
    with open(path, encoding="utf-8") as fp:
        code = fp.read()

    deps = []
    for spec in (
        [m[1] for m in IMPORT_FROM.findall(code)]
        + [m[1] for m in IMPORT_NS.findall(code)]
        + IMPORT_BARE.findall(code)
    ):
        deps.append(resolve(spec, path))

    prelude = ""
    for dep in deps:
        prelude += transform(dep, order, seen)

    def named(m):
        names = []
        for part in m.group(1).split(","):
            part = part.strip()
            if not part:
                continue
            if " as " in part:
                a, b = [x.strip() for x in part.split(" as ")]
                names.append(f"{a}: {b}")
            else:
                names.append(part)
        target = rel_id(resolve(m.group(2), path))
        return f"const {{ {', '.join(names)} }} = __req({target!r});"

    code = IMPORT_FROM.sub(named, code)
    code = IMPORT_NS.sub(
        lambda m: f"const {m.group(1)} = __req({rel_id(resolve(m.group(2), path))!r});", code
    )
    code = IMPORT_BARE.sub(
        lambda m: f"__req({rel_id(resolve(m.group(1), path))!r});", code
    )

    exports = EXPORT_DECL.findall(code)
    for grp in EXPORT_LIST.findall(code):
        for part in grp.split(","):
            part = part.strip()
            if part:
                exports.append(part.split(" as ")[-1].strip())

    code = re.sub(r"^export\s+(?=(?:async\s+)?(?:const|let|var|function|class)\s)", "", code, flags=re.M)
    code = EXPORT_LIST.sub("", code)

    mod_id = rel_id(path)
    ret = ", ".join(exports)
    order.append(mod_id)
    return prelude + f"__mods[{mod_id!r}] = (function() {{\n{code}\nreturn {{ {ret} }};\n}})();\n"



def csp_meta(html):
    """인라인 번들 내용의 SHA-256 해시로 CSP를 만듭니다(unsafe-inline 없이)."""
    scripts = re.findall(r"<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>", html, re.S)
    styles = re.findall(r"<style[^>]*>(.*?)</style>", html, re.S)
    sh = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() for s in scripts]
    st = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(s.encode("utf-8")).digest()).decode() for s in styles]
    script_src = " ".join(["'self'"] + sh + ["https://js.puter.com", "https://cdn.jsdelivr.net", "'wasm-unsafe-eval'", "blob:"])
    style_src = " ".join(["'self'"] + st)
    return (
        '<meta http-equiv="Content-Security-Policy" content="'
        "default-src 'self'; "
        f"script-src {script_src}; "
        f"style-src {style_src}; "
        "style-src-attr 'unsafe-inline'; "
        "img-src 'self' data: blob:; "
        "font-src 'self' data:; "
        "connect-src 'self' https://api.openai.com https://api.deepgram.com https://api.cloudflare.com https://js.puter.com https://puter.com https://*.puter.com "
        "https://text.pollinations.ai https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co "
        "https://formspree.io https://*.formspree.io https://tally.so https://*.tally.so "
        "https://docs.google.com https://script.google.com https://api.web3forms.com; "
        "media-src 'self' blob:; "
        "worker-src 'self' blob:; "
        "frame-src 'self' https://js.puter.com https://*.puter.com; "
        "object-src 'none'; base-uri 'self'; form-action 'self'"
        '">'
    )


def with_csp(html):
    meta = csp_meta(html)
    if "<!-- csp:begin -->" in html:
        return html.replace("<!-- csp:begin -->", "<!-- csp:begin -->\n  " + meta, 1)
    for marker in ('<meta charset="utf-8" />', '<meta charset="utf-8">'):
        if marker in html:
            return html.split(marker, 1)[0] + marker + "\n  " + meta + html.split(marker, 1)[1]
    return html


def main():
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fp:
        html = fp.read()
    with open(os.path.join(SRC, "styles.css"), encoding="utf-8") as fp:
        css = fp.read()

    order = []
    bundle = transform(ENTRY, order, set())

    html = html.replace(
        '<link rel="stylesheet" href="./src/styles.css" />',
        f"<style>\n{css}\n</style>",
    )

    runtime = (
        "<script>\n"
        "var __mods = {};\n"
        "function __req(id) {\n"
        "  if (!__mods[id]) throw new Error('module not found: ' + id);\n"
        "  return __mods[id];\n"
        "}\n"
        + bundle
        + f"\n__req({rel_id(ENTRY)!r});\n</script>"
    )
    html = re.sub(
        r'<script type="module" src="\./src/main\.js"></script>',
        lambda _m: runtime,
        html,
    )

    # 미니앱용 원본은 CSP 를 넣기 전에 따로 보관합니다.
    # (둘에 각각 CSP 를 넣으면 해시가 다른 메타가 2개 생겨 한쪽 스크립트가 차단됩니다.)
    mini_src = html
    html = with_csp(html)
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as fp:
        fp.write(html)

    # 설치형 앱(PWA) 자산 — dist 가 그대로 배포 루트가 됩니다.
    pwa_files = [
        "manifest.webmanifest",
        "sw.js",
        "icon.svg",
        "icon-192.png",
        "icon-512.png",
        "icon-maskable-512.png",
        "apple-touch-icon.png",
        "og-image.png",
        "robots.txt",
    ]
    copied = []
    for name in pwa_files:
        src = os.path.join(ROOT, name)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(OUT_DIR, name))
            copied.append(name)

    # 미니앱용: 제목은 짧게, PWA 링크와 서비스워커는 넣지 않습니다(앱 안 화면은 네트워크가 막혀 있음).
    mini = mini_src.replace(
        "<title>소곤 · Sogon — 상담 축어록 · 수퍼비전 노트</title>",
        "<title>소곤 · Sogon</title>",
    )
    mini = re.sub(r"<!-- pwa:begin -->.*?<!-- pwa:end -->", "", mini, flags=re.S)
    mini = mini.replace("window.__SG_MINI__ = false;", "window.__SG_MINI__ = true;")
    mini = with_csp(mini)
    os.makedirs(MINI_DIR, exist_ok=True)
    with open(MINI, "w", encoding="utf-8") as fp:
        fp.write(mini)

    kb = os.path.getsize(OUT) / 1024
    print(f"✓ {os.path.relpath(OUT, ROOT)}  ({kb:.1f} KB, modules: {len(order)})")
    print(f"✓ {os.path.relpath(MINI, ROOT)}  ({os.path.getsize(MINI) / 1024:.1f} KB)")
    print(f"✓ dist/ PWA: {', '.join(copied)}")


if __name__ == "__main__":
    sys.exit(main())
