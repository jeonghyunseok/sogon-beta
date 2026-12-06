# 소곤 · Sogon

> 상담 회기 녹음 하나를 넣으면 → **개인정보를 먼저 가린** 축어록 · 상담일지(SOAP/DAP/BIRP) · 사례개념화 초안이 수퍼비전 형식으로 나오는 웹앱.

> **v0.9.0-beta.3** — 하나의 앱, 다섯 가지 기록 방식:
> 임상 상담 · 연구 인터뷰(IRB 코딩/테마/인용구) · 법률·노무(쟁점/타임라인/증거) · HR 고충·퇴직 면담(사실/조서/조치) · 입시·학원(강약점/학부모 안내/커리큘럼).
> 캐릭터 3종(참새·두더지·티라노), 라이트 기본 + 다크 토글, 글자 크기 16/18/20px, CSP·CSV 인젝션·프로토타입 오염 방어, 보안 5회전 감사 0 vulnerabilities.
> **이번 판**: 10분/용량 단위 분할 전사(50분 회기 통과) · Deepgram Nova-3(화자분리) + Cloudflare Whisper(빠른 정리) 2단 엔진 · 다자 화자 라벨 내보내기 수정 · 정적 호스팅(GitHub Pages) 405 자동 복구.


> 한국어 / 영어. **API 키 없이 무료 AI로 바로 시작**하고, 로컬 우선 · 서버 저장 없음. 배포와 운영은 [`BETA-GUIDE.md`](./BETA-GUIDE.md)에 있습니다.

### 무료 AI (기본 엔진, 0원)

토큰을 발급받지 않아도 됩니다. 첫 사용 때 **무료 로그인 창이 한 번** 뜨고, 그 뒤로는 파일을 넣고 누르면 바로 전사·정리됩니다.

| 순서 | 엔진 | 키 | 비용 |
|---|---|---|---|
| 1 | **무료 AI (Puter.js)** — 기본 | 없음 | 0원 |
| 2 | 내 키 (BYOK) | 있음 | 이용자 계정 |
| 3 | 자체 서버 프록시 (Vercel 함수) | 서버 환경변수 | 운영자 계정 |

BYOK·프록시에서는 전사 엔진을 고릅니다.

| 엔진 | 쓰임 | 화자분리 | 키 |
|---|---|---|---|
| **Deepgram Nova-3** | 수퍼비전 제출용 **축어록** | 포함 | `DEEPGRAM_API_KEY` |
| **Cloudflare whisper-large-v3-turbo** | 일지·개념화용 **빠른 정리** | 없음(화자 미분리) | `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` |
| OpenAI (기존) | 호환 유지 | 모델에 따라 | `OPENAI_API_KEY` |

> OpenAI 전사 모델 4종은 **2027-02-26 종료 예정**입니다. 축어록은 Deepgram으로 옮길 수 있게 같은 인터페이스로 붙였습니다.
> 긴 녹음은 브라우저에서 **16kHz 모노로 다시 인코딩해 10분(또는 3.5MB) 단위로 나눠** 순차 전사하고, 청크 오프셋을 더해 하나의 축어록으로 합칩니다. 부분 실패 시 실패한 구간부터 이어서 전사합니다.

무료 AI 호출은 **이용자 브라우저에서** 나가고 우리 서버를 거치지 않습니다. 텍스트는 언제나 마스킹된 것만 전송합니다.

![첫 화면](./preview.png)

| 기법 제안 (글자 크게 18px) | 영어 UI (BIRP) | 모바일 |
|---|---|---|
| ![Coach](./preview-coach.png) | ![English](./preview-en.png) | ![Mobile](./preview-mobile.png) |
| ![Research](./preview-research.png) | ![Legal](./preview-legal.png) | ![Settings](./preview-settings.png) |

> **v3** — 브랜드 **소곤(Sogon)** 과 미니멀 2D 캐릭터 · 토스 디자인 시스템(라운드 카드 20px, 토스 블루 `#3182F6`, CTA 48~52px) · 이모지 0개, Lucide 아이콘 · 본문 16px(18/20px 토글) · 첫 화면 대화형 시작 · 상담 기법 제안 · AES-GCM 암호화 저장 · 업로드 파일명 비식별화 · 위기 신호 배너.

### 소곤 (Sogon)

'소곤소곤'에서 온 이름입니다. 둥근 말풍선 실루엣에 두 눈만 남긴 기하학적 2D 캐릭터(인라인 SVG)로, 숨쉬기와 눈 깜빡임만 CSS로 움직입니다. 첫 화면과 기법 제안 패널에서 상담사에게 말을 걸어 다음 행동을 안내합니다. (이모지·비트맵 없음, `prefers-reduced-motion` 존중)

---

## 1. 열어 보기

### (a) 가장 빠른 방법 — 빌드된 단일 파일
```bash
python3 build.py          # dist/index.html, dist/mini/index.html 생성
open dist/index.html      # 또는 브라우저로 드래그
```
CSS·JS·데이터가 모두 인라인된 한 파일이라 **서버 없이** 열립니다. 샘플 회기(KR 2종·EN 2종)는 이 파일에서 바로 동작합니다.

### (b) 소스 그대로 (개발)
```bash
cd projects/counseling-scribe-mvp
python3 -m http.server 8765
# → http://127.0.0.1:8765/
```
ES 모듈은 `file://`에서 막히므로 로컬 서버로 엽니다. 빌드 스크립트를 고칠 때가 아니라면 (a)로 충분합니다.

### (c) Vite
```bash
npm install
npm run dev      # http://localhost:5173
```

---

## 2. 실제 녹음을 변환하기 (AI 엔진 3가지)

### 방법 1 — 무료 AI (기본, 키 없음)
1. 앱을 엽니다(위 1-(a) 또는 배포 주소). 상단 칩이 **무료 AI** 인지 확인합니다.
2. **파일 올리기** 또는 **바로 녹음하기** → 동의 확인 → 처리.
3. 처음 한 번 무료 로그인 창이 뜽니다. 로그인하면 바로 전사·정리가 시작됩니다.
4. 설정(⚙)에서 언제든 다른 엔진으로 바꿀 수 있습니다.

### 방법 2 — BYOK (서버 없이, 브라우저에서 직접)
1. 상단 **⚙ 연결 설정**
2. 엔진을 **내 키 (BYOK)** 로 선택
3. `OpenAI API 키`에 `sk-...` 입력
4. 보관 방식 선택: **이번 탭에서만(메모리, 기본)** 또는 **이 브라우저에 저장**
5. **연결 확인** → 저장

키는 `api.openai.com` 외에는 어디로도 가지 않습니다(우리 서버 없음).

### 방법 3 — 자체 서버 프록시 (키를 서버에만)
```bash
cp .env.example .env        # OPENAI_API_KEY 입력
pip install flask requests
python3 server/app.py       # http://127.0.0.1:8765
```
브라우저에서 `http://127.0.0.1:8765` → ⚙ 연결 설정 → **서버 프록시** → 주소 `/api` → 연결 확인.

무료로 공개하는 방법은 [`BETA-GUIDE.md`](./BETA-GUIDE.md)에 있습니다 — **GitHub Pages**(함수 없이, 무료 AI만 쓸 때) 또는 **Vercel**(`api/` 함수 3개 + `vercel.json`, 서버 프록시까지).

프록시는 두 엔드포인트만 노출합니다.
- `POST /api/audio/transcriptions` — 음성 → 화자분리 전사 (임시 파일, 호출 직후 삭제)
- `POST /api/chat/completions` — 마스킹된 발화 → 일지·개념화 JSON

> **앱 안의 미니앱 화면에서는** 외부 네트워크와 마이크가 차단됩니다(무료 AI 스크립트도 불러오지 않습니다). 그 화면에서는 샘플·편집·비식별화·내보내기·보안·법적 문서가 모두 동작하고, 실제 AI 는 위 (a) 파일을 브라우저에서 열거나 배포 주소로 접속했을 때 동작합니다. 설정 화면에도 이 사실이 적혀 있습니다.

---

## 3. 무엇이 들어 있나

| 영역 | 내용 |
|---|---|
| 첫 화면 | 대화형 시작 — “바로 녹음하기 / 파일 올리기 / 샘플로 먼저 보기” 3장 카드, **무료 베타·무료 AI 안내**, 3단계 안내, 법적 문서 링크 |
| AI 엔진 | **무료 AI(Puter.js, 키 없음)** · 내 키(BYOK) · 자체 서버 프록시 — 설정에서 전환 |
| 입력 | 파일 드래그앤드롭 · 마이크 녹음(MediaRecorder, 실시간 파형·타이머) · 샘플(KR/EN 각 2종) |
| 비식별화 | 기본 정규식(전화·이메일·주민번호/SSN·카드·계좌) + 회기 사전 + 커스텀 단어장 + 규칙 on/off + 실시간 미리보기 |
| 전송 전 감사 | 가린 항목 수·종류, 남은 노출 재스캔 → "노출 0건" 확인 후에만 분석 전송 |
| 축어록 | 타임스탬프, 화자 원클릭 스왑(개별/전체), 개입기법 태그, 수련용 순번(상1·내1 / C1·Cl1) |
| 일지 | KR SOAP / EN SOAP·DAP·BIRP — 같은 사실 데이터에서 파생, 형식 전환 즉시 |
| 개념화 | 8~9개 섹션, 가설·진단 아님 태그, 수퍼비전 질문 |
| 편집 | 모든 문장 클릭 편집(마스킹 상태에서도), 항목 추가/삭제 |
| 출력 | A4 문서 보기 · 인쇄/PDF(`@media print`) · Word(.doc) · Markdown · 텍스트 · 복사 |
| 기법 제안 | 회기 발화를 읽어 다음 회기에 쓸 기법 카드(근거·예시 대사·계획) · 각도 선택/자유 입력 · “다음 회기 계획에 추가” |
| 보안 | AES-GCM 256 암호화 저장 · PIN(PBKDF2 150,000회) 금고 · 자동 잠금 카운트다운 · 전송 상태 표시 · 파일명 비식별화 · 위기 신호 배너 · Panic Wipe |
| 설치 | **PWA** — PC/모바일 브라우저에서 앱으로 설치(오프라인 셸). `manifest.webmanifest` · `sw.js` · 아이콘 세트 |
| 문서 | 앱 안에서 **개인정보 처리방침 · 이용약관 · 내담자 동의서**(한/영)를 모달로 열람·복사 (`LEGAL.md`) |
| 가독성 | 본문 16px · 축어록 17px · 행간 1.7~1.85 · 상단 글자 크기 토글(16/18/20px, M·L·XL) · 터치 타겟 44px |
| 언어 | KR/EN 전체 전환(UI·샘플·사전·가격·출력) |

---

## 4. 보안 모델 (정확히 무엇을 약속하는가)

- **서버 저장 없음**: 앱에는 백엔드 DB가 없습니다. 프록시도 업로드 파일을 임시로 쓰고 호출 직후 삭제하며, 전사 결과를 저장하지 않습니다.
- **무료 AI 경로**: 음성과 마스킹된 텍스트가 이용자 브라우저에서 Puter로 직접 전송됩니다(운영자 서버 미경유). 처음 한 번 무료 로그인 창이 뜨고, 그 세션은 Puter 도메인에 남습니다.
- **암호화 보관 (v3)**: 회기 초안·API 키·비식별화 사전은 **AES-GCM 256**으로 암호화한 봉투(`{iv, ct}`)로만 `sessionStorage`에 둡니다. 평문은 저장소에 남지 않습니다.
  - **PIN을 설정하면** 키는 PIN에서만 파생됩니다(PBKDF2-SHA256 150,000회). 키는 메모리에만 있고, PIN을 모르면 저장된 암호문을 풀 수 없습니다. 새로고침하면 잠금 화면부터 시작합니다.
  - **PIN이 없으면** 탭마다 만든 임의 키(256비트)를 씁니다. 탭을 닫으면 키가 사라져 암호문도 함께 의미를 잃습니다.
  - “이 브라우저에 저장”을 고르면 기기 키가 `localStorage`에 함께 남습니다(그 경우 PIN 설정을 권장).
  - Web Crypto가 없는 구형 웹뷰에서는 난독화로 대체하고, 보안 화면에 그 사실을 표시합니다(암호화로 표기하지 않음).
- **로컬 보관**: 비민감 설정(언어·글자 크기·모델·전송 방식)만 `localStorage`. 탭을 닫으면 회기 데이터는 사라집니다.
- **업로드 파일명 비식별화**: `김서연_3회기.m4a` 같은 이름은 메모리 적재 즉시 `session_YYYYMMDD_nn.m4a`로 바꾸고, 원래 이름은 화면·전송·내보내기 어디에도 쓰지 않습니다(경고만 표시).
- **마스킹 후 전송**: 텍스트 분석·기법 제안에는 마스킹된 발화만 나갑니다. 전사 단계의 **음성은 마스킹되지 않습니다**(감사 화면에 명시).
- **위기 신호 배너**: 내담자 발화에서 자해·자살·타해 표현을 감지하면 상단에 안전 프로토콜(체크리스트·109/1577-0196/988 등)을 띄웁니다. 키워드 기반 참고 표시이며 위험도 평가를 대신하지 않습니다.
- **자동 잠금 카운트다운**: 보안 바에 남은 시간과 “외부 전송 차단/허용” 상태를 항상 표시합니다.
- **키**: BYOK 키는 브라우저에서 OpenAI로만 전송. 프록시 모드에서는 서버 환경변수에만.
- **HIPAA/GDPR**: "HIPAA-ready"는 포지셔닝이며 인증이 아닙니다. BAA·covered entity·보관 정책은 사용 기관 기준으로 확인해야 합니다.

---

## 5. 구조

```
index.html                 개발용 셸
src/
  main.js → app.js         상태·이벤트 위임(data-action)·인라인 편집·녹음·기법 제안·API 파이프라인
  i18n.js                  KR/EN 문자열 260+ (t(lang,'key'))
  model.js                 회기 모델, 통계, 순번, 일지 형식(DAP/BIRP 파생), 경로 접근
  store.js                 비민감 설정·전체 삭제
  styles.css               토스 디자인 시스템 (+ 다크, 인쇄, 모바일)
  data/samples-ko.js       샘플 회기 2종 (축어록·일지·개념화)
  data/samples-en.js       Sample sessions ×2
  lib/crypto.js            Web Crypto AES-GCM 금고 (PBKDF2 PIN, 세션 키, 재암호화)
  lib/hygiene.js           업로드 파일명 비식별화
  lib/crisis.js            위기 신호 키워드 감지 · 안전 프로토콜 · 연락처
  lib/coach.js             상담 기법 라이브러리 · 회기 맥락 분석 · 각도별 제안 엔진
  lib/masking.js           규칙·마스커·감사
  lib/export.js            MD/TXT/DOC/복사
  lib/pipeline.js          세 엔진(무료 AI/BYOK/프록시) 전사·분석·기법 제안, 프롬프트·스키마
  services/puter.js        무료 AI(Puter.js) — speech2txt · chat · 로그인, 미니앱에서는 비활성
  lib/beta.js              무료 베타 상태·무료 횟수·설치 안내
  lib/legal-text.js        법적 문서 본문(자동 생성 · legal/*.md 원본)
  lib/md.js                문서용 작은 마크다운 렌더러
  lib/icons.js             Lucide 인라인 SVG (이모지 없음)
  lib/sogon.js             소곤 캐릭터 SVG (얼굴·말풍선·아바타)
  lib/art.js               플랫 벡터 일러스트 (문서+방패, 기록지)
  views/shell.js           상단 바(글자 크기 토글)·레일·토스트
  views/work.js            대화형 시작·입력 카드·축어록·일지·개념화·보안 바·위기 배너·인쇄 문서
  views/coach.js           기법 제안 패널 (대화형 스레드 + 카드)
  views/modals.js          설정·사전·감사·보안·요금제·내보내기·잠금
server/app.py              Flask 정적 + OpenAI 프록시 (무보관)
api/                       Vercel 서버리스 함수 (health · transcriptions · chat)
  health.js                키 유무·모델·베타 한도
  audio/transcriptions.js   음성 → 화자분리 전사 (무보관, 4.5MB/60s 한도)
  chat/completions.js       마스킹된 텍스트 → 일지·개념화 (모델 허용목록)
supabase/schema.sql        (선택) 무료 크레딧 — 상담 원문 컬럼이 없는 무보관 스키마
vercel.json                배포 설정 (헤더·함수 시간·리전)
manifest.webmanifest · sw.js · icon*.png   PWA 설치 파일
serve.py · start-mac.command · start-windows.bat   로컬 실행기
legal/                     법적 문서 원본 (privacy/terms/consent × ko/en)
LEGAL.md                   위 문서를 합친 배포용 문서 (자동 생성)
BETA-GUIDE.md              3분 배포 가이드
build.py                   의존성 없는 단일 파일 번들러 (dist/index.html · dist/mini/index.html)
scripts/                   검증 스크립트(아래)
```

## 6. 검증 스크립트

```bash
python3 build.py                       # 번들
python3 scripts/check-keys.py          # i18n 키 누락 검사
python3 -m http.server 8799 &          # 테스트용 정적 서버
python3 scripts/e2e-v3.py              # v3 전 항목: 가독성·시작 화면·기법 제안·암호화·PIN·파일명·위기·KR/EN·콘솔 0건 (59 checks)
python3 scripts/e2e.py                 # v2 회귀: 편집·스왑·마스킹·감사·내보내기·인쇄·와이프·모바일
python3 scripts/live-test.py           # 가짜 프록시로 업로드→전사→감사→분석→내보내기
python3 scripts/preview.py             # preview*.png 7종 재생성
python3 scripts/e2e-modes.py           # 5모드·설정·PII·보안·내보내기·문의 136항목
python3 scripts/security-audit.py      # 공격 페이로드 5회전 (0 vulnerabilities)
```
`scripts/e2e.py`, `preview.py`는 Playwright + Chromium이 필요합니다. `scripts/mock_openai.py`는 키 없이 라이브 경로를 검증하는 목 서버입니다.

---

## 7. 알려진 한계

- 실제 OpenAI 키/무료 AI 로그인으로의 호출과 대용량 실오디오 정확도는 이 저장소에서 검증하지 못했습니다(샘플·목 서버·Puter 대역으로 경로만 검증). 실기기에서 1회 돌려 확인하세요.
- 무료 AI(Puter)의 무료 한도와 모델 지원은 해당 서비스 정책에 따릅니다. 화자분리 옵션이 무시되면 단일 화자로 떨어질 수 있어, 화면의 원클릭 화자 뒤집기로 보정합니다.
- 위기 신호 감지는 키워드 기반 참고 표시입니다. 오탐/미탐이 있을 수 있고, 위험도 평가와 안전 계획은 상담자의 책임입니다.
- 기법 제안은 BYOK가 연결되면 모델이, 없으면 내장 기법 사전(13종)이 답합니다. 어느 쪽도 임상 판단을 대신하지 않습니다.
- 결제·계정·사용량 서버는 없습니다(가격 UI만).
- HWPX 기관 양식 출력은 다음 단계(DOCX/PDF/인쇄는 지원).
- 앱 안의 미니앱 화면에서는 API·마이크가 차단됩니다(위 2절 참고).
