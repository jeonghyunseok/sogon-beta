/**
 * 플랜 · 유료 전환 스위치 — 수급 종료 후 여기만 켜면 됩니다.
 * ------------------------------------------------------------------
 * 무료 베타(BILLING_ENABLED = false)에서는 모든 기능이 그대로 열립니다.
 * 첫 화면에는 결제·요금제 문구를 넣지 않습니다(요금제는 더보기 → 요금제,
 * 그리고 내보내기의 유료 항목에서만 만납니다).
 *
 * 수급이 끝난 다음 날 할 일 — 이 파일 위쪽 세 줄만 고친다.
 *   1) BILLING_ENABLED = true
 *   2) CHECKOUT_URL 에 실제 결제 링크(크몽·토스페이먼츠·포트원 등)를 넣는다
 *   3) LICENSE_REQUIRED 를 true 로 두면 유료 기능이 잠기고, 라이선스 코드를
 *      가진 사람에게만 열린다. 코드 발급·검증 서버는 뒤에 붙이면 된다.
 *
 * 지금은 결제도, 계정도, 서버도 없다. 그래서 라이선스 확인도 "형식 확인"까지만
 * 한다 — 이 파일의 주석은 그 한계를 숨기지 않는다. 실제 판매를 시작할 때는
 * 결제 사업자의 구매 확인(웹훅)으로 코드를 발급하고, 필요하면 서버 검증으로
 * 바꾼다. 자세한 순서는 같은 저장소의 BILLING.md 참고.
 */

/** ① 유료화 스위치 — 수급 종료 전에는 반드시 false */
export const BILLING_ENABLED = false;

/** ② 결제 링크 — 지금은 비어 있음. 비어 있으면 '사전신청' 문의로 연결됩니다. */
export const CHECKOUT_URL = {
  personal: '',
  monthly: '',
  center: '',
};

/** ③ 유료 기능 잠금 여부 (BILLING_ENABLED 가 true 일 때만 의미 있음) */
export const LICENSE_REQUIRED = true;

/** 라이선스 코드 앞자리 — SOGON-PRO-XXXX-XXXX-XXXX-XXXX */
export const LICENSE_PREFIX = 'SOGON-PRO';

const LICENSE_KEY = 'sg.license.code';

/**
 * 플랜 정의 — 화면(요금제 모달)과 안내 문구의 유일한 출처.
 * 가격은 VAT 별도, 부가세 포함가로 보여 줄 때는 화면에서 +10% 를 계산한다.
 */
export const PLANS = [
  {
    id: 'free',
    price: { ko: 0, en: 0 },
    nameKey: 'plan.free',
    unitKey: 'plan.freeUnit',
    feats: ['plan.f1', 'plan.f2', 'plan.f3'],
  },
  {
    id: 'personal',
    price: { ko: 19900, en: 19 },
    nameKey: 'plan.pack',
    unitKey: 'plan.packUnit',
    feats: ['plan.f1', 'plan.f2', 'plan.f3', 'plan.f6'],
    per: { ko: 1990, en: 1.9 },
  },
  {
    id: 'monthly',
    price: { ko: 24900, en: 29 },
    nameKey: 'plan.month',
    unitKey: 'plan.monthUnit',
    feats: ['plan.f1', 'plan.f2', 'plan.f3', 'plan.f4', 'plan.f6'],
    per: { ko: 1660, en: 1.9 },
    featured: true,
  },
];

/** 유료 기능 목록 — 내보내기·설정에서 이름으로 잠금 여부를 묻는다. */
export const PRO_FEATURES = {
  supForm: { ko: '수퍼비전 제출 양식', en: 'Supervision submission form' },
  supPack: { ko: '수퍼비전 풀패키지 내보내기', en: 'Full supervision package export' },
  continuity: { ko: '회기 누적 맥락 이어보기', en: 'Client continuity across sessions' },
  hwpx: { ko: '기관 HWPX 양식', en: 'Institution HWPX template' },
  batch: { ko: '여러 회기 한 번에 내보내기', en: 'Batch export' },
};

/**
 * 플랜 경계 — 결제를 켰을 때(BILLING_ENABLED=true) 무료와 Pro가 갈리는 지점.
 * 무료: 월 3회기 · 기본 내보내기(축어록·일지·개념화)
 * Pro : 회기 무제한 · 회기 누적 맥락 · 수퍼비전 풀패키지·제출 양식
 * 지금은 BILLING_ENABLED=false 라서 이 표는 화면 잠금에만 쓰이고,
 * proActive() 가 true 를 돌려주므로 기능은 모두 열려 있습니다.
 */
export const PLAN_LIMITS = {
  free: { sessionsPerMonth: 3, continuity: false, supForm: false, supPack: false, hwpx: false, batch: false },
  personal: { sessionsPerMonth: Infinity, continuity: true, supForm: true, supPack: true, hwpx: true, batch: true },
  monthly: { sessionsPerMonth: Infinity, continuity: true, supForm: true, supPack: true, hwpx: true, batch: true },
};

const PLAN_KEY = 'sg.plan.id';

/** 이 브라우저에 저장된 플랜 id — 없으면 free */
export function planId() {
  const id = read(PLAN_KEY, '');
  return PLAN_LIMITS[id] ? id : 'free';
}

/** 결제를 켠 상태에서만 의미 있는 현재 플랜의 경계 */
export function planLimits() {
  if (!BILLING_ENABLED) return PLAN_LIMITS.personal;   // 베타: 전부 열림
  if (!LICENSE_REQUIRED) return PLAN_LIMITS.personal;
  return proActive() ? PLAN_LIMITS.personal : PLAN_LIMITS.free;
}

/** 기능 키가 이 플랜에서 열리는가(결제 전에는 항상 열림) */
export function featureAllowed(key) {
  if (!BILLING_ENABLED) return true;
  const lim = planLimits();
  if (key === 'supForm' || key === 'supPack' || key === 'hwpx' || key === 'batch' || key === 'continuity') return !!lim[key];
  return proActive();
}

/** 이번 달에 쓴 회기 수 — 결제를 켰을 때 무료 3회기 경계에 씁니다. */
export function sessionsThisMonth(sessions, now = new Date()) {
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  return (sessions || []).filter((s) => String(s.date || '').startsWith(ym)).length;
}

/** 무료 회기 한도 상태 — 결제 전에는 always open */
export function sessionQuota(sessions) {
  const lim = planLimits().sessionsPerMonth;
  const used = sessionsThisMonth(sessions);
  if (!Number.isFinite(lim)) return { used, limit: null, left: null, blocked: false };
  const left = Math.max(0, lim - used);
  return { used, limit: lim, left, blocked: left === 0 };
}

function read(key, fallback = '') {
  try { return window.localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { window.localStorage.setItem(key, String(value)); } catch { /* 저장이 막힌 화면 */ }
}

/** 형식만 보는 라이선스 코드 확인 (서버 검증은 판매 시작 때 붙인다) */
export function licenseValid(code) {
  const value = String(code || '').trim().toUpperCase();
  if (!value.startsWith(`${LICENSE_PREFIX}-`)) return false;
  const body = value.slice(LICENSE_PREFIX.length + 1);
  return /^[A-Z0-9]{4}(-[A-Z0-9]{4}){2,3}$/.test(body);
}

export function licenseCode() {
  return read(LICENSE_KEY, '');
}

/** 이 브라우저에 코드를 저장한다. 형식이 맞지 않으면 false. */
export function activateLicense(code) {
  if (!licenseValid(code)) return false;
  write(LICENSE_KEY, String(code).trim().toUpperCase());
  return true;
}

export function deactivateLicense() {
  write(LICENSE_KEY, '');
}

/** 유료 플랜이 켜진 상태인가 — 베타에서는 항상 true(전부 무료) */
export function proActive() {
  if (!BILLING_ENABLED) return true;
  if (!LICENSE_REQUIRED) return true;
  return licenseValid(licenseCode());
}

/** 기능 하나가 지금 열려 있는가 */
export function featureOpen() {
  return proActive();
}

/** 플랜의 결제 링크 — 없으면 빈 문자열(화면은 사전신청으로 안내) */
export function checkoutUrl(planId) {
  if (!BILLING_ENABLED) return '';
  return CHECKOUT_URL[planId] || '';
}
