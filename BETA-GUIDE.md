# 소곤 무료 베타 — 3분 배포 가이드

이 폴더 하나로 두 가지가 됩니다.

1. **내 PC에서 바로 실행** (인터넷·계정·비용 없음)
2. **Vercel 무료 플랜에 올려 외부 무료 베타로 공개** (0원)

그리고 이번 베타의 핵심은 **로그인 없는 즉시 모드**입니다. 이용자는 **회원가입·로그인·API 키 없이** 첫 화면에서 바로 상담 정리를 시작합니다. 음성은 브라우저 안에서 전사하고, 분석은 개인정보를 가린 글만 무료 AI로 보냅니다. 무료 AI가 막히면 이 기기의 규칙 기반 엔진이 초안을 만듭니다.

| 순서 | 엔진 | 키 필요? | 비용 |
|---|---|---|---|
| 1 | **즉시 모드** — 기본값 | 없음 (로그인 0번) | 0원 |
| 2 | Puter 무료 AI (선택) | 없음 (Puter 로그인 1회) | 0원 |
| 3 | 내 키 (BYOK, OpenAI 직접) | 있음 | 이용자 OpenAI 계정 |
| 4 | 자체 서버 프록시 (Vercel 함수) | 서버 환경변수 | 운영자 OpenAI 계정 |

---

## A. 내 PC에서 바로 실행 (1분)

| 운영체제 | 할 일 |
|---|---|
| 맥 | `start-mac.command` 더블클릭 |
| 윈도우 | `start-windows.bat` 더블클릭 |
| 둘 다 안 될 때 | 터미널에서 `python3 serve.py` |

- 작은 로컬 서버가 뜨고 브라우저가 자동으로 열립니다. 창을 닫으면 서버도 꺼집니다.
- **Python 3만 있으면 됩니다.** 추가 설치·결제·계정은 없습니다.
- 열린 화면에서 **파일 올리기 · 바로 녹음하기 · 텍스트 붙여넣기** 중 하나를 고르면 로그인 없이 바로 시작합니다. 파일은 처음 한 번 전사 모델을 내려받은 뒤 이 기기에서 전사합니다.
- 브라우저 주소창의 설치 아이콘(또는 ⋮ → 앱 설치)을 누르면 바탕화면/홈 화면에 앱으로 설치됩니다.
- 맥에서 "확인되지 않은 개발자" 경고가 뜨면: 파일 우클릭 → 열기 → 열기.
- 처음 실행이 막히면 터미널에서 `chmod +x start-mac.command` 한 번.

> `index.html`을 그냥 더블클릭(file://)하면 브라우저가 모듈·서비스워커·CDN 모델을 막습니다. 꼭 위 실행기를 쓰세요(또는 배포 주소).

---

## B. GitHub Pages에 올리기 (가장 간단, 함수 없이 0원)

즉시 모드는 서버가 필요 없습니다. 정적 호스팅만으로 충분합니다.

1. GitHub → New repository → 이름 예: `sogon-beta` → Public → Create
2. 이 폴더의 **안쪽 내용 전체**를 업로드 (Add file → Upload files, 폴더째 끌어다 놓기)
3. 저장소 → **Settings → Pages** → Source: `Deploy from a branch` → Branch: `main` / `/ (root)` → Save
4. 1~2분 뒤 `https://<아이디>.github.io/sogon-beta/` 가 열립니다. 그 주소가 베타 링크입니다.
   - 404가 뜨면 저장소에 `index.html` 이 최상위에 있는지 확인하세요.

> GitHub Pages는 HTTPS라서 **마이크 녹음·앱 설치·서비스워커**가 모두 동작합니다.
> 서버 프록시(`api/`)는 동작하지 않지만, 즉시 모드·Puter·BYOK·샘플은 그대로입니다.

---

## C. Vercel 무료 플랜에 올리기 (3분)

### 1) GitHub에 올리기
- (B에서 이미 올렸다면 이 단계는 건너뜁니다)
- github.com → New repository → 이름 예: `sogon-beta` → Create
- 이 폴더의 **안쪽 내용 전체**를 업로드 (Add file → Upload files, 폴더째 끌어다 놓기)
  - 또는 터미널:
    ```bash
    git init && git add . && git commit -m "sogon beta"
    git branch -M main
    git remote add origin https://github.com/<아이디>/sogon-beta.git
    git push -u origin main
    ```

### 2) Vercel에 연결
- vercel.com → 로그인 → **Add New → Project** → 방금 만든 저장소 Import
- Framework Preset: **Other**, Build Command: 비움, Output Directory: 비움 → **Deploy**
- 30초쯤 뒤 `https://<프로젝트>.vercel.app` 주소가 나옵니다. 그 주소가 베타 링크입니다.
- `vercel.json`이 이미 들어 있어서 서비스워커·매니페스트 헤더와 함수 실행 시간이 자동으로 잡힙니다.

### 3) 키 넣기 (선택 — 즉시 모드·Puter만 쓸 거라면 건너뜀)

기본 즉시 모드와 Puter 무료 AI는 **환경변수를 하나도 넣지 않아도** 전사·정리가 동작합니다. 서버 프록시(4순위)까지 쓰고 싶을 때만 키를 넣으세요.

- Vercel 프로젝트 → **Settings → Environment Variables**
  - `OPENAI_API_KEY` = `sk-...` (Production)
  - 축어록(화자분리): `DEEPGRAM_API_KEY`
  - 빠른 정리(화자 미분리): `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`
  - 선택: `STT_ENGINE`(auto/deepgram/cloudflare/openai), `STT_MODEL`, `LLM_MODEL`, `ALLOWED_MODELS`, `MAX_OUTPUT_TOKENS`
  - `auto`는 위 키 중 있는 것을 deepgram > cloudflare > openai 순으로 고릅니다.
- 저장 후 **Deployments → Redeploy**

### 4) 앱에서 엔진 확인

- 배포 주소 접속 → 상단 칩이 **로그인 없이 · 0원** 이면 바로 쓸 수 있는 상태입니다.
- 톱니(연결 설정)에서 네 가지 중 고를 수 있습니다: **즉시 모드**(기본) · **Puter 무료 AI** · **내 키(BYOK)** · **서버 프록시**
- **연결 확인**을 누르면 각 경로가 준비됐는지 알려 줍니다.

---

## D. 무료 플랜의 실제 한도 (미리 알고 있어야 할 것)

| 경로 | 한도 | 그래서 |
|---|---|---|
| **즉시 모드(기기 전사)** | 2시간 이하 파일, 브라우저 안에서 전사 | 서버·키·로그인 없음. 처음 한 번 모델(수십 MB) 내려받음 |
| **Puter 무료 AI(선택)** | 파일 25MB, 브라우저에서 직접 호출 | Puter 로그인 1회 필요 |
| Vercel 프록시 (Hobby) | 요청 본문 **4.5MB**, 함수 **60초** | 앱이 10분/3.5MB 단위로 나눠 보내므로 50분 회기도 통과합니다 |
| GitHub Pages (정적) | **API 없음** — `/api` POST는 405 | 무료 AI 또는 BYOK만. 프록시는 Vercel 배포에서만 |
| BYOK (브라우저 → OpenAI) | 사실상 없음(이용자 키) | 실제 회기를 많이 돌릴 때 |

- **무료 AI가 기본값**입니다. 운영자가 키를 넣지 않아도 베타 전체가 동작합니다.
- 무료 AI 호출은 이용자 브라우저에서 Puter로 직접 나가고, 우리 서버를 거치지 않습니다(개인정보 처리방침에 명시).
- 무료 3회 크레딧(`supabase/schema.sql`)은 **서버 프록시**를 쓸 때만 의미가 있습니다. 무료 AI는 횟수 제한을 두지 않습니다.

---

## E. Supabase (선택, 계정·크레딧을 서버에서 관리할 때)

1. supabase.com → New project (Free)
2. **SQL Editor** → `supabase/schema.sql` 전체 붙여넣기 → Run
3. Authentication → Email 로그인 켜기 (필요 시)
4. 나중에 서버 함수에서 `consume_beta_credit()` 을 호출하도록 연결

이 스키마에는 **상담 원문·음성·축어록 컬럼이 없습니다.** 의도된 설계입니다(무보관).

---

## F. 공개 전 체크리스트

- [ ] `legal/*.md`의 **운영자 문의처**를 실제 이메일로 바꾸고, `python3 scripts/build-legal.py` 다시 실행 (LEGAL.md와 앱 안 문서가 함께 갱신됩니다)
- [ ] 서비스 이름·브랜드 그대로 쓸지 확인 (`소곤 · Sogon`)
- [ ] `robots.txt` — 지금은 검색 노출 차단(`Disallow: /`). 공개 검색을 원하면 지우세요
- [ ] OPENAI_API_KEY를 넣었다면 사용 한도(OpenAI 대시보드)를 낮게 걸어 두기
- [ ] 실제 회기로 1회 테스트: 업로드 → 가린 항목 확인 → 일지 → 내보내기
- [ ] 내담자 동의서(앱 안 "내담자 녹음·전사 동의서")를 실제로 읽고 쓰는지 확인

---

## G. 문제 해결

| 증상 | 원인 / 해결 |
|---|---|
| Puter를 골랐는데 로그인 창이 안 뜸 | 팝업 차단을 해제하세요. 처리 버튼을 **한 번 더** 누르면 창이 뜹니다(사용자 클릭에서 이어져야 허용됨) |
| "전사 모델을 내려받지 못했습니다" | 네트워크가 막혀 CDN에 닿지 못했습니다. 파일은 기기에 그대로 있습니다. 연결 후 다시 시도하거나 **텍스트** 탭에 축어록을 붙여넣으세요 |
| 파일이 2시간을 넘는다고 함 | 이 기기 전사는 2시간까지입니다. 50분 단위로 나눠 올리거나 Puter/BYOK를 쓰세요 |
| `413` 또는 "4.5MB를 넘어" | Vercel 본문 한도(서버 프록시). 무료 AI 또는 BYOK로 바꾸세요 |
| "전사가 60초를 넘겨 중단" | Vercel 함수 시간 한도(서버 프록시). 무료 AI 또는 BYOK 권장 |
| "서버에 OPENAI_API_KEY가 없습니다" | 서버 프록시를 골랐는데 키가 없습니다. 환경변수 추가 후 Redeploy, 또는 즉시 모드로 전환 |
| "이 화면에서는 외부 API가 차단" | 앱 안 미니앱 화면입니다. 배포 주소나 `index.html`을 브라우저에서 여세요 |
| 마이크가 안 됨 | HTTPS(배포 주소) 또는 `localhost`에서만 마이크가 열립니다 |
| 설치 버튼이 안 보임 | Chrome/Edge(PC), Safari(iOS 16.4+). 앱 안 화면에서는 설치 대상이 아닙니다 |
| 흰 화면 | Python 서버가 꺼졌는지 확인. 다시 `start-mac.command` 실행 |

---

## H. 파일 지도

```
index.html               앱 본체 (빌드 결과, 이 파일 하나로 동작)
manifest.webmanifest     설치형 앱 정보
sw.js                    오프라인 캐시 (화면·아이콘만, 회기 데이터는 캐시하지 않음)
icon.svg · icon-*.png    앱 아이콘
start-mac.command        맥 실행기
start-windows.bat        윈도우 실행기
serve.py                 두 실행기가 함께 쓰는 로컬 서버
vercel.json              Vercel 설정 (헤더·함수 시간·리전)
api/                     Vercel 서버리스 함수 3개
supabase/schema.sql      (선택) 크레딧 스키마
LEGAL.md                 개인정보 처리방침 · 이용약관 · 동의서 (한/영)
legal/                   위 문서의 원본 마크다운
src/                     소스 (고칠 때)
  services/instant.js    무료 AI(Pollinations) 호출 — 비식별 텍스트만
  lib/instant-analysis.js  무료 AI 없이 쓰는 규칙 기반 분석(5모드)
  lib/stt-local.js       브라우저 받아쓰기 · 로컬 Whisper 전사
  services/puter.js      Puter 무료 AI(선택) — 전사·정리
  lib/pipeline.js        네 엔진(즉시 · Puter · BYOK · 프록시) 공통 인터페이스
dist/                    빌드 산출물 (dist/index.html, dist/mini/index.html)
build.py                 빌드 (의존성 없음, python3 build.py)
scripts/                 검증·아이콘·문서 생성 스크립트
```

## I. 고치고 다시 빌드하기

```bash
python3 build.py                  # dist/index.html, dist/mini/index.html 갱신
python3 scripts/build-legal.py    # 법적 문서 고친 뒤
python3 scripts/check-keys.py     # 문구 키 누락 검사
python3 scripts/e2e-v3.py         # 브라우저 검증 (Playwright 필요)
```

빌드 후에는 `dist/`의 `index.html`을 이 폴더 루트로 복사하거나, 다시 압축해 배포하세요.

## 5가지 기록 모드 (v0.9.0-beta.3)

| 모드 | 역할 표기 | 결과 탭 |
|---|---|---|
| 임상 상담 | 상담자 · 내담자 | 축어록 · 상담일지 · 사례개념화 · 기법 제안 |
| 연구·인터뷰 | [연구자] · [참여자 P01] | 연구 축어록(개방 코딩) · 요약/테마 · 질적 분석 · 탐침 질문 |
| 법률·노무 | [상담자] · [의뢰인] · [상대방] | 축어록 · 사건 정리 · 증거 체크 · 확인 질문 |
| HR 면담 | [면담자] · [대상자] | 축어록 · 사실 타임라인 · 진술 조서 · 후속 조치 |
| 입시·학원 | [컨설턴트] · [학생] · [학부모] | 축어록 · 강약점 진단 · 학부모 안내 · 커리큘럼 |

상단 모드 칩 또는 첫 화면의 "모드 바꾸기"에서 전환합니다. 설정에서 기본 모드·비식별화 기본값·순번·일지 형식·글자 크기·테마·캐릭터를 정할 수 있습니다.

## 도입·제휴 문의

앱 안 `도입 · 제휴` 버튼 → 유형/기관/규모/연락처/내용을 적고 **복사**, **GitHub 이슈**(공개), **이메일**(운영자 주소를 설정에 넣은 경우) 중 하나로 보냅니다. 폼 URL을 설정에 넣으면 바로 전송됩니다. 소스 코드에는 개인 연락처가 없습니다.

