#!/usr/bin/env python3
"""i18n 키 검사 — 코드에서 쓰는 키가 STR 에 있는지, 쓰이지 않는 키가 있는지."""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src")

i18n = open(os.path.join(SRC, "i18n.js"), encoding="utf-8").read()
defined = set(re.findall(r"^  '([a-zA-Z0-9._]+)':\s*\{", i18n, re.M))

used = set()
for base, _dirs, files in os.walk(SRC):
    for f in files:
        if not f.endswith(".js") or f == "i18n.js":
            continue
        text = open(os.path.join(base, f), encoding="utf-8").read()
        used.update(re.findall(r"\bt\(\s*(?:lang|state\.lang|s\.lang|[a-z]+)\s*,\s*'([a-zA-Z0-9._]+)'", text))
        used.update(re.findall(r"'(note\.[a-z]+|tabs\.[a-z]+|concept\.[a-z]+)'", text))

# 동적 접두사로만 쓰이는 키
prefix_used = set()
for base, _dirs, files in os.walk(SRC):
    for f in files:
        if not f.endswith(".js"):
            continue
        text = open(os.path.join(base, f), encoding="utf-8").read()
        for p in re.findall(r"t\(lang, '(toolbar|tabs|note|fmt|plan|wb|sec|audit|pii|concept|err)\.' \+", text):
            prefix_used.add(p)

missing = sorted(k for k in used if k not in defined and not k.endswith('.'))
unused = sorted(
    k for k in defined
    if k not in used and not any(k.startswith(p + ".") for p in prefix_used)
)

print(f"defined: {len(defined)} · used: {len(used)} · prefixes: {sorted(prefix_used)}")
if missing:
    print("\nMISSING (코드에 있지만 사전에 없음):")
    for k in missing:
        print("  -", k)
if unused:
    print("\nUNUSED (사전에만 있음):")
    for k in unused:
        print("  -", k)
sys.exit(1 if missing else 0)
