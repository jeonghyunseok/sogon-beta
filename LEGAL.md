# 소곤 · Sogon — 법적 문서 모음

- 버전 0.9.3 · 시행일 2026-12-07
- 이 파일은 `legal/*.md`에서 자동 생성됩니다 (`python3 scripts/build-legal.py`).
- 앱 안에서는 설정 · 첫 화면 하단의 링크로 같은 내용을 모달에서 읽을 수 있습니다.
- 배포 전에 운영자 문의처(이메일)를 실제 주소로 바꾸세요. 현재는 "배포 페이지에 표시된 문의처"로 적혀 있습니다.

## 목차

1. [개인정보 처리방침 / Privacy Policy](#privacy)
2. [서비스 이용약관 / Terms of Service](#terms)
3. [내담자 녹음·전사 동의서 / Client Consent](#consent)

<a id="privacy"></a>

# 개인정보 처리방침

시행일: 2026년 12월 7일 · 버전 0.9.3 (무료 베타)

소곤(Sogon, 이하 "서비스")은 상담사가 회기 녹음을 축어록·상담일지·사례개념화 초안으로 정리하도록 돕는 웹 애플리케이션입니다. 서비스는 상담 기록이라는 민감한 정보를 다루므로, 무엇을 받고 무엇을 받지 않는지를 먼저 적습니다.

이 문서에서 "운영자"는 이 서비스를 배포·운영하는 사람을 말합니다. 문의처는 서비스를 내려받은 배포 페이지에 함께 표시됩니다.

## 1. 핵심 요약

- 기본 설정(무로그인 즉시 모드)은 회원가입·로그인·API 키를 요구하지 않습니다.
- 회기 음성은 기본적으로 **이용자의 브라우저(기기) 안에서** 전사됩니다. 오디오 파일은 어디에도 업로드하지 않습니다. 마이크 녹음의 실시간 받아쓰기를 켜면 브라우저·운영체제의 음성 인식 기능이 쓰이며, 그 처리는 해당 제공자의 정책을 따릅니다(기기 밖으로 전송될 수 있음).
- 분석에는 개인정보를 가린(비식별화한) 텍스트만 무료 AI(Pollinations)로 전송합니다. 응답이 없거나 한도에 걸리면 전송 없이 이 기기의 규칙 기반 엔진이 초안을 만듭니다.
- 회기 음성과 축어록은 운영자의 서버에 저장하지 않습니다.
- 작성 중인 기록 초안, API 키, 비식별화 사전은 이용자의 브라우저 안에만, AES-GCM 256으로 암호화되어 보관됩니다.
- Puter 무료 AI는 설정에서 직접 고를 때만 쓰이며, 그 경로만 로그인 창이 한 번 뜹니다.
- 광고·행태 추적 도구를 쓰지 않습니다. 쿠키를 이용한 프로파일링을 하지 않습니다.
- 무료 베타 기간에는 계정·결제·이용 기록 데이터베이스가 기본으로 켜져 있지 않습니다.

## 2. 처리하는 정보와 목적

### 2.1 이용자가 브라우저에서 입력하는 것

| 항목 | 어디에 있는가 | 목적 |
|---|---|---|
| 회기 음성 파일 또는 마이크 녹음 | 이용자 기기 메모리 (기본: 기기 안에서 전사, 업로드 없음) | 축어록 생성 |
| 축어록·일지·개념화 초안 | 이용자 브라우저 저장소(암호화) | 새로고침·실수로 인한 유실 방지 |
| 비식별화 사전(가릴 이름·단어) | 이용자 브라우저 저장소(암호화) | 전송 전 개인정보 가리기 |
| OpenAI API 키(선택) | 이용자 브라우저 저장소(암호화) 또는 메모리만 | 이용자 키로 직접 호출(BYOK) |
| 화면 설정(언어·글자 크기·모델) | 이용자 브라우저 저장소(평문, 비민감) | 화면 유지 |

### 2.2 운영 서버가 처리하는 것

- 무로그인 즉시 모드에서는 운영 서버가 전사·분석 요청을 받지 않습니다. 전사는 브라우저에서, 분석은 브라우저에서 무료 AI로 직접 이뤄집니다.
- 이용자가 자체 서버(프록시)를 고른 경우에만: 음성 파일을 받아 전사 API로 전달하고 응답을 돌려준 뒤 임시 사본을 삭제합니다(서버리스 함수의 파일 시스템은 함수 종료와 함께 사라집니다). 분석 요청은 이미 비식별화된 텍스트만 전달합니다.
- 접속 기록: 호스팅 사업자(Vercel)가 표준 접속 로그(IP 주소, 시각, 경로, 상태 코드, 사용자 에이전트)를 남길 수 있습니다. 이는 서비스 운영·장애 대응 목적이며, 요청 본문(음성·텍스트)은 로그에 남지 않습니다.

### 2.3 무로그인 즉시 모드에서 정보가 가는 곳

기본 설정은 **무로그인 즉시 모드** 입니다.

- **음성 → 글**: 오디오 파일은 브라우저 안의 Whisper 모델(처음 한 번 내려받아 캐시)로 이 기기에서 전사합니다. 파일 자체는 전송되지 않습니다. 모델 파일만 공개 CDN(Hugging Face/ jsDelivr)에서 내려받으며, 그 요청에는 회기 내용이 담기지 않습니다.
- **마이크 실시간 받아쓰기**: 브라우저 내장 음성 인식(Web Speech)을 씁니다. 이 기능은 브라우저·운영체제 제공자(예: Google, Apple)의 음성 인식 서비스를 사용할 수 있어, **음성이 기기 밖으로 전송될 수 있습니다.** 해당 처리는 그 제공자의 정책을 따릅니다. 기기 밖으로 내보내지 않으려면 실시간 받아쓰기를 끄고 파일 업로드(기기 전사)를 쓰면 됩니다.
- **텍스트 분석**: 비식별화가 끝난 텍스트만 무료 AI(Pollinations, text.pollinations.ai)로 보냅니다. 요청이 402·429·타임아웃·오프라인이면 보내지 않고 이 기기의 규칙 기반 엔진이 초안을 만듭니다.
- **Puter 무료 AI(선택)**: 설정에서 직접 고를 때만 씁니다. 처음 한 번 로그인 창이 뜨고, 로그인 상태는 Puter 도메인에 남습니다.
- 무료 AI를 쓰지 않으려면 설정에서 **내 키(BYOK)** 또는 **자체 서버**, 또는 즉시 모드(로컬 분석)를 고를 수 있습니다.

### 2.4 수집하지 않는 것

- 상담 원문, 음성, 축어록을 데이터베이스에 저장하지 않습니다.
- 이름·주민등록번호·연락처 등 이용자 신원 정보를 회원가입 없이 요구하지 않습니다.
- 광고 식별자, 제3자 분석 스크립트, 소셜 로그인 추적을 사용하지 않습니다.

## 3. 국외 이전 및 제3자 제공

서비스는 다음 사업자의 API를 이용합니다. 요청은 이용자가 화면에서 처리를 시작할 때만 발생합니다.

| 받는 자 | 이전 항목 | 목적 | 이전 시점·방법 |
|---|---|---|---|
| Pollinations (text.pollinations.ai, 무료 AI 기본 경로) | 비식별화된 텍스트 | 문장 생성(일지·개념화 초안) | 분석 버튼을 누를 때 브라우저에서 HTTPS로 직접(실패 시 전송 없음) |
| 브라우저·운영체제 음성 인식 제공자 (예: Google, Apple) | 마이크 음성 | 실시간 받아쓰기 | 실시간 받아쓰기를 켰을 때 브라우저가 처리 |
| Hugging Face / jsDelivr (CDN) | 모델 파일 요청(회기 내용 없음) | 브라우저 전사 모델 내려받기 | 파일 전사 시 모델 최초 1회 |
| Puter Technologies (미국, 선택) | 음성, 비식별화된 텍스트 | 무료 음성 인식·문장 생성 | 설정에서 Puter를 골랐을 때 브라우저에서 직접 |
| OpenAI, L.L.C. (미국) | 음성 파일(전사 단계), 비식별화된 텍스트(분석 단계) | 음성 인식, 문장 생성 | 내 키 또는 자체 서버를 골랐을 때 HTTPS로 전송 |
| Vercel Inc. (미국) | 요청 본문(일시 처리), 접속 로그 | 웹 호스팅, 서버리스 실행 | 서비스 접속 시 |
| Supabase Inc. (미국, 선택 사항) | 이메일 등 계정 정보, 크레딧 잔액, 사용 횟수 | 베타 크레딧 관리 | 운영자가 계정 기능을 켠 경우에만 |

운영자는 위 목적 외로 정보를 판매·대여하지 않습니다. 법령에 따라 수사기관이 적법하게 요구하는 경우에는 해당 범위에서 제공할 수 있습니다.

OpenAI API로 전송된 데이터의 보관 기간과 학습 이용 여부는 OpenAI의 API 데이터 정책을 따릅니다. 운영자는 이용자가 각 사의 정책을 확인할 수 있도록 이 문서에 링크 대신 사업자 이름을 명시합니다.

## 4. 보관 기간

- 서버: 회기 음성·텍스트를 보관하지 않습니다(요청 처리 직후 파기).
- 브라우저: 탭을 닫으면 초안과 키가 사라집니다. PIN을 설정한 경우 저장된 암호문은 PIN 없이 복호화할 수 없습니다. 이용자는 언제든 "모든 데이터 지우기"로 즉시 삭제할 수 있습니다.
- 전사 모델 캐시: 브라우저 캐시에 모델 파일(수십 MB)이 남을 수 있습니다. 회기 내용은 포함되지 않으며 브라우저 설정에서 지울 수 있습니다.
- 내보낸 파일(Word·Markdown·PDF): 이용자의 기기에 저장되며, 보관과 파기는 이용자의 책임입니다.
- 접속 로그: 호스팅 사업자의 기본 보관 정책을 따릅니다.

## 5. 내담자 정보에 관한 안내

상담 기록에는 내담자의 민감한 정보가 포함됩니다. 서비스는 이를 돕기 위해 다음을 제공합니다.

- 전송 전 자동 비식별화(전화·이메일·주민등록번호·카드·계좌 및 이용자가 등록한 이름·직장·지역)
- 기기 안 전사(파일 업로드) — 음성 원본이 밖으로 나가지 않는 기본 경로
- 전송 전 점검 화면에서 남은 노출이 0건인지 확인
- 업로드 파일명 즉시 비식별화
- 화면 잠금(PIN), 자동 잠금, 전체 삭제

다만 비식별화는 완전하지 않습니다. 음성 자체는 전사 단계에서 마스킹되지 않으며, 문맥상 특정될 수 있는 표현은 자동으로 가려지지 않을 수 있습니다. 내담자에게 녹음·전사·AI 보조 정리의 사실을 알리고 동의를 받을 책임은 상담자(이용자)에게 있습니다. 서비스는 그 동의서 양식을 함께 제공합니다.

## 6. 이용자의 권리

이용자는 언제든 다음을 할 수 있습니다.

- 자신의 브라우저에 저장된 값을 확인·삭제하기: 설정 → 보안 → 모든 데이터 지우기
- API 키 보관을 메모리로 제한하기: 연결 설정 → 이번 탭에서만
- 운영자에게 처리 정지·삭제를 요청하기: 배포 페이지의 문의처

운영자는 서버에 회기 데이터를 보관하지 않으므로, 서버 쪽 삭제 요청은 접속 로그 범위에 한정됩니다.

## 7. 안전성 확보 조치

- 전 구간 HTTPS
- 브라우저 저장 값 AES-GCM 256 암호화, PIN 사용 시 PBKDF2-SHA256 150,000회로 키 유도
- 서버에 비밀 키를 두지 않는 BYOK 방식 지원(이용자 키는 OpenAI로만 전송)
- 서버리스 함수에 데이터베이스 연결 없음(무보관 구조)

## 8. 아동의 개인정보

서비스는 만 14세 미만 아동을 대상으로 하지 않으며, 아동의 정보를 직접 수집하지 않습니다. 상담 현장에서 아동·청소년의 기록을 다루는 경우, 보호자 동의 등 관련 법령과 기관 규정을 확인하는 것은 이용자의 책임입니다.

## 9. 자동화된 결정

서비스는 이용자에게 법적 효과를 발생시키는 자동화된 결정을 하지 않습니다. AI가 만든 문서는 초안이며, 최종 판단과 기록의 책임은 상담자에게 있습니다.

## 10. 방침의 변경

운영자는 이 방침을 바꿀 때 시행일과 버전을 갱신하고, 앱 안의 이 문서와 배포 페이지에 함께 반영합니다. 중요한 변경(수집 항목 추가, 제3자 제공 확대)은 시행 전에 앱 첫 화면에서 알립니다.

## 11. 문의

개인정보 처리에 관한 문의, 열람·삭제 요청은 아래 주소로 보내 주세요.

- 문의: jhs92043@gmail.com
- 앱 안의 ‘도입 · 제휴 문의’에서도 같은 주소로 메일이 열립니다.

베타 기간에는 개인정보 보호 책임자를 운영자가 겸합니다.

---

Effective 7 December 2026 · Version 0.9.3 (free open beta)

Sogon ("the service") is a web application that helps counselors turn a session recording into a verbatim transcript, a progress note and a conceptualization draft. It handles clinical material, so this document starts with what the service does and does not receive.

"The operator" is the person who deploys and runs this copy of the service. The contact address is shown on the page you downloaded it from.

## 1. In short

- The default setting (no-login instant mode) asks for no sign-up, no login and no API key.
- Session audio is transcribed **inside your browser (device)** by default. Audio files are not uploaded anywhere. If you turn on live dictation, the browser or operating system's speech service is used, and that provider's policy applies (audio may leave the device).
- Analysis receives redacted text only, sent to a free AI (Pollinations). If it does not answer or is rate-limited, no text is sent and an on-device rule engine drafts the note.
- Session audio and transcripts are not stored on the operator's servers.
- Draft notes, your API key and your redaction list live only in your browser, encrypted with AES-GCM 256.
- The Puter free AI is used only when you choose it in the settings, and only that path shows a sign-in window once.
- No advertising or behavioural tracking, and no cookie-based profiling.
- During the free beta there is no account, payment or usage database turned on by default.

## 2. What is processed, and why

### 2.1 What you enter in the browser

| Item | Where it lives | Purpose |
|---|---|---|
| Session audio or microphone recording | Your device's memory (on-device transcription by default; no upload) | Produce the verbatim |
| Verbatim, note and conceptualization drafts | Your browser storage (encrypted) | Survive a reload or an accidental close |
| Redaction list (names and words to hide) | Your browser storage (encrypted) | Remove identifiers before sending |
| OpenAI API key (optional) | Your browser storage (encrypted) or memory only | Call OpenAI directly with your own key (BYOK) |
| Display settings (language, text size, model) | Your browser storage (plain, non-sensitive) | Keep the interface as you set it |

### 2.2 What the server processes

- In no-login instant mode the operator's server receives no transcription or analysis request: transcription runs in the browser and analysis goes from the browser to the free AI.
- Only if you choose your own server (proxy): the audio is received, passed to the transcription API and returned, and the temporary copy is deleted (a serverless file system ends with the invocation). Analysis receives redacted text only.
- Access logs: the hosting provider (Vercel) may record standard request metadata (IP address, time, path, status code, user agent) for operations and incident response. Request bodies (audio, text) are not part of those logs.

### 2.3 Where data goes in no-login instant mode

The default setting is **no-login instant mode**.

- **Audio to text**: the audio file is transcribed on this device by a Whisper model running in the browser (downloaded once and cached). The file itself is not sent. Only the model files are downloaded from a public CDN (Hugging Face / jsDelivr); those requests contain no session content.
- **Live dictation**: the browser's built-in speech recognition is used. That feature may rely on the browser or operating system vendor's speech service (for example Google or Apple), so **audio may leave the device** and that vendor's policy applies. To keep audio on the device, leave live dictation off and use file upload (on-device transcription).
- **Text analysis**: only redacted text is sent to the free AI (Pollinations, text.pollinations.ai). On 402, 429, timeout or offline, nothing is sent and the on-device rule engine drafts the note.
- **Puter free AI (optional)**: only when you choose it. A sign-in window appears once and the session stays on Puter's domain.
- To avoid the free AI entirely, choose **your own key (BYOK)**, **your own server**, or instant mode with local analysis.

### 2.4 What is never collected

- No transcript, audio or clinical text in a database.
- No sign-up, so no name, national ID or phone number is requested.
- No advertising identifiers, third-party analytics scripts or social login tracking.

## 3. International transfer and third parties

The service calls the following providers, and only when you start processing in the interface.

| Recipient | Data | Purpose | When and how |
|---|---|---|---|
| Pollinations (text.pollinations.ai, default free AI) | Redacted text | Text generation (note and conceptualization drafts) | From your browser over HTTPS when you press analyze (nothing sent if it fails) |
| Browser/OS speech provider (e.g. Google, Apple) | Microphone audio | Live dictation | When live dictation is on, handled by the browser |
| Hugging Face / jsDelivr (CDN) | Model file requests (no session content) | Download the in-browser transcription model | First file transcription (one download) |
| Puter Technologies (USA, optional) | Audio, redacted text | Free speech recognition and text generation | Only when you choose Puter in the settings |
| OpenAI, L.L.C. (USA) | Audio (transcription), redacted text (analysis) | Speech recognition, text generation | Only when you choose your own key or your own server, over HTTPS |
| Vercel Inc. (USA) | Request bodies (transient), access logs | Web hosting, serverless execution | When you open or use the service |
| Supabase Inc. (USA, optional) | Account email, credit balance, usage counts | Beta credit accounting | Only if the operator turns on accounts |

The operator does not sell or rent this information. Information may be disclosed where a lawful request from authorities applies, to that extent only.

Retention and model-training use by OpenAI are governed by OpenAI's API data policy. The operator names the providers here so you can check their terms.

## 4. Retention

- Server: audio and text are not retained; they are discarded after the request is handled.
- Browser: drafts and keys disappear when the tab closes. With a PIN set, the stored ciphertext cannot be decrypted without that PIN. "Erase everything" deletes it immediately.
- Transcription model cache: model files (tens of MB) may remain in the browser cache. They contain no session content and can be cleared in the browser settings.
- Exported files (Word, Markdown, PDF) are saved on your device; keeping and deleting them is your responsibility.
- Access logs follow the hosting provider's standard retention.

## 5. About client information

Clinical records contain sensitive information about clients. To help with that, the service provides:

- Automatic redaction before sending (phone, email, national ID, card, account numbers, plus names, employers and places you register)
- A pre-flight audit that shows whether any exposure remains
- Immediate de-identification of uploaded file names
- Screen lock (PIN), auto-lock and erase-everything

Redaction is not complete. Audio itself is not redacted at the transcription step, and context can still identify a person. Telling your client that the session is recorded, transcribed and assisted by AI, and obtaining their consent, is the counselor's responsibility. The service provides a consent form for that purpose.

## 6. Your rights

You can, at any time:

- Inspect or delete what your browser holds: Settings → Security → Erase everything
- Keep the API key in memory only: Connection settings → This tab only
- Ask the operator to stop processing or delete data: through the contact on the deployment page

Because the server holds no session data, a server-side deletion request can only cover access logs.

## 7. Security measures

- HTTPS end to end
- AES-GCM 256 for stored values, with PBKDF2-SHA256 (150,000 rounds) key derivation when a PIN is used
- BYOK, so the operator can run the service without holding a secret key; your key goes only to OpenAI
- No database connection in the serverless functions (zero-retention design)

## 8. Children

The service is not directed to children under 14 and does not collect their information directly. If you document sessions with children or adolescents, compliance with guardian consent and your institution's rules is your responsibility.

## 9. Automated decisions

The service makes no automated decision that produces legal effects for you. AI output is a draft; the final judgement and the record remain the counselor's.

## 10. Changes

When this policy changes, the effective date and version are updated here and in the app. Material changes (new data collected, wider sharing) are announced on the app's start screen before they take effect.

## 11. Contact

Questions and access or deletion requests go to:

- Contact: jhs92043@gmail.com
- The app's “Pilot & partnership” screen opens an email to the same address.

During the beta the operator also acts as the privacy contact.

---

<a id="terms"></a>

# 서비스 이용약관

시행일: 2026년 12월 7일 · 버전 0.9.3 (무료 베타)

## 제1조 목적

이 약관은 소곤(Sogon, 이하 "서비스")의 이용 조건과 절차, 운영자와 이용자의 권리·의무를 정합니다. 서비스를 설치하거나 사용하면 이 약관에 동의한 것으로 봅니다.

## 제2조 서비스의 내용

서비스는 상담 회기 녹음을 바탕으로 다음을 만들어 주는 기록 보조 도구입니다.

1. 화자와 시간이 표시된 축어록
2. 상담일지 초안(SOAP, 영어의 경우 DAP·BIRP 포함)
3. 사례개념화 초안과 수퍼비전 질문
4. 다음 회기에 쓸 기법 제안
5. 개인정보 비식별화와 전송 전 점검, 문서 내보내기(인쇄·PDF·Word·Markdown·텍스트)

## 제3조 베타 서비스의 성격

1. 서비스는 현재 무료 공개 베타입니다. 기능이 바뀌거나 중단될 수 있고, 사전 예고 없이 오류가 발생할 수 있습니다.
2. 베타 기간에는 이용료를 받지 않습니다. 무료 범위(예: 무료 실행 3회)는 운영 설정에 따라 달라질 수 있으며, 화면에 표시된 범위가 우선합니다.
3. 운영자는 베타를 정식 서비스로 전환할 때 요금제를 도입할 수 있습니다. 이 경우 유료 전환 전에 앱 안에서 알리고, 이용자가 원하지 않으면 이용을 중단할 수 있습니다.
4. 운영자는 베타 기간 중이라도 아래 사유가 있으면 서비스 제공을 일시 중단할 수 있습니다: 보안 사고, 호스팅·API 사업자의 정책 변경, 법령상 의무, 운영 비용 부담.

## 제4조 이용자의 의무

1. 이용자는 내담자에게 녹음·전사·AI 보조 정리의 사실을 알리고 필요한 동의를 받아야 합니다. 동의가 없는 녹음을 서비스에 넣어서는 안 됩니다.
2. 이용자는 AI가 만든 초안을 검토하지 않고 그대로 제출·보관하지 않아야 합니다. 진단·평가·치료 판단의 최종 책임은 자격을 가진 상담자에게 있습니다.
3. 다음 행위를 하지 않아야 합니다: 타인의 개인정보를 부당하게 처리하는 행위, 서비스의 취약점을 악용하는 행위, 자동화된 대량 요청으로 서비스나 제3자 API에 부담을 주는 행위, 법령이나 소속 기관의 규정을 위반하는 행위.
4. 이용자는 자신의 기기와 브라우저 저장소, API 키를 안전하게 관리해야 합니다. 공용 기기에서는 키를 저장하지 않아야 합니다.

## 제5조 요금과 결제

1. 베타 기간에는 결제 기능이 연결되어 있지 않습니다. 화면에 표시되는 요금제는 구조 안내이며 청구가 발생하지 않습니다.
2. 서비스는 회원가입·로그인·키 입력이 필요 없는 즉시 모드를 기본으로 제공하며, 이 경로에 대해 운영자는 이용료를 받지 않습니다. 즉시 모드에서 음성은 이용자 기기에서 전사되고, 분석은 비식별화된 텍스트만 무료 AI로 전송됩니다(무료 AI의 한도와 정책은 해당 사업자의 것을 따릅니다). 브라우저 실시간 받아쓰기를 켠 경우 음성 처리는 브라우저·운영체제 제공자의 정책을 따릅니다.
3. 이용자가 자기 OpenAI API 키를 연결한 경우, 그 호출 요금은 이용자와 OpenAI 사이의 계약에 따라 이용자에게 부과됩니다. 운영자는 이를 대신 결제하지 않습니다.
4. 정식 서비스에서 유료 결제를 도입할 경우, 결제·환불·해지 조건을 별도로 고지합니다.

## 제6조 지식재산

1. 이용자가 입력한 음성·텍스트와 서비스로 만들어 낸 문서는 이용자의 것입니다. 운영자는 이를 서비스 제공 목적 외로 사용하지 않습니다.
2. 서비스의 화면, 코드, 브랜드(소곤·Sogon)와 캐릭터는 운영자의 것입니다. 사전 서면 동의 없이 복제·배포·판매할 수 없습니다.
3. 이용자가 서비스 사용 경험을 바탕으로 한 의견을 보내면, 운영자는 서비스 개선 목적으로 이를 활용할 수 있습니다.

## 제7조 개인정보

개인정보의 처리에 관해서는 별도의 개인정보 처리방침이 이 약관에 우선하여 적용됩니다. 서비스는 회기 음성과 축어록을 서버에 저장하지 않습니다.

## 제8조 보증의 제한

1. 서비스는 "있는 그대로" 제공됩니다. 운영자는 전사·분석 결과의 정확성, 특정 목적에의 적합성, 중단 없는 제공을 보증하지 않습니다.
2. 서비스는 의료·심리 치료 행위를 대신하지 않으며, 진단 도구가 아닙니다. 위기 상황의 판단과 안전 계획은 상담자의 책임입니다.
3. 운영자는 서비스가 각국의 규제(예: HIPAA, GDPR, 의료법, 개인정보보호법)를 충족한다고 인증하지 않습니다. 규제 준수 여부는 이용 기관과 이용자가 확인해야 합니다.

## 제9조 책임의 제한

운영자는 고의 또는 중대한 과실이 없는 한, 서비스 사용으로 발생한 간접적·특별·징벌적 손해, 데이터 유실, 업무 중단, 제3자 API의 장애로 인한 손해에 대해 책임을 지지 않습니다. 베타 기간에 운영자가 부담하는 총 책임은 이용자가 베타 기간에 지급한 금액(0원)을 한도로 합니다. 다만 법령상 제한할 수 없는 책임은 그러하지 않습니다.

## 제10조 이용 중단과 해지

이용자는 언제든 서비스 사용을 그만둘 수 있으며, 설정의 "모든 데이터 지우기"로 브라우저에 저장된 값을 삭제할 수 있습니다. 운영자는 약관 위반, 보안 위협, 법령상 요구가 있을 때 이용을 제한할 수 있습니다.

## 제11조 약관의 변경

운영자는 약관을 변경할 때 시행일과 버전을 갱신하고 앱 안에 반영합니다. 이용자에게 불리한 중요한 변경은 시행 전에 앱 첫 화면에서 알립니다. 변경 후에도 서비스를 계속 사용하면 변경된 약관에 동의한 것으로 봅니다.

## 제12조 준거법과 분쟁

이 약관은 대한민국 법을 준거법으로 합니다. 분쟁이 생기면 당사자는 성실히 협의하고, 협의가 이루어지지 않으면 민사소송법상 관할 법원에 제기합니다.

## 제13조 문의

약관에 관한 문의는 jhs92043@gmail.com 으로, 또는 앱의 ‘도입 · 제휴 문의’ 화면에서 보내 주세요.

---

Effective 7 December 2026 · Version 0.9.3 (free open beta)

## 1. Purpose

These terms set out the conditions for using Sogon ("the service") and the rights and obligations of the operator and the user. Installing or using the service means you accept them.

## 2. What the service does

The service turns a session recording into:

1. A verbatim transcript with speakers and timestamps
2. A progress-note draft (SOAP; DAP and BIRP in English)
3. A conceptualization draft with supervision questions
4. Technique suggestions for the next session
5. Redaction before sending, a pre-flight audit, and export (print, PDF, Word, Markdown, text)

## 3. Beta conditions

1. The service is a free public beta. Features may change or be withdrawn, and faults may occur without notice.
2. There is no fee during the beta. The free allowance (for example, three free runs) depends on the deployment's configuration; the figure shown on screen governs.
3. The operator may introduce paid plans when the beta becomes a general release. Any such change is announced in the app before it applies, and you may stop using the service if you do not want it.
4. The operator may suspend the service during the beta for security incidents, changes in hosting or API provider policy, legal obligations, or unsustainable operating cost.

## 4. Your obligations

1. Tell your client that the session is recorded, transcribed and assisted by AI, and obtain the consent your setting requires. Do not upload recordings you have no consent to process.
2. Review AI drafts before you submit or file them. Clinical judgement and the record remain the responsibility of the qualified counselor.
3. Do not use the service to process another person's data unlawfully, to exploit vulnerabilities, to place unreasonable automated load on the service or its API providers, or in breach of law or your institution's rules.
4. Keep your device, browser storage and API key safe. Do not store a key on a shared device.

## 5. Fees and payment

1. No checkout is connected during the beta. Prices shown in the app describe the intended structure and are not charged.
2. The service offers an instant mode that needs no sign-up, login or key, and the operator charges nothing for it. In instant mode audio is transcribed on your device and only redacted text is sent to the free AI (that provider's limits and policies apply). If you turn on live browser dictation, audio processing follows the browser or operating system vendor's policy.
3. If you connect your own OpenAI API key, usage charges are between you and OpenAI. The operator does not pay them on your behalf.
4. If paid plans are introduced, payment, refund and cancellation terms will be published separately.

## 6. Intellectual property

1. The audio and text you enter, and the documents the service produces from them, are yours. The operator does not use them for any purpose other than providing the service.
2. The interface, code, brand (Sogon) and character belong to the operator. They may not be copied, distributed or sold without written permission.
3. If you send feedback, the operator may use it to improve the service.

## 7. Privacy

The separate Privacy Policy governs the processing of personal information and prevails over these terms on that subject. Session audio and transcripts are not stored on a server.

## 8. No warranty

1. The service is provided "as is". The operator does not warrant the accuracy of transcription or analysis, fitness for a particular purpose, or uninterrupted availability.
2. The service does not provide medical or psychotherapeutic care and is not a diagnostic instrument. Risk assessment and safety planning remain the counselor's responsibility.
3. The operator does not certify that the service meets any particular regulation (for example HIPAA, GDPR, or national health and privacy law). Compliance is for you and your institution to determine.

## 9. Limitation of liability

Except for wilful misconduct or gross negligence, the operator is not liable for indirect, special or punitive damages, lost data, interrupted work, or failures of third-party APIs. During the beta, the operator's total liability is limited to the amount you paid for the beta (zero). Nothing here limits liability that cannot be limited by law.

## 10. Ending use

You may stop using the service at any time and delete what your browser holds with Settings → Erase everything. The operator may restrict use for breach of these terms, security threats, or legal requirements.

## 11. Changes to these terms

Changes are published here with a new effective date and version. Material changes that disadvantage users are announced on the app's start screen before they apply. Continuing to use the service after a change means you accept it.

## 12. Governing law

These terms are governed by the laws of the Republic of Korea. Disputes are first discussed in good faith; failing that, they are brought before the court with jurisdiction under Korean civil procedure.

## 13. Contact

Questions about these terms go to jhs92043@gmail.com, or through the app's “Pilot & partnership” screen.

---

<a id="consent"></a>

# 내담자 녹음·전사 동의서

버전 0.9.3 · 2026년 12월 7일

이 문서는 상담사가 회기를 녹음하고 전사·정리 도구를 사용할 때, 내담자에게 설명하고 동의를 받기 위한 양식입니다. 상담사는 아래 설명을 소리 내어 읽고, 내담자가 이해했는지 확인한 뒤 서명을 받습니다.

## 1. 상담사가 읽는 설명

안녕하세요. 오늘 상담 내용을 정확히 기록으로 남기기 위해 녹음과 기록 정리 도구를 함께 사용하려고 합니다.

- 녹음은 상담 기록을 작성하기 위해서만 사용합니다. 전사가 끝나면 원본 음성은 바로 삭제하고, 별도로 보관하지 않습니다.
- 음성은 원칙적으로 제 기기(브라우저) 안에서 글로 바뀌며, 원본 파일을 외부로 올리지 않습니다. 실시간 받아쓰기를 켜면 브라우저·운영체제의 음성 인식 기능이 쓰여 음성이 기기 밖으로 전송될 수 있습니다. 정리된 글은 이름·연락처·직장·가족 같은 개인정보를 가린 뒤에만 분석 서비스로 전송합니다.
- 정리된 기록은 제가 직접 확인하고 고친 뒤, 수퍼비전과 상담 기록 보관 목적으로만 사용합니다.
- 녹음을 원하지 않으시면 지금 말씀해 주세요. 상담은 그대로 진행되고, 기록은 제가 손으로 작성합니다. 녹음을 거부하셔도 상담이나 제 관계에 어떤 불이익도 없습니다.
- 한 번 동의하셨어도 언제든 철회하실 수 있습니다. 철회하시면 그 시점 이후의 녹음은 하지 않고, 이미 만든 기록의 처리 방법도 함께 상의하겠습니다.

동의 여부를 말씀해 주시면 감사하겠습니다.

## 2. 확인 질문

상담사는 서명 전에 다음을 확인합니다.

1. 설명을 이해하셨나요?
2. 녹음과 전사, AI 보조 정리에 동의하시나요?
3. 기록에서 가리고 싶은 이름이나 표현이 따로 있으신가요?
4. 녹음 파일을 제가 보관하지 않는다는 점을 이해하셨나요?

## 3. 동의 내용

| 항목 | 내용 | 동의 |
|---|---|---|
| 회기 녹음 | 상담 진행 중 음성을 녹음합니다 | 예 / 아니오 |
| 전사(음성 → 글) | 음성을 음성 인식 서비스로 전송해 글로 바꿉니다 | 예 / 아니오 |
| AI 보조 정리 | 개인정보를 가린 글을 분석 서비스로 보내 기록 초안을 만듭니다 | 예 / 아니오 |
| 수퍼비전 활용 | 개인정보를 가린 기록을 수퍼비전에 사용합니다 | 예 / 아니오 |
| 원본 파기 | 전사 후 원본 음성을 삭제합니다 | 확인 |

## 4. 서명

- 내담자 성명: ____________________________
- 서명: ____________________________
- 날짜: ________년 ____월 ____일
- 설명한 상담사: ____________________________
- 서명: ____________________________

## 5. 상담사를 위한 안내

- 동의는 회기마다 새로 받는 것이 안전합니다. 최소한 녹음 방식이나 사용 도구가 바뀌면 다시 받습니다.
- 내담자가 거부하면 녹음 없이 진행합니다. 앱은 동의 확인 없이는 처리를 시작하지 않습니다.
- 아동·청소년의 경우 보호자 동의와 기관 규정을 함께 확인합니다.
- 이 양식은 일반적인 안내문이며 법률 자문이 아닙니다. 소속 기관의 동의서 양식이 있으면 그것을 우선합니다.
- 서명본은 상담 기록과 같은 수준으로 보관하고, 앱에는 넣지 않는 것을 권합니다.

---

Version 0.9.3 · 7 December 2026

This form is for the counselor to explain recording and transcription assistance and to obtain consent. Read the explanation aloud, check that the client understands, then sign.

## 1. Explanation to read aloud

Before we start, I would like to record this session and use a note-taking tool to help me write the record accurately.

- The recording is used only to prepare the session record. As soon as it has been transcribed, the original audio is deleted and not kept.
- As a rule the audio is turned into text on my own device (in the browser) and the original file is not uploaded. If live dictation is on, the browser or operating system speech service is used and audio may leave the device. The written text has identifying details removed — name, contact, employer, family — before it is sent to the analysis service.
- I review and correct the note myself, and use it only for supervision and my clinical records.
- If you would rather not be recorded, tell me now. We continue as usual and I write the note by hand. Refusing makes no difference to your care or to our work together.
- You may withdraw consent at any time. If you do, I stop recording from that point and we agree together how to handle any record already made.

Please tell me whether that is alright with you.

## 2. Check before signing

1. Was the explanation clear?
2. Do you consent to recording, transcription and AI-assisted note preparation?
3. Is there any name or detail you want removed from the record?
4. Do you understand that I do not keep the audio file?

## 3. Consent

| Item | What happens | Consent |
|---|---|---|
| Session recording | Audio is recorded during the session | Yes / No |
| Transcription | Audio is sent to a speech recognition service and turned into text | Yes / No |
| AI-assisted notes | Redacted text is sent to an analysis service to draft the note | Yes / No |
| Supervision use | The redacted record is used in supervision | Yes / No |
| Deletion of audio | The original audio is deleted after transcription | Acknowledged |

## 4. Signatures

- Client name: ____________________________
- Signature: ____________________________
- Date: ____________________________
- Counselor who explained: ____________________________
- Signature: ____________________________

## 5. Notes for the counselor

- Obtain consent for each session where possible, and at least whenever the recording method or the tools change.
- If the client declines, proceed without recording. The app will not start processing without the consent checkbox.
- For children and adolescents, also confirm guardian consent and your institution's rules.
- This form is general information, not legal advice. If your institution has its own form, use that one.
- Keep signed forms at the same level of protection as the clinical record, and preferably outside the app.

---
