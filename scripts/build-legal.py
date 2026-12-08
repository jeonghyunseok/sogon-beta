#!/usr/bin/env python3
"""legal/*.md → src/lib/legal-text.js (앱 안 모달용) + LEGAL.md (배포·검토용)

법적 문서의 원본은 legal/ 폴더의 마크다운 6개입니다. 이 스크립트가 그것을
한 곳에서 읽어 두 산출물을 만들기 때문에, 앱 안 문서와 LEGAL.md 가 어긋나지 않습니다.

  python3 scripts/build-legal.py
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEGAL_DIR = os.path.join(ROOT, "legal")
OUT_JS = os.path.join(ROOT, "src", "lib", "legal-text.js")
OUT_MD = os.path.join(ROOT, "LEGAL.md")

DOCS = [
    ("privacy", "개인정보 처리방침", "Privacy Policy", "privacy"),
    ("terms", "서비스 이용약관", "Terms of Service", "terms"),
    ("consent", "내담자 녹음·전사 동의서", "Client Consent", "consent"),
]

VERSION = "0.9.7"
EFFECTIVE = "2026-12-08"


def read(name):
    path = os.path.join(LEGAL_DIR, name)
    with open(path, encoding="utf-8") as fp:
        return fp.read().strip() + "\n"


def main():
    docs = {}
    for key, _ko_title, _en_title, stem in DOCS:
        docs[key] = {"ko": read(f"{stem}.ko.md"), "en": read(f"{stem}.en.md")}

    # ── src/lib/legal-text.js ─────────────────────────────
    lines = [
        "/**",
        " * 법적 문서 본문 — 자동 생성 파일입니다. 직접 고치지 마세요.",
        " * 원본: legal/*.md  ·  생성: python3 scripts/build-legal.py",
        f" * 버전 {VERSION} · 시행일 {EFFECTIVE}",
        " */",
        "",
        f"export const LEGAL_VERSION = {json.dumps(VERSION)};",
        f"export const LEGAL_EFFECTIVE = {json.dumps(EFFECTIVE)};",
        "",
        "export const LEGAL = {",
    ]
    for key in docs:
        lines.append(f"  {key}: {{")
        for lang in ("ko", "en"):
            lines.append(f"    {lang}: {json.dumps(docs[key][lang], ensure_ascii=False)},")
        lines.append("  },")
    lines.append("};")
    lines.append("")
    with open(OUT_JS, "w", encoding="utf-8") as fp:
        fp.write("\n".join(lines))

    # ── LEGAL.md ─────────────────────────────────────────
    md = [
        "# 소곤 · Sogon — 법적 문서 모음",
        "",
        f"- 버전 {VERSION} · 시행일 {EFFECTIVE}",
        "- 이 파일은 `legal/*.md`에서 자동 생성됩니다 (`python3 scripts/build-legal.py`).",
        "- 앱 안에서는 설정 · 첫 화면 하단의 링크로 같은 내용을 모달에서 읽을 수 있습니다.",
        "- 배포 전에 운영자 문의처(이메일)를 실제 주소로 바꾸세요. 현재는 \"배포 페이지에 표시된 문의처\"로 적혀 있습니다.",
        "",
        "## 목차",
        "",
    ]
    for i, (key, ko_title, en_title, _stem) in enumerate(DOCS, start=1):
        md.append(f"{i}. [{ko_title} / {en_title}](#{key})")
    md.append("")

    for key, ko_title, en_title, _stem in DOCS:
        md.append(f'<a id="{key}"></a>')
        md.append("")
        md.append(f"# {ko_title}")
        md.append("")
        md.append(docs[key]["ko"].split("\n", 1)[1].strip())
        md.append("")
        md.append("---")
        md.append("")
        md.append(docs[key]["en"].split("\n", 1)[1].strip())
        md.append("")
        md.append("---")
        md.append("")

    with open(OUT_MD, "w", encoding="utf-8") as fp:
        fp.write("\n".join(md).rstrip() + "\n")

    ko_chars = sum(len(docs[k]["ko"]) for k in docs)
    en_chars = sum(len(docs[k]["en"]) for k in docs)
    print(f"✓ {os.path.relpath(OUT_JS, ROOT)}  (ko {ko_chars:,}자 · en {en_chars:,}자)")
    print(f"✓ {os.path.relpath(OUT_MD, ROOT)}  ({os.path.getsize(OUT_MD) / 1024:.1f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
