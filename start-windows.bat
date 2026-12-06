@echo off
chcp 65001 >nul
title 소곤 · Sogon
rem ---------------------------------------------------------------
rem  소곤 · Sogon — 윈도우에서 한 번에 실행
rem  start-windows.bat 을 더블클릭하면 작은 서버가 뜨고 브라우저가 열립니다.
rem ---------------------------------------------------------------

cd /d "%~dp0"

set "PY="
where py >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  where python >nul 2>nul
  if not errorlevel 1 set "PY=python"
)

if not defined PY (
  echo.
  echo   Python 3 가 필요합니다.
  echo   https://www.python.org/downloads/ 에서 설치할 때
  echo   "Add python.exe to PATH" 를 꼭 체크해 주세요.
  echo.
  pause
  exit /b 1
)

%PY% serve.py
if errorlevel 1 (
  echo.
  echo   실행하지 못했습니다. 위 메시지를 확인해 주세요.
  pause
)
