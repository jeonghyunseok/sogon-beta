#!/bin/bash
# 소곤 · Sogon — 맥에서 한 번에 실행
#   더블클릭하면 작은 서버가 뜨고 기본 브라우저에서 앱이 열립니다. (비용 0원)

cd "$(dirname "$0")" || exit 1

PY=""
for cand in python3 python; do
  if command -v "$cand" >/dev/null 2>&1; then PY="$cand"; break; fi
done

if [ -z "$PY" ]; then
  echo ""
  echo "  Python 3 가 필요합니다."
  echo "  https://www.python.org/downloads/ 에서 설치한 뒤 다시 실행해 주세요."
  echo "  (설치되어 있는데도 이 메시지가 보이면 터미널에서  xcode-select --install  후 다시 시도)"
  echo ""
  read -n 1 -s -r -p "  아무 키나 누르면 닫힙니다."
  exit 1
fi

"$PY" serve.py
STATUS=$?

if [ $STATUS -ne 0 ]; then
  echo ""
  echo "  실행하지 못했습니다. 위 메시지를 확인해 주세요."
  read -n 1 -s -r -p "  아무 키나 누르면 닫힙니다."
fi
