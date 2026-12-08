#!/usr/bin/env python3
"""배포용 압축본 만들기 — projects/sogon-free-beta/ + projects/sogon-free-beta-kit.zip

  1) build.py 를 실행해 dist/index.html · dist/mini/index.html 을 새로 만듭니다.
  2) 임시 이미지(shots/), legacy-v1/, 개발 산출물(dist/)을 뺀 나머지를 kit 폴더로 복사합니다.
  3) kit 루트의 index.html 은 빌드 결과(dist/index.html)입니다. 압축을 풀면 바로 실행됩니다.
  4) kit 전용 package.json(type:module, 빌드 스크립트 없음)을 써서 Vercel이 정적 배포만 하게 합니다.

  python3 scripts/make-beta-kit.py
"""

import json
import os
import shutil
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJECTS = os.path.dirname(ROOT)
# ⚠️ 예전에는 KIT 이 소스 폴더 자체여서 rmtree 로 프로젝트를 지웠습니다.
# 지금은 프로젝트 밖 임시 스테이징 폴더에 모은 뒤 압축하고, 소스는 건드리지 않습니다.
KIT = os.path.join(PROJECTS, ".kit", "sogon-free-beta")
ZIP = os.path.join(PROJECTS, "sogon-free-beta-kit.zip")

# kit 에 넣지 않는 것
EXCLUDE_DIRS = {
    "shots", "shots-v092", "shots-v093", "shots-v094", "shots-v096", "shots-v097", "shots-v098", "shots-v099", "shots-v0910", "shots-v0911", "shots-final", "legacy-v1", ".probe", "dist", "__pycache__", ".git", "node_modules",
    ".tmp", ".venv", "dist-vite", "_kit", "art-src", "browser", "tool-results",
}
EXCLUDE_FILES = {
    ".DS_Store", ".env", "Thumbs.db",
    # 로컬 검증 실행기(이 컨테이너 전용)는 배포본에 넣지 않습니다
    "run-e2e.sh",
    # 공개 배포 폴더에는 넣지 않는 내부 문서 (brief: BUSINESS_BLUEPRINT_V2·B2B·GROWTH·PLAN 제외)
    "BUSINESS_BLUEPRINT_V2.md", "B2B_PROPOSAL.md", "GROWTH_PLAYBOOK.md", "PLAN.md",
}
EXCLUDE_SUFFIX = (".pyc", ".log")
# 검수용 스크린샷 폴더(shots-v0xx …)는 배포본에 넣지 않습니다.
EXCLUDE_PREFIX_DIRS = ("shots-",)

PKG = {
    "name": "sogon-free-beta",
    "private": True,
    "version": "0.9.7",
    "type": "module",
    "description": "소곤 · Sogon — 상담 축어록·수퍼비전 노트 (정적 앱 + Vercel 서버리스 함수)",
    "engines": {"node": ">=20"},
    "license": "UNLICENSED",
}

GITIGNORE = """# 비밀값은 절대 올리지 않습니다
.env
.env.local

# 개발 산출물
shots/
legacy-v1/
.probe/
dist/
__pycache__/
*.pyc
.DS_Store
"""

REQUIRED = [
    "index.html",
    "manifest.webmanifest",
    "sw.js",
    "icon.svg",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
    "apple-touch-icon.png",
    "robots.txt",
    "start-mac.command",
    "start-windows.bat",
    "serve.py",
    "vercel.json",
    "api/health.js",
    "api/audio/transcriptions.js",
    "src/lib/audio-chunker.js",
    "src/services/deepgram.js",
    "src/services/cloudflare.js",
    "src/services/instant.js",
    "src/lib/instant-analysis.js",
    "src/lib/stt-local.js",
    "api/chat/completions.js",
    "supabase/schema.sql",
    "LEGAL.md",
    "BETA-GUIDE.md",
    "package.json",
]


def run_build():
    print("· build.py 실행")
    subprocess.run([sys.executable, os.path.join(ROOT, "build.py")], check=True, cwd=ROOT)


def build_kit():
    if os.path.isdir(KIT):
        shutil.rmtree(KIT)
    os.makedirs(KIT)

    copied = 0
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(d for d in dirs
                       if d not in EXCLUDE_DIRS
                       and not d.startswith(".")
                       and not d.startswith(EXCLUDE_PREFIX_DIRS))
        if os.path.abspath(base).startswith(os.path.abspath(KIT)):
            continue
        rel_dir = os.path.relpath(base, ROOT)
        target_dir = KIT if rel_dir == "." else os.path.join(KIT, rel_dir)
        os.makedirs(target_dir, exist_ok=True)
        for name in sorted(files):
            if name in EXCLUDE_FILES or name.endswith(EXCLUDE_SUFFIX):
                continue
            src = os.path.join(base, name)
            dst = os.path.join(target_dir, name)
            shutil.copy2(src, dst)
            copied += 1

    # 빌드 결과를 루트 index.html 로 (키트에는 dist/ 가 없음)
    shutil.copy2(os.path.join(ROOT, "dist", "index.html"), os.path.join(KIT, "index.html"))
    # Vercel 이 npm build 를 시도하지 않도록 kit 전용 package.json
    with open(os.path.join(KIT, "package.json"), "w", encoding="utf-8") as fp:
        json.dump(PKG, fp, ensure_ascii=False, indent=2)
        fp.write("\n")
    with open(os.path.join(KIT, ".gitignore"), "w", encoding="utf-8") as fp:
        fp.write(GITIGNORE)

    # 실행 권한
    for name in ("start-mac.command", "serve.py", "build.py"):
        path = os.path.join(KIT, name)
        if os.path.exists(path):
            os.chmod(path, 0o755)
    for name in ("scripts/build-legal.py", "scripts/pwa-icons.py", "scripts/make-beta-kit.py"):
        path = os.path.join(KIT, name)
        if os.path.exists(path):
            os.chmod(path, 0o755)

    print(f"· kit 복사 {copied}개 파일 → {os.path.relpath(KIT, PROJECTS)}")
    return KIT


def make_zip():
    if os.path.exists(ZIP):
        os.remove(ZIP)
    with zipfile.ZipFile(ZIP, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for base, dirs, files in os.walk(KIT):
            dirs.sort()
            for name in sorted(files):
                full = os.path.join(base, name)
                arc = os.path.relpath(full, KIT)
                info = zipfile.ZipInfo.from_file(full, arc)
                info.compress_type = zipfile.ZIP_DEFLATED
                if name.endswith((".command", ".py")) and not name.endswith(".bat"):
                    info.external_attr = (0o755 << 16) | 0o600
                with open(full, "rb") as fp:
                    zf.writestr(info, fp.read())
    print(f"· zip {os.path.relpath(ZIP, PROJECTS)}  ({os.path.getsize(ZIP) / 1024:.0f} KB)")
    return ZIP


def verify():
    missing = [p for p in REQUIRED if not os.path.exists(os.path.join(KIT, p))]
    if missing:
        print("! kit 에 빠진 파일:", missing)
        return False
    bad = [d for d in ("shots", "legacy-v1", ".probe", "dist") if os.path.exists(os.path.join(KIT, d))]
    if bad:
        print("! kit 에 들어가면 안 되는 폴더:", bad)
        return False
    with zipfile.ZipFile(ZIP) as zf:
        names = zf.namelist()
    for p in REQUIRED:
        if p not in names:
            print("! zip 에 없는 파일:", p)
            return False
    for bad_dir in ("shots/", "legacy-v1/", "dist/"):
        if any(n.startswith(bad_dir) for n in names):
            print("! zip 에 제외 대상이 들어갔습니다:", bad_dir)
            return False
    with zipfile.ZipFile(ZIP) as zf:
        info = zf.getinfo("start-mac.command")
        if not (info.external_attr >> 16) & 0o111:
            print("! start-mac.command 실행 권한이 zip 에 보존되지 않았습니다")
            return False
        if zf.read("index.html") != open(os.path.join(ROOT, "dist", "index.html"), "rb").read():
            print("! zip 의 index.html 이 빌드 결과와 다릅니다")
            return False
    print(f"· 검증 통과 — zip 파일 {len(names)}개")
    return True


def main():
    run_build()
    build_kit()
    make_zip()
    return 0 if verify() else 1


if __name__ == "__main__":
    sys.exit(main())
