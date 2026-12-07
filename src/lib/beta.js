/**
 * 무료 베타 — 버전 · 무료 횟수 · 설치 안내
 * ------------------------------------------------------------------
 * 베타 기간의 약속은 하나입니다. "이용료는 0원, 결제는 아직 없다."
 *
 * 실행 횟수는 두 가지 모드로 나뉩니다.
 *   byok   : 이용자가 자기 OpenAI 키를 넣은 경우 → 횟수 제한 없음(요금은 이용자와 OpenAI 사이)
 *   proxy  : 운영 서버에 키가 있는 경우 → 무료 3회 (이 브라우저에서 센다)
 *   sample : 키도 서버도 없음 → 샘플 회기로 전체 화면 확인
 *
 * 이 카운터는 브라우저(localStorage)에만 있고 서버로 보내지 않습니다. 화면 안내용이며
 * 보안 경계가 아닙니다. 실제 과금·차단이 필요해지면 supabase/schema.sql 의
 * consume_beta_credit() 를 서버에서 호출하도록 연결하세요.
 */

export const BETA = {
  version: '0.9.0-beta.6',
  label: 'Open Beta',
  since: '2026-12-07',
  freeRuns: 3,
  price: '0',
  docs: ['privacy', 'terms', 'consent'],
  freeAi: 'Puter.js',
};

const RUNS_KEY = 'sg.beta.runs';
const INSTALL_DISMISS_KEY = 'sg.beta.installHidden';

function read(key, fallback = '') {
  try { return window.localStorage.getItem(key) ?? fallback; } catch { return fallback; }
}
function write(key, value) {
  try { window.localStorage.setItem(key, String(value)); } catch { /* 저장이 막힌 화면(미니앱·시크릿) */ }
}

/** 이 브라우저에서 무료 회기를 몇 번 썼는지 */
export function usedRuns() {
  const n = Number(read(RUNS_KEY, '0'));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/** 분석이 실제로 한 번 끝났을 때 호출합니다(proxy 모드에서만 의미 있음). */
export function markRun() {
  const n = usedRuns() + 1;
  write(RUNS_KEY, n);
  return n;
}

export function resetRuns() {
  write(RUNS_KEY, 0);
}

export function hideInstallHint() {
  write(INSTALL_DISMISS_KEY, '1');
}
export function installHintHidden() {
  return read(INSTALL_DISMISS_KEY, '') === '1';
}

/**
 * 지금 상태를 한 덩어리로.
 * @param {{mode?:string, hasKey?:boolean, transport?:string}} s
 */
export function snapshot(s = {}) {
  const mode = s.mode || (s.hasKey ? 'live' : 'demo');
  const instant = s.transport === 'instant' || !s.transport;
  const freeAi = s.transport === 'puter';
  const proxy = s.transport === 'proxy';
  const byok = !instant && !freeAi && !proxy && !!s.hasKey;
  const used = usedRuns();
  const left = Math.max(0, BETA.freeRuns - used);
  return {
    kind: instant ? 'instant' : freeAi ? 'puter' : byok ? 'byok' : proxy ? 'proxy' : 'sample',
    live: mode === 'live',
    unlimited: instant || freeAi || byok,
    used,
    left,
    freeRuns: BETA.freeRuns,
    out: proxy && left <= 0,
  };
}

/** 한 줄 상태 문구 */
export function statusLine(lang, snap) {
  const ko = lang === 'ko';
  if (snap.kind === 'instant') return ko ? '로그인 없이 · 이 기기에서 전사 · 0원' : 'No login · on-device transcription · ₩0';
  if (snap.kind === 'puter') return ko ? '무료 AI · 키 입력 없음 · 0원' : 'Free AI · no key · no fee';
  if (snap.kind === 'byok') return ko ? '내 OpenAI 키로 무제한 · 이용료 0원' : 'Unlimited with your own key · no fee';
  if (snap.kind === 'proxy') {
    return snap.left > 0
      ? (ko ? `무료 ${snap.left}회 남음 · 이용료 0원` : `${snap.left} free runs left · no fee`)
      : (ko ? '무료 횟수를 다 썼습니다 · 내 키를 넣으면 계속' : 'Free runs used up · add your own key to continue');
  }
  return ko ? '샘플 모드 · 이용료 0원' : 'Sample mode · no fee';
}

/** 설치된 앱처럼 열렸는지 */
export function isStandalone() {
  try {
    if (window.navigator.standalone) return true;
    return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;
  } catch {
    return false;
  }
}

/** 설치 안내 단계 — 기기에 맞춰 다르게 */
export function installSteps(lang = 'ko') {
  const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
  const ios = /iPhone|iPad|iPod/i.test(ua);
  const android = /Android/i.test(ua);
  const ko = lang === 'ko';

  if (ios) {
    return ko
      ? [
          'Safari로 이 페이지를 엽니다.',
          '아래 공유 버튼(네모 위 화살표)을 누릅니다.',
          '"홈 화면에 추가"를 고르고 이름을 확인합니다.',
          '홈 화면의 소곤 아이콘으로 열면 주소창 없이 실행됩니다.',
        ]
      : [
          'Open this page in Safari.',
          'Tap the Share button (square with an arrow).',
          'Choose "Add to Home Screen" and confirm the name.',
          'Open Sogon from the Home Screen to run it without the address bar.',
        ];
  }
  if (android) {
    return ko
      ? [
          'Chrome으로 이 페이지를 엽니다.',
          '오른쪽 위 ⋮ 메뉴를 누릅니다.',
          '"앱 설치" 또는 "홈 화면에 추가"를 고릅니다.',
          '설치된 소곤을 열면 주소창 없이 실행됩니다.',
        ]
      : [
          'Open this page in Chrome.',
          'Tap the ⋮ menu at the top right.',
          'Choose "Install app" or "Add to Home screen".',
          'Open the installed Sogon to run it without the address bar.',
        ];
  }
  return ko
    ? [
        'Chrome 또는 Edge로 이 페이지를 엽니다.',
        '주소창 오른쪽의 설치 아이콘(모니터 + 화살표)을 누릅니다.',
        '또는 ⋮ 메뉴 → "소곤 설치"를 고릅니다.',
        '설치하면 바탕화면·시작 메뉴에서 바로 열리고, 오프라인에서도 화면이 뜹니다.',
      ]
    : [
        'Open this page in Chrome or Edge.',
        'Click the install icon at the right of the address bar.',
        'Or open the ⋮ menu and choose "Install Sogon".',
        'It then opens from your desktop or Start menu, and the shell still loads offline.',
      ];
}
