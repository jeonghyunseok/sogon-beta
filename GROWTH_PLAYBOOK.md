# 소곤 그로스 플레이북 — 카운트 설계 · 8주 진도 · 홍보 글 4종

> 작성 2026-12-06 · 대상 제품 `projects/counseling-scribe-mvp` (v0.9 무료 오픈 베타)
> 짝 문서: [`B2B_PROPOSAL.md`](./B2B_PROPOSAL.md) (기관 제안서)
> **이 문서의 원칙**: 0원으로 시작하고, 돈이 드는 결정은 숫자가 모인 뒤에 합니다. 외부 게시·발송은 대표님 승인 후에만 합니다.

---

## 0. 3줄 요약

1. **북극성 지표는 "이번 주에 일지를 내보낸 상담사 수"**(WEC, Weekly Exporting Counselors)입니다. 방문 수가 아니라 *실제로 문서를 뽑아 쓴 사람*입니다.
2. 카운트 5개(`page_view` · `sample_run` · `live_transcribe` · `export_doc` · `waitlist_submit`)를 심고, **8주 동안 채널 4개(대학원·국내 카페·개발자 커뮤니티·영문 Reddit)를 순서대로** 엽니다.
3. 유료 전환은 감으로 하지 않고 **3개 조건이 동시에 충족될 때** 시작합니다(5절). 그 전까지는 0원입니다.

---

## 1. 지금 위치 (2026-12-06)

| 항목 | 상태 |
|---|---|
| 제품 | v3 완성. 축어록·일지(SOAP/DAP/BIRP)·개념화·기법카드·비식별화 감사·AES-GCM·PIN·내보내기 동작 |
| 배포 | Vercel 무료 플랜 3분 배포 가이드 있음(`BETA-GUIDE.md`). 실제 공개 URL은 아직 없음 |
| 결제 | 없음(가격 UI만) |
| 계정 | 없음(서버 DB 없음). 무료 횟수 카운터는 브라우저에만 |
| 계측 | **없음** — 지금은 방문·사용을 하나도 셀 수 없음 |
| 사업자 | 없음. ⚠️ **실업급여 수급 중이면 사업자등록 = 취업 간주 → 수급 중단** (8절) |

**따라서 첫 작업은 제품이 아니라 계측입니다.** 지금 배포하면 "몇 명이 왔는지"조차 모른 채 8주를 보냅니다.

---

## 2. 카운트 5개 — 정의와 삽입 위치

### 2.1 이벤트 스키마 (개인정보 0)

```js
// 모든 이벤트 공통. 내담자 관련 값은 절대 넣지 않습니다.
// 금지: 파일명, 내담자 이름, 회기 내용, 단어장, IP, 브라우저 지문
{ e: 'live_transcribe', p: { lang:'ko', transport:'puter', turns:128, audio_min:50, ok:true }, ts: 1765000000000 }
```

| 이벤트 | 언제 | 파라미터 | 무엇을 알게 되는가 | 심는 곳 |
|---|---|---|---|---|
| `page_view` | 화면이 열릴 때 | `path`, `utm_source`, `utm_campaign`, `lang` | 어느 채널이 사람을 데려오는가 | 자동(비콘 1줄). 코드 수정 없음 |
| `sample_run` | 샘플 회기를 연 직후 | `sample`(ko-career/ko-family/en-burnout/en-boundaries), `src`(start/sample) | **첫 60초에 제품을 이해했는가** | `src/app.js` › `openSample(id)` (L241) — 세션당 1회만 |
| `live_transcribe` | 실제 녹음·파일의 전사가 **성공**한 직후 | `lang`, `transport`(puter/byok/proxy), `turns`, `audio_min`, `ok` | 진짜 회기를 넣은 사람 수(=핵심 가치 도달) | `src/app.js` › `processAudio()` — `state.pendingAnalysis = true` 직전 (L~532) |
| `export_doc` | 내보내기·인쇄·복사 실행 | `kind`(pdf/doc/md/txt/print/copy), `fmt`(soap/dap/birp), `lang` | **결과물을 실제로 썼는가**(WEC) | `src/app.js` › `exportAs(kind)` (L738), `doPrint()` (L766) |
| `waitlist_submit` | 대기명단 폼 제출 | `source`(plan_modal/landing) | 돈 낼 의향이 있는가 | Tally 폼 + 요금제 모달 버튼 |

**세션 중복 제거**: `sample_run`과 `export_doc`은 `sessionStorage`에 한 번 찍은 조합을 기억해 중복을 막습니다(같은 샘플 4번 열어도 1건).

### 2.2 붙여 넣을 코드 — `src/lib/counts.js` (새 파일)

```js
/**
 * 소곤 카운트 — 기본은 '꺼짐'.
 * endpoint를 넣기 전까지 아무것도 전송하지 않습니다(no-op).
 * 의료·상담 데이터는 절대 담지 않습니다. 이벤트 이름과 숫자만.
 */
const TALLY_URL = 'https://tally.so/r/XXXXXXXX';      // 대기명단 폼 (4절에서 생성)
const ENDPOINT  = '';                                  // 예: '/api/ev' — 비우면 로컬 로그만

const seen = new Set();

function once(key) {
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
}

export function count(event, props = {}, { unique } = {}) {
  try {
    if (unique && !once(unique)) return;
    const payload = { e: event, p: props, ts: Date.now() };

    // 1) 로컬 확인용 (개발·검증)
    if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
      console.info('[count]', payload);
    }

    // 2) 자체 수집 엔드포인트 (설정했을 때만)
    if (ENDPOINT) {
      const body = JSON.stringify(payload);
      if (navigator.sendBeacon) navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      else fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
    }

    // 3) GA4 (로드되어 있을 때만 — 랜딩에서만 로드되도록 4절 참고)
    if (typeof window.gtag === 'function') window.gtag('event', event, props);
  } catch { /* 계측 실패가 제품을 멈추면 안 됩니다 */ }
}

export const waitlistUrl = () => TALLY_URL;

/** 어떤 요소든 data-count="이벤트명" 만 붙이면 클릭을 세어 줍니다. */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-count]');
  if (!el) return;
  count(el.dataset.count, { source: el.dataset.countSource || '' });
});
```

**호출 지점 (4군데만 고치면 됩니다)**

```js
// src/app.js 상단
import { count } from './lib/counts.js';

// ① openSample(id) 마지막 줄
count('sample_run', { sample: id, src: state.start === 'session' ? 'sample' : 'start', lang: state.lang },
      { unique: `sample:${id}` });

// ② processAudio() — `state.pendingAnalysis = true;` 바로 위 (전사 성공이 확정된 지점)
count('live_transcribe', {
  lang: state.lang,
  transport: state.settings.transport || 'sample',
  turns: res.segments.length,
  audio_min: Math.round((res.durationSec || 0) / 60),
  ok: true,
});

// ③ exportAs(kind) 첫 줄 (성공 콜백 안쪽이 더 정확합니다)
count('export_doc', { kind, fmt: state.noteFormat?.[state.lang] || 'soap', lang: state.lang });

// ④ doPrint() — 인쇄 창을 연 직후
count('export_doc', { kind: 'print', fmt: state.noteFormat?.[state.lang] || 'soap', lang: state.lang });
```

**대기명단 버튼** — `src/views/modals.js` 요금제 모달(L315~) 아래에 한 줄:

```html
<a class="btn ghost" href="${waitlistUrl()}" target="_blank" rel="noopener"
   data-count="waitlist_submit" data-count-source="plan_modal">정식 출시 알림 받기 (이메일만)</a>
```

> `data-action`을 쓰지 않은 이유: 앱의 클릭 위임(`app.js` L879)이 `data-action`을 처리하므로, 링크 이동과 충돌하지 않게 계측은 `data-count` 속성과 counts.js의 청취자 하나로 끝냅니다. `waitlistUrl` 을 쓰려면 `modals.js` 상단에 `import { waitlistUrl } from '../lib/counts.js';` 한 줄을 추가하세요.

### 2.3 검증 (배포 전 5분)

1. `python3 build.py` → 로컬에서 열기
2. 콘솔에 `[count]` 로그가 4종 찍히는지: 샘플 열기 / 실제 전사(목 서버) / MD 내보내기 / 인쇄
3. 같은 샘플을 2번 열어 `sample_run`이 **1번만** 찍히는지
4. 콘솔에 **내담자 이름·파일명이 찍히지 않는지** 눈으로 확인
5. Vercel 배포 후 Cloudflare Web Analytics에 `page_view`가 뜨는지(보통 5~10분 지연)

---

## 3. 어디에 쓰고, 어떤 수치면 다음 단계로 가는가

### 3.1 도구 배치 (역할이 겹치지 않게)

| 도구 | 무엇을 맡는가 | 비용 | 한계 |
|---|---|---|---|
| **Cloudflare Web Analytics** | `page_view`만. 방문·유입 경로·국가·페이지·체류 | 0원(페이지뷰 상한 없음, 쿠키·로컬스토리지 미사용, 6개월 보관) | **목표·퍼널·커스텀 이벤트 없음** |
| **GA4** | 샘플→실회기→내보내기 **퍼널**과 대기명단 전환 | 0원(표준 무료 한도 내) | 쿠키 사용 → **동의·정책 문구 필요** |
| **Tally** | `waitlist_submit`. 폼 자체 집계 + Google Sheet 1줄 적재 | 0원(폼·응답 무제한) | 앱 안 이벤트와 자동 조인은 안 됨(이메일 기준 수동) |

**배치 원칙(권장안)**
- **랜딩(첫 화면·소개 페이지)**: Cloudflare WA + GA4. 여기엔 상담 데이터가 없습니다.
- **앱(회기 작업 화면)**: GA4 **넣지 않습니다.** 대신 `src/lib/counts.js`의 자체 엔드포인트(`/api/ev`)로 이벤트 이름만 셉니다. 이유는 3.2.
- **대기명단**: Tally. 폼에는 이메일과 "상담사/수련생/기관" 선택만. **내담자 정보·기관명은 받지 않습니다.**

> 대안(간단하지만 손해): GA4를 앱 전체에 넣으면 코드는 3줄이면 끝나지만, "쿠키·제3자 분석 없음"이라는 제품의 핵심 세일즈 포인트와 정면으로 충돌합니다. 상담사가 개발자 도구를 열어 보는 순간 신뢰가 깨집니다.

### 3.2 먼저 고쳐야 할 것 — 개인정보 처리방침 문구

현재 `legal/privacy.ko.md`·`legal/privacy.en.md` 에 이렇게 적혀 있습니다(2.4절).

> "광고 식별자, **제3자 분석 스크립트**, 소셜 로그인 추적 없음"

계측을 넣으면 **문서와 제품이 어긋납니다.** 배포 전에 반드시 아래로 바꾸고 `python3 scripts/build-legal.py`를 다시 돌리세요.

- 권장 문구(국문): "방문 통계는 쿠키를 쓰지 않는 집계 도구로 **페이지 방문 수**만 셉니다. 상담 회기·내담자 정보는 통계에 포함되지 않으며, 집계 값은 이벤트 이름과 횟수뿐입니다. 서비스 개선을 위한 **동의 기반** 분석(랜딩 페이지 한정)을 쓰는 경우 첫 방문에 알리고 거부할 수 있게 합니다."
- 영문: "We count page views with a cookieless analytics tool. Session audio, transcripts and client information are never part of these counts; only event names and totals are. Where consent-based analytics is used (landing page only), we ask first."
- **넣지 말 것**: "GA4", "Google Analytics" 같은 사업자명을 약속 문구에 쓰지 마세요. 도구를 바꿀 때마다 문서를 고쳐야 합니다.

### 3.3 기준표 — 8주 차에 이 표로 판단합니다

| 지표 | 계산식 | 4주 목표 | 8주 목표 | 이 선을 넘으면 | 못 넘으면 |
|---|---|---|---|---|---|
| 방문/주 | `page_view` 주간 | 100 | 250 | 채널 하나 추가 | 채널을 바꿈(콘텐츠가 아니라 유입 문제) |
| 샘플 실행률 | `sample_run` ÷ 방문 | 30% | 40% | 첫 화면 카피 유지 | 첫 화면 문구·샘플 4종 교체 |
| **실회기 전환율** | `live_transcribe` ÷ `sample_run` | 10% | 15% | 온보딩 유지 | 동의·키 설정의 마찰 제거(가장 큰 구멍) |
| **내보내기율** | `export_doc` ÷ `live_transcribe` | 60% | 70% | 문서 품질 OK | 문서 품질·양식이 문제 → 여기 집중 |
| 대기명단률 | `waitlist_submit` ÷ 방문 | 3% | 5% | 가격 실험 가능 | 오퍼(무료 기간·기관가) 재설계 |
| 재사용률 | 14일 내 2회 이상 `live_transcribe` 상담사 비율 | 20% | 25% | 유료화 근거 확보 | 습관 형성 실패 → 알림·재방문 훅 필요 |
| **WEC(북극성)** | 주간 `export_doc` 고유 상담사 수 | 15 | 40 | 다음 단계 | — |

### 3.4 유료 전환 3조건 (AND — 셋 다 충족해야 시작)

1. **가치 도달**: 누적 `live_transcribe` **100건** 이상, 그중 **2개월 내 재사용 상담사 25명** 이상
2. **결과물 사용**: `export_doc ÷ live_transcribe` **60% 이상** (초안만 만들고 안 쓰면 도구가 아님)
3. **지불 의향**: 대기명단 **100명** 중 "월 2만원이면 쓰겠다" **10명 이상** (인터뷰·폼 문항으로 확인)

→ 충족 시 **가격 A/B**: ① 19,900원 10회권 ② 24,900원 월 15회기. 먼저 결제를 붙이는 쪽은 **10회권**(일회성 결제가 전환·환불 부담이 낮음). 정기결제는 그다음.

---

## 4. 지금 바로 만들 4개 (W1, 1~2일)

| # | 만들 것 | 도구 | 완료 기준 |
|---|---|---|---|
| 1 | Cloudflare Web Analytics | Cloudflare 무료 → Web Analytics → JS 비콘 1줄을 `index.html` `<head>`에 | 대시보드에 방문 1건 |
| 2 | `src/lib/counts.js` + 4군데 호출 | 위 2.2 코드 | 콘솔 `[count]` 4종 |
| 3 | Tally 대기명단 폼 | tally.so 무료. 문항: 이메일 / 상담사·수련생·기관 / "지금 쓰는 기록 방식" / "월 2만원이면 쓰겠습니까"(예/아니오/모르겠다) | 제출 시 Google Sheet 1줄 |
| 4 | 정책 문구 + 요금제 모달 링크 | 3.2 문구, `modals.js` 버튼 | `build-legal.py` 재실행, 모달에서 Tally 열림 |

**UTM 규칙**(채널별 유입을 구분하는 유일한 방법):

```
?utm_source=naver_cafe&utm_medium=post&utm_campaign=beta_w3
?utm_source=daangn&utm_medium=post&utm_campaign=beta_w3
?utm_source=disquiet&utm_medium=post&utm_campaign=beta_w3
?utm_source=reddit&utm_medium=comment&utm_campaign=beta_w5
?utm_source=producthunt&utm_medium=launch&utm_campaign=beta_w7
```

---

## 5. 8주 진도표 (2026-12-08 ~ 2027-02-01)

| 주 | 날짜 | 이 주의 한 가지 | 세부 | 통과 기준 |
|---|---|---|---|---|
| **W1** | 12/08~12/14 | **계측을 심는다** | 4절의 4개 + Vercel 배포 + `robots.txt` 정책 결정(검색 노출할지) | 5개 이벤트 중 4개가 실제로 찍힘 |
| **W2** | 12/15~12/21 | **동기 5명 + 공모전 1건** | ① 대학원 동기·선배 5명 30분 인터뷰(아래 스크립트) ② **매경 AladdinX AI 창업경진대회 제출(12/20 23:59 마감)** ③ 기업마당·K-Startup에 '모두의 창업' 키워드 알림 | 인터뷰 5건 요약 + 공모전 접수 완료 |
| **W3** | 12/22~12/28 | **국내 1차 배포** | ① 상담 수련·자격 카페 2곳(규정 확인 후) ② 당근 동네생활(서초·하남) ③ 디스콰이엇 ④ **'AI 불씨' 공모전 영상(12/23 마감)** | 방문 100 · `sample_run` 30 |
| **W4** | 12/29~01/04 | **기관 파일럿 3곳 타진** | ① 한국상담대학원대학교 부설 **마음지음상담센터** ② 하남시 청소년상담복지센터 ③ 지인 사설센터 1곳. `B2B_PROPOSAL.md` + 메일 템플릿(9절) | 회신 1건 이상, 미팅 1건 |
| **W5** | 01/05~01/11 | **글로벌 1차** | ① 영문 랜딩(README 영문 요약 재사용) ② **r/therapists 월간 자기홍보 스레드(1월 1일)** ③ r/HealthIT·r/HealthInformatics에 *도구 소개가 아닌 실질 답변* | 영문 방문 50, Reddit 댓글 반응 3건 |
| **W6** | 01/12~01/18 | **Product Hunt 준비** | 태그라인·설명·이미지 3장·첫 댓글·런칭일 확정(화~목) | PH 초안 완성(제출 대기) |
| **W7** | 01/19~01/25 | **런칭** | PH 런칭 + 결과 기록 + Reddit 2차(월간 스레드 아님, 답변형) | 방문 250, 대기명단 5명 |
| **W8** | 01/26~02/01 | **판단 주간** | 3.3 표 대조 → 유료화 시점·가격 확정. 2027 통합공고가 나왔으면 후보 3개 추리기 | 1쪽짜리 '8주 결산' + 다음 8주 1개 문장 |

### W2 인터뷰 스크립트 (30분, 5명)

1. "지난 회기 축어록, 지금 어떻게 만드세요?" (도구·시간·비용)
2. "마지막으로 만든 축어록, 몇 시간 걸렸어요? 언제 하셨어요?" (주로 밤·주말인지)
3. "수퍼비전에 낼 때 형식 때문에 다시 손보는 부분이 있나요?"
4. "녹음을 AI에 넣는 것, 내담자에게 어떻게 설명하세요?" (여기서 막히면 제품이 아니라 **문구**를 고쳐야 함)
5. "이걸 안 쓰는 이유가 있다면 뭘까요?" (가장 중요한 질문)
6. 마지막: "지금 바로 5분만 써 보시겠어요?" → 화면 공유로 `sample_run`→`export_doc`까지

**듣지 말 것**: "이거 좋아 보이는데요?" / "얼마면 사세요?" (선의의 거짓말이 나옵니다)

---

## 6. 홍보 글 4종 (복붙용)

> 공통 규칙: ① 실제로 써 본 회기 수를 숫자로 말한다 ② **내담자 사례는 한 줄도 쓰지 않는다** ③ 가격은 "베타 기간 0원"만 말한다 ④ 링크는 UTM 붙인 것 하나만 ⑤ 댓글에 "광고"임을 밝힌다.

---

### ① 상담 대학원·수련생 카페 (네이버 카페 / 당근 동네생활)

**제목**: 축어록 3시간 → 10분, 수퍼비전 형식까지 (상담 수련생용 무료 베타)

```
안녕하세요. 상담 대학원에서 수련 중인 개발자입니다.
수퍼비전 준비할 때마다 축어록 붙이느라 밤 새는 게 너무 싫어서 직접 만들었습니다.

[소곤] 이라고 부릅니다.

■ 하는 일
녹음 파일(또는 브라우저 녹음)을 넣으면
1) 전화·이메일·주민번호·이름·직장·지역을 먼저 가리고 (가린 항목 수를 보여줍니다)
2) 축어록을 만듭니다 — 타임스탬프, 화자, 개입기법 태그, 상1/내1 수련 순번 포함
3) 같은 내용으로 SOAP / DAP / BIRP 일지와 사례개념화 초안을 만들어 줍니다
4) 인쇄(A4) · PDF · 워드 · 마크다운으로 내보냅니다

■ 안전하게 만든 부분
- 회기 음성·축어록을 서버에 저장하지 않습니다. 제가 운영하는 서버에 DB가 없습니다
- 초안은 제 브라우저 안에 암호화(AES-GCM 256)해서만 둡니다. 탭 닫으면 사라집니다
- 전송 전에 '노출 0건' 확인 화면을 통과해야 분석이 나갑니다
- 파일 이름에 이름이 들어 있으면 자동으로 바꿉니다 (원래 이름은 저장 안 함)
- 음성 자체는 전사 단계에서 그대로 전송됩니다. 이건 앱에 그대로 적어 뒀습니다

■ 지금 상태
무료 오픈 베타입니다. 결제 기능이 아예 없습니다. 베타 기간에는 회기 수 제한 없이 0원입니다.
키를 넣지 않아도 무료 AI로 샘플 회기(한국어 2종·영어 2종)가 돌아갑니다. 먼저 샘플로 보셔도 됩니다.

■ 부탁
솔직하게 아쉬운 점 알려주시면 바로 고칩니다. 특히
- 학회 제출 양식과 다른 부분
- 화자 구분이 틀리는 경우
- 가려야 하는데 안 가려지는 단어
이 세 가지가 제일 궁금합니다.

[링크] https://... (utm_source=naver_cafe&utm_medium=post&utm_campaign=beta_w3)

※ 상담 내용·내담자 정보는 댓글이나 메시지로도 보내지 마세요. 확인은 샘플로만 부탁드립니다.
```

**게시 전 확인**: 카페 홍보 게시판이 따로 있는지, 외부 링크가 금지인지, 판매·홍보글 신고 규정. 당근은 '동네생활'에 올리고 상업 홍보로 보이지 않게 **개발 후기** 톤 유지.

---

### ② 개발자 커뮤니티 (디스콰이엇 / 긱뉴스, 빌드 인 퍼블릭)

**제목**: 상담 축어록 앱 만들면서 '서버에 저장 안 하기'를 제품 요구사항으로 넣은 이유

```
프론트 8년차, 상담 대학원에 다니면서 상담 기록 도구를 만들고 있습니다. 이름은 소곤.

처음엔 그냥 '녹음 → 축어록' 자동화였습니다. 만들다 보니 진짜 어려운 건 기능이 아니라
"이 데이터를 어디에 둘 것인가" 였습니다. 상담 기록은 민감정보라, 클라우드에 모으는 순간
기관 도입이 막히고 상담사가 못 씁니다. 그래서 이렇게 했습니다.

1) 서버 DB를 아예 만들지 않음 — 전사는 요청·응답 후 파기, 전사문 미저장
2) 초안은 브라우저에 AES-GCM 256 암호문으로만. PIN은 PBKDF2 15만 회로 키 파생
3) 전송 전 마스킹 + '노출 0건' 감사 화면 통과해야 분석 호출
4) 업로드 파일명 즉시 비식별화
5) BYOK — 이용자 키로 직접 호출, 운영자는 키를 갖지 않음

기술적으로 어려웠던 것 두 개 공유합니다.

① 인라인 편집 + 마스킹의 충돌
마스킹된 상태에서 문장을 클릭하면 그 문단만 원문이 보이고, 벗어나면 다시 가려져야 합니다.
contenteditable이랑 싸우다가 data-action 위임 + 문단 단위 재렌더로 정리했습니다.

② '가짜 로딩'을 걷어낸 일
v1엔 4단계 로딩 연출이 있었는데, 실제 호출은 전사 1회·분석 1회뿐이었습니다.
없는 단계를 4초 보여주는 순간 신뢰를 잃는다는 걸 상담사분들 피드백으로 배웠습니다. 지금은 실제 호출 상태만 표시합니다.

아직 결제도 계정도 없습니다. 무료 베타고, 지금 필요한 건 기능이 아니라
"상담사가 첫 회기를 넣고 끝까지 내보내는가" 입니다.

써 보시고 어디서 멈추는지 알려주시면 큰 도움이 됩니다.
[링크]
```

**게시 전 확인**: 긱뉴스는 자기 제품 홍보에 민감합니다. **'새 글'보다 '정보' 성격**으로, 첫 문단에 링크를 두지 말고 마지막에. 디스콰이엇은 빌드 인 퍼블릭 태그를 붙이면 자연스럽습니다.

---

### ③ X / 스레드 훅 3개 (각 1~3줄, 링크는 댓글)

**훅 A — 문제 제기형**
```
상담사가 축어록 하나 붙이는 데 3시간.
그 3시간이 내담자에게 돌아가지 않는다는 게 계속 걸렸습니다.
녹음 넣으면 마스킹 → 축어록 → SOAP/DAP/BIRP까지 10분. 서버엔 아무것도 저장 안 합니다.
```

**훅 B — 보안 증명형**
```
"AI에 내담자 녹음을 넣어도 되나" 이 질문에 답하려고 만든 구조.
· 서버 DB 없음 (전사 후 파기)
· 브라우저에 AES-GCM 256 암호문으로만
· 전송 전 노출 0건 감사 통과
· 키는 이용자 것(BYOK)
인증이 아니라 설계로 답합니다.
```

**훅 C — 수련생 타겟형**
```
수퍼비전 제출용 축어록, 상1/내1 순번이랑 개입기법 태그까지 자동으로.
학회 양식에 안 맞으면 그 자리에서 클릭해서 고치면 됩니다.
상담 대학원 수련생용 무료 베타 열었습니다.
```

**운영**: 3개를 같은 날 올리지 말고 **3일에 하나씩**. 각 글에 실제 스크린샷 1장(샘플 회기 기준, 내담자 정보 없음). 답글에 링크.

---

### ④ 글로벌 — r/therapists 월간 스레드 + Product Hunt

**Reddit 주의(확인됨)**: r/therapists(약 22.9만 명)는 **광고·투자 요청·시장조사 금지**. 자기홍보와 설문은 **매월 1일 'Monthly Promo Thread'** 안에서만 허용됩니다. 그 밖에 올리면 삭제·차단됩니다. r/HealthIT·r/HealthInformatics·r/HealthTech는 **실질적 기여를 동반한 언급**은 가능합니다.

**r/therapists 월간 스레드용 (영문)**

```
[Tool] Sogon — session recording → redacted verbatim + SOAP/DAP/BIRP draft, nothing stored server-side

I'm a frontend dev (8 yrs) who went back to grad school for counseling. I built this because I was
losing weekends to verbatims for supervision.

What it does:
- Upload or record a session → transcript with timestamps, speaker labels, intervention tags,
  and trainee numbering (C1/Cl1)
- Same session data derives SOAP / DAP / BIRP notes and a case conceptualization draft
- Client identifiers are redacted first (names, employers, places, phones, emails, IDs)
- Pre-flight audit shows "0 exposures remaining" before any analysis call
- Export: print/PDF, Word, Markdown

What I deliberately did NOT build:
- No server database. Audio is passed to transcription and discarded; transcripts aren't stored.
- Drafts live only in the browser, AES-GCM 256 encrypted. Close the tab and they're gone.
- BYOK: you bring your own API key; the operator never holds it.

Honest limits: the audio itself is not redacted at the transcription step (the app says so on the
audit screen). AI output is a draft — every document is stamped "AI draft, review required".
HIPAA: I don't claim certification. It's a local-first, zero-retention design, and whether it fits
your practice depends on your own BAA/covered-entity situation.

Free open beta, no payment, Korean and English UI. Sample sessions work with no key at all.
Happy to answer anything here — and I'd rather hear what's wrong with it than what's right.

[link]
```

**Product Hunt**

- **Name**: Sogon
- **Tagline (60자 이내)**: `Session recordings → redacted verbatims and notes. Nothing stored.`
- **Description (첫 문단)**:
```
Sogon turns a 50-minute session recording into a redacted verbatim, a SOAP/DAP/BIRP note, and a
case-conceptualization draft — then stores none of it. Identifiers are masked before any analysis
call, the pre-flight audit proves zero remaining exposures, and drafts stay in your browser under
AES-GCM 256. Built by a developer who went back to grad school for counseling and got tired of
losing weekends to verbatims.
```
- **첫 댓글(필수)**: 만든 이유 3줄 + "무엇이든 물어봐 주세요. 특히 음성은 마스킹되지 않는다는 점, HIPAA 인증이 아니라는 점은 먼저 말씀드립니다." (투명성이 PH에서 가장 강한 카드입니다)
- **이미지 3장**: ① 감사 화면(노출 0건) ② 축어록+태그 ③ SOAP↔BIRP 전환. **영문 UI로 캡처**

---

## 7. B2B 루트 — 어디에 무엇을 보내는가

| 루트 | 대상 | 접근 방법 | 지금 되는가 | 첫 통화에서 물을 것 |
|---|---|---|---|---|
| **모교 부설센터** | 한국상담대학원대학교 **마음지음상담센터**(서울 서초구 효령로 366) | 지도교수·수퍼바이저 통해 소개 → 원장 면담 | ✅ 지금(무료 파일럿) | 수퍼비전 제출 형식, 수련생 인원, 동의서 양식 |
| **지역 센터** | 하남시 청소년상담복지센터(전국 240곳 중 1곳) | 기관 대표메일로 제안서 + 30분 교육 제안 | ✅ 지금 | 개인정보 검토 절차, 내부망 여부 |
| **정신건강복지센터** | 하남시 기초센터(전국 263곳) | 시청 담당 부서 경유가 빠름 | ⚠️ 조달 요건 확인 필요 | 클라우드 보안인증 요구 여부 |
| **대학 학생상담센터** | 서울·경기 4년제(상담원 1명 기관 33.1%) | 상담센터장 앞 공문/메일 | ⚠️ 국·공립은 입찰 필요 | 연간 예산 규모, 기존 도구 |
| **사설 센터** | 서초·강남·하남 반경 3km | 원장 직접 메일·방문 | ✅ 지금 | 상담사 수, 주 회기 수, 축어록 외주 비용 |
| **외주 플랫폼** | 크몽·숨고 '축어록' 카테고리 | 판매자/고수 등록 (숨고는 만 19세 이상·사업자 필수 아님, 크몽은 판매자 등록 후 정산) | ⚠️ 등록 자체는 가능하나 **수입이 생기면 사업소득** → 실업급여 문제(8절) | 시세 1분당 1,000~1,100원 확인됨(크몽) |

**기관 메일 템플릿 (제목 + 본문 5줄)**

```
제목: [제안] 상담 축어록·일지 작성 시간을 회기당 10분으로 — 1개월 무료 파일럿

안녕하세요, 상담 기록 도구 '소곤'을 만든 정현석입니다.
상담 대학원에 다니며 축어록 준비에 쓰는 시간이 아까워 직접 만들었습니다.

회기 녹음을 넣으면 개인정보를 먼저 가린 뒤 축어록(수퍼비전 순번 포함)·SOAP/DAP/BIRP·
사례개념화 초안까지 만들어지고, 서버에는 아무것도 저장하지 않습니다.

상담사 3명·회기 30건으로 1개월 무료 파일럿을 제안드립니다. 비용·계약·자동결제는 없습니다.
30분 교육과 함께, 기관 양식(HWPX) 1종은 파일럿 중 무료로 맞춰 드립니다.

붙임: 제안서 1부. 회신은 이 메일로 4줄(인원/시작일/일지 형식/연락처)만 주셔도 됩니다.
```

**금지**: 원장님께 "논문·연구 참여"를 요청하지 마세요(시장조사로 읽힙니다). **환자·내담자 사례**를 어떤 형태로도 요청하지 마세요.

---

## 8. 돈과 자격 — 순서를 틀리면 손해가 큽니다

### 8.1 실업급여 (가장 중요)

| 행동 | 결과 (확인된 내용) |
|---|---|
| **사업자등록** | 세법상 사업자등록을 하면 **취업으로 간주 → 구직급여 지급 중단**. 매출이 없어도 중단됩니다(휴업 신고 등 실제 사업 미영위 입증 시 예외) — 고용노동부 1350 FAQ |
| **조기재취업수당** | 잔여 소정급여일수 **1/2 이상** 남은 상태에서 사업 개시 + **12개월 이상** 계속 영위 시, 남은 급여의 **1/2**을 일시금으로 지급 |
| 즉시 판단 | 조기재취업수당은 '남은 절반을 포기하고 절반만 받는' 구조입니다. **지금 당장 창업할 이유가 없다면 수급을 끝까지 받는 쪽이 현금상 유리**합니다(예: 잔여 90일 × 1일 66,000원 = 594만원 → 조기수당 297만원). 본인 급여일수·일액으로 계산 필요 |
| 공모전 상금 | 기타소득으로 원천징수되며 사업자등록 대상이 아닙니다. **다만 실업인정 시 소득 발생 신고가 필요할 수 있어 관할 고용센터 확인 필수** |

**결론(2026-12-06 기준 권고)**
- **2027년 상반기까지: 0원 베타 + 공모전 + 무료 기관 파일럿.** 사업자등록 없이 가능한 것만 합니다.
- **유료화·외주 수입·강의료는 실업급여 종료 후**(또는 조기재취업수당 선택 시점)로 미룹니다.
- 지원사업(모두의 창업 등)은 **사업자등록 전 예비창업자**를 대상으로 하므로, 오히려 **지금이 적기**입니다. 등록 시점이 기준일이 되므로 공고문의 '공고 기준일'을 먼저 확인하세요(2026년 예창패는 1/22 기준일이 공고일 2/27보다 앞섰습니다).

### 8.2 지금 열려 있는 돈의 창구 (실제 조사 결과)

| 사업 | 상태(2026-12-06 확인) | 규모 | 소곤 적합도 | 할 일 |
|---|---|---|---|---|
| **매경 AladdinX AI 창업경진대회** | 접수 2026-11-23~**12-20 23:59**, 1차 앱 게시 2027-01-08, 무료, 1인 1계정 | 총 1,700만원(1위 1,000만원) | ★★★ **최우선**. "AI로 만든 앱"이 곧 심사 대상이고 소곤은 이미 완성 | 12/20 전 신청, 1차 앱 주소 제출 |
| **2026 전 국민 AI 공모전 'AI 불씨'** (세종사이버대) | 접수 10-01~**12-23 23:59** | 총 1,500만원(트랙별 대상 200만원) | ★★ 3분 Before→After 영상이 필요. 소곤 시연 영상으로 가능 | 12/23 전 영상 1편(녹화+편집 반나절) |
| **2026 국가시범도시 AI 아이디어·기술 공모전** (국토부) | 공식 요강 **12-14 18:00** 마감(일부 집계 사이트는 12-20 표기 → **공식 사이트 재확인**) | 총 1,000만원(아이디어 대상 100만원·기술 대상 300만원) | ★★ 6개 분야에 **헬스케어·돌봄** 포함. Track 01은 개인 누구나 | 12/14 전 제안서(온라인 입력) |
| **2027 모두의 창업** (예비창업패키지 통합) | 2026-12-02 국회 예산 의결(4,411억·2만명). **모집공고 미게시**. 1분기 3차(1만명·1라운드 500만원) 계획 | 단계별 최대 3,000만원 | ★★★ **사업자등록 전이어야 지원 가능** | 기업마당·K-Startup '모두의 창업' 키워드 알림 + 사업계획 1장 미리 작성 |
| **2027 창업지원사업 통합공고** | 미게시. 2026년분은 **2025-12-19** 발표(508개 사업·3조 4,645억) → **12월 하순~1월 초** 예상 | — | ★★★ 목록이 나오면 후보 3개 추리기 | 중기부 사업공고 게시판 주 1회 확인 |
| **지역창업패키지** | 2027 예산 1,700억(국회 확정) | — | ★★ 지역(수도권 포함 여부) 요건 확인 필요 | 통합공고 후 공고 확인 |
| **PNU AI Agent Challenge** | 2027-01-08 마감, 총 1,000만원 | — | ✗ 부산 소재 대학(원)생 한정 | 제외 |
| **NIPA 'AI 심리케어·돌봄지원'** | 2024~2027 계속과제(총 112.6억) | — | ✗ 초거대 AI 기반모델 기업 중심 컨소시엄 | 단독 신청 불가. **참여기업으로 접근**할 여지만 검토 |
| **KHIDI AI 응용제품 신속상용화** | 2026-04 마감(연 1회) | 과제당 연 9.5억 | ✗ **디지털 의료기기** 대상. 소곤은 의료기기가 아님 | 제외(오인 방지) |
| **디지털 의료기기 실증지원** | 지자체·공공기관 컨소시엄 대상 | 연 15억 | ✗ 컨소시엄 참여자 모집 시 검토 | 제외 |

> **소곤의 정체성 주의**: 소곤은 **의료기기가 아니라 상담사 업무 보조 도구**입니다. 진단·치료를 하지 않고 "가설·진단 아님" 태그를 답니다. 이 선을 넘는 순간 의료기기 규제(디지털의료제품법) 대상이 되어 길이 완전히 달라집니다. **지원사업 신청서에도 '의료기기 아님'을 명시**하세요.

### 8.3 하지 말 것 (이번 8주)

- 유료 결제 붙이기 (실업급여·사업자등록 문제 + 전환율 데이터 없음)
- 기관에 견적서·계약서 보내기 (무료 파일럿만)
- 크몽·숨고에서 축어록 대행 **판매를 시작**하는 것 (등록은 사업자 없이도 되지만, 수입이 생기는 순간 사업소득·실업급여 문제)
- 상담사 대상 유료 광고 (측정 불가 상태에서 돈을 태움)
- 내담자 사례·상담 내용을 홍보물에 쓰기 (동의와 무관하게 금지)

---

## 9. 이번 주 액션 (7개, 체크해서 지우기)

- [ ] Vercel 배포 → 공개 URL 확보 (`BETA-GUIDE.md` B절, 30분)
- [ ] Cloudflare Web Analytics 비콘 1줄 (`index.html`)
- [ ] `src/lib/counts.js` 추가 + `app.js` 4군데 호출 → 콘솔 `[count]` 확인
- [ ] Tally 대기명단 폼 생성 → 요금제 모달에 링크
- [ ] `legal/privacy.ko.md`·`.en.md` 문구 수정 → `build-legal.py` 재실행
- [ ] 매경 AladdinX 공모전 요강 읽고 신청서 초안 (12/20 마감)
- [ ] 기업마당·K-Startup 알림 등록 + 중기부 사업공고 게시판 북마크

---

## 10. 숫자가 안 움직일 때 보는 순서

1. **방문이 0에 가까움** → 채널 문제. 글을 고치지 말고 채널을 늘리세요(카페 1곳 → 3곳).
2. **방문은 있는데 `sample_run`이 낮음** → 첫 화면 문제. "바로 녹음/파일/샘플" 3장 카드의 문구를 샘플 중심으로 바꾸고, 샘플 버튼을 첫 자리로.
3. **`sample_run`은 되는데 `live_transcribe`가 낮음** → **가장 흔한 구멍**. 원인은 대개 3개: ① 동의 체크에서 멈춤 ② 무료 AI 로그인 창에서 이탈 ③ 4.5MB·60초 한도(Vercel 프록시). 대응: 동의 문구를 1줄로, BYOK 안내를 첫 화면에, 파일 큰 경우 "BYOK로 하면 한도 없음" 안내.
4. **전사는 되는데 `export_doc`이 낮음** → 문서 품질 문제. 수퍼비전 양식 대조 1건을 받아 수정.
5. **다 되는데 재사용이 없음** → 도구가 '한 번 써 보는 것'에서 끝남. 다음 회기 알림·기록 보관(암호화 로컬) 기능이 필요하다는 신호.

---

*이 문서의 모든 외부 수치는 2026-12-06에 확인한 공개 자료 기준이며, 확인한 날짜를 함께 적었습니다. 마감일·금액은 접수 전 원문 공고에서 다시 확인하세요.*
