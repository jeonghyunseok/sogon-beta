#!/bin/sh
# 로컬 검증 실행기 — 이 컨테이너의 chromium 이 필요로 하는 라이브러리를
# 작업공간의 .sys/libs(또는 .local/chromium-deps)에서 찾게 하고, 정적 서버를 띄운 뒤 테스트를 실행합니다.
#   sh scripts/run-e2e.sh scripts/e2e-v3.py [more tests...]
set -e
HERE=$(cd "$(dirname "$0")/.." && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
DEPS=""
for d in "$ROOT/.sys/libs" "$ROOT/.local/chromium-deps"; do
  if [ -d "$d/usr/lib/x86_64-linux-gnu" ]; then DEPS="$d"; break; fi
done
if [ -n "$DEPS" ]; then
  export LD_LIBRARY_PATH="$DEPS/usr/lib/x86_64-linux-gnu:$DEPS/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
fi
cd "$HERE"
python3 build.py
python3 -m http.server 8799 >/tmp/sogon-srv.log 2>&1 &
SRV=$!
trap 'kill $SRV 2>/dev/null || true' EXIT INT TERM
sleep 1
FAIL=0
for t in "$@"; do
  echo "── $t"
  python3 "$t" || FAIL=1
done
exit $FAIL
