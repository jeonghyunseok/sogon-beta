/**
 * 마음결 / SessionNote — app controller
 * 상태 → 렌더 → 이벤트 위임(data-action). 인라인 편집은 렌더 없이 DOM에서 직접 처리합니다.
 */
import { t, L, formatDate } from './i18n.js';
import { SAMPLES_KO } from './data/samples-ko.js';
import { SAMPLES_EN } from './data/samples-en.js';
import { loadSettings, saveSettings, wipeAll, normalizeTransport, uid, clone, todayISO, nowHM } from './store.js';
import { maskerFor, auditTexts, renderMaskedHTML } from './lib/masking.js';
import { fromSample, blankSession, speakerStats, getByPath, setByPath, removeByPath, addByPath, availableFormats, allTexts, buildNumbering, SPEAKER, normalizeResearch, normalizeStructured, emptyStructured } from './model.js';
import { toMarkdown, toText, toWordHTML, toResearchMarkdown, toStructuredMarkdown, toCodingCSV, toStructuredCSV, toJSON, downloadFile, copyText, fileName } from './lib/export.js';
import { transcribe, analyze, coach as coachApi, probeSuggest, testConnection, hasCredentials, ApiError, proxyBlocked, isStaticHostname } from './lib/pipeline.js';
import { MODE_IDS, modeConfig, isMode } from './lib/modes.js';
import { buildInquiry, issueUrl, mailtoUrl, sendToForm, OPERATOR_EMAIL } from './lib/contact.js';
import { secureInit, info as cryptoInfo, hasPin, setPin as cryptoSetPin, unlock as cryptoUnlock, lockNow as cryptoLock, put, putJSON, get, getJSON, drop, purge, isUnlocked } from './lib/crypto.js';
import { deidentifyFilename, looksIdentifying } from './lib/hygiene.js';
import { scanCrisis } from './lib/crisis.js';
import { suggest as suggestSkills, angleFromText, angleLabel } from './lib/coach.js';
import { markRun, resetRuns, hideInstallHint, isStandalone } from './lib/beta.js';
import { engineInit, engineState, engineFail, engineDecide, engineDownload, engineSubscribe, engineCancel, engineClear, engineVerify, engineMB, engineSpeed, humanEta, engineSyncSize } from './lib/engine.js';
import { assignClient, clientGroups, sessionClientKey, NO_CLIENT, suggestName } from './lib/clients.js';
import { BRAND, shareText } from './lib/brand.js';
import { LEGAL } from './lib/legal-text.js';
import { speechAvailable, startSpeechRecognition } from './lib/stt-local.js';
import { toSupervisionMarkdown, toSupervisionPackageMarkdown, supervisionPackageSheets, ensureSup, supOf } from './lib/supervision.js';
import { continuityContext, continuityPrompt, continuityLines } from './lib/continuity.js';
import { redactionSummary } from './lib/masking.js';
import { BILLING_ENABLED, checkoutUrl, featureOpen, featureAllowed, PRO_FEATURES, planLimits, sessionQuota } from './lib/plan.js';
import * as views from './views/work.js';
import * as shell from './views/shell.js';
import * as modals from './views/modals.js';

const root = () => document.getElementById('app');

const ALL_SAMPLES = [...SAMPLES_KO, ...SAMPLES_EN];

const state = {
  lang: 'ko',
  mode: 'counseling',
  view: 'work',
  sessions: [],
  session: null,
  tab: 'verbatim',
  noteFormat: 'soap',
  filter: 'all',
  masked: true,
  numbering: true,
  inputTab: 'file',
  consent: false,
  settings: null,
  link: 'demo',
  modal: null,
  toast: null,
  dialog: null,
  busy: false,
  busyLabel: '',
  rec: { active: false, seconds: 0, label: '00:00', paused: false },
  liveTranscript: '',
  liveNotice: '',
  audio: null,          // 이번 탭의 임시 녹음(메모리 전용 — 저장하지 않음)
  cooldownUntil: 0,     // 무료 AI 한도가 풀리는 시각
  sttSpeech: true,
  audit: null,
  auditReveal: false,
  docview: '',            // '' = 기본 문서, 'sup' = 수퍼비전 제출 양식, 'pkg' = 풀패키지
  supDoc: '',             // 인쇄를 어떤 장으로 할지: '' | 'sup' | 'pkg'
  continuity: null,        // 이전 회기 맥락(매 렌더 재계산)
  redaction: [],           // 비식별화 치환 내역(종류·건수·원본은 화면에서만)
  supMask: null,           // 비식별화 확인 화면 데이터
  supMaskReveal: false,
  pendingAnalysis: false,
  masker: null,
  maskStats: { total: 0, kinds: [] },
  pinSet: false,
  locked: false,
  pinEntry: '',
  lockError: '',
  testing: false,
  testResult: null,
  samples: ALL_SAMPLES,
  dragOver: false,
  /* v3 */
  start: 'onboard',          // 'onboard' | 'input' | 'session'
  fontScale: 'n',            // 'n' | 'l' | 'xl'
  crypto: null,
  crisis: { level: 'none', hits: [], turnIds: [] },
  crisisOpen: false,
  safetyChecks: {},
  coach: null,
  probes: null,
  lockDeadline: 0,
  lockLabel: '',
  idleLeft: 0,
  /* 내담자(대상자)별 회기 */
  clients: [],
  activeClient: '',
  clientMode: 'new',
  clientEdit: '',           // 이름 수정 중인 내담자 id
  /* 무료 베타 */
  legalDoc: 'privacy',
  installPrompt: null,
  installed: false,
  pendingAudio: null,
  contact: { type: 'pilot', status: '', statusKind: '' },
  /* 이 기기 전사 엔진 */
  engine: { decision: '', status: 'idle', pct: 0 },
};

/* ── 초기화 ───────────────────────────────────────────────── */

/** 연결 방식 → 화면 상태. 즉시 모드(기본)는 키가 없어도 '연결됨'입니다. */
function modeFor(settings) {
  if (!settings) return 'demo';
  if (settings.transport === 'instant') return 'live';
  if (settings.transport === 'proxy') return 'live';
  return hasCredentials(settings) ? 'live' : 'demo';
}

async function boot() {
  state.crypto = await secureInit();
  state.settings = loadSettings();
  engineInit();
  state.engine = { ...engineState() };
  if (state.settings && state.settings.localSttSize) engineSyncSize(state.settings.localSttSize);
  state.staticHost = (globalThis.__SG_STATIC_HOST__ === true) || isStaticHostname(globalThis.location && globalThis.location.hostname);
  // 예전 버전이 이 브라우저에 남긴 연결 방식(무료 AI 로그인 등)은 무로그인 즉시 모드로 되돌립니다.
  // 사용자가 캐시·스토리지를 직접 지우지 않아도, 다음 화면부터 다시는 로그인 창이 뜨지 않습니다.
  const storedTransport = state.settings.transport;
  state.settings.transport = normalizeTransport(storedTransport);
  if (storedTransport !== state.settings.transport) {
    saveSettings(state.settings);
  }
  // 정적 호스팅(GitHub Pages)에 남아 있던 '서버 프록시' 설정은 절대 /api 로 나가 405가 됩니다.
  // 그런 설정을 만나면 무로그인 즉시 모드로 자동 복구합니다(사용자 데이터·다른 설정은 그대로).
  if (proxyBlocked(state.settings)) {
    state.settings.transport = 'instant';
    state.proxyAutoFallback = true;
    saveSettings(state.settings);
  }
  state.lang = state.settings.lang || 'ko';
  state.mode = isMode(state.settings.mode) ? state.settings.mode : 'counseling';
  state.fontScale = state.settings.fontScale || 'n';
  applyTheme();
  state.consent = false;
  state.pinSet = hasPin();
  state.locked = state.pinSet;
  state.installed = isStandalone();
  state.sttSpeech = speechAvailable();
  applyFontScale();

  if (state.locked) {
    // PIN 금고가 잠겨 있으면 초안·키를 메모리에 올리지 않습니다.
    state.view = 'work';
    state.start = 'onboard';
    render({ scroll: 'top' });
    return;
  }
  await loadVault();
  render({ scroll: 'top' });
  if (state.proxyAutoFallback) {
    state.proxyAutoFallback = false;
    toast(L(state.lang,
      '이 주소는 정적 호스팅이라 서버 프록시를 쓸 수 없어 로그인 없는 즉시 모드로 바꿨습니다.',
      'This is a static host, so the server proxy is unavailable. Switched to the no-login instant mode.'), 'warn');
  }
}

/** 금고에서 민감한 값(키·초안·비식별화 사전)을 꺼냅니다. */
async function loadVault() {
  const scope = state.settings.keyInMemory ? 'session' : 'local';
  state.settings.apiKey = (await get('apikey', '', scope)) || '';
  state.settings.deepgramKey = (await get('deepgram', '', scope)) || '';
  state.settings.cfAccountId = (await get('cfaccount', '', scope)) || '';
  state.settings.cfToken = (await get('cftoken', '', scope)) || '';
  const custom = await getJSON('pii', null);
  state.settings.customPii = custom || { ko: [], en: [] };
  state.hasKey = hasCredentials(state.settings);
  state.link = modeFor(state.settings);

  const draft = await getJSON('draft', null);
  if (draft) {
    state.session = draft.session || null;
    state.sessions = draft.sessions || (state.session ? [state.session] : []);
    state.clients = Array.isArray(draft.clients) ? draft.clients : [];
    state.activeClient = draft.activeClient || '';
    state.view = draft.session ? 'session' : 'work';
    state.start = draft.session ? 'session' : 'onboard';
    if (state.session) {
      if (isMode(state.session.mode)) state.mode = state.session.mode;
      state.noteFormat = state.settings.noteFormat[state.session.lang || state.lang] || 'soap';
    }
  }
  refreshMask();
}

function applyTheme() {
  const theme = state.settings && state.settings.theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

function setTheme(next) {
  const theme = next === 'toggle'
    ? (state.settings.theme === 'dark' ? 'light' : 'dark')
    : next === 'dark' ? 'dark' : 'light';
  state.settings.theme = theme;
  applyTheme();
  persist();
  render();
  toast(L(state.lang, theme === 'dark' ? '다크 모드로 봅니다.' : '라이트 모드로 봅니다.', theme === 'dark' ? 'Dark mode on.' : 'Light mode on.'), 'ok');
}

function applyFontScale() {
  const v = ['n', 'l', 'xl'].includes(state.fontScale) ? state.fontScale : 'n';
  document.documentElement.dataset.fs = v;
}

function refreshMask() {
  const lang = state.lang;
  const session = state.session;
  state.masker = maskerFor(session || { pii: [] }, lang, state.settings.customPii?.[lang] || [], state.settings.disabledRules || []);
  if (session) {
    const a = auditTexts(state.masker, allTexts(session));
    state.maskStats = { total: a.total, unique: a.unique, kinds: a.kinds };
  } else {
    state.maskStats = { total: 0, unique: 0, kinds: [] };
  }
  refreshRedaction();
}

/**
 * 이전 회기 맥락 — 같은 내담자의 최근 1~3회기를 이번 회기에 이어 붙입니다.
 * Pro 경계(featureAllowed): 베타에서는 항상 켜져 있고, 결제를 켜면 무료 플랜에서 꺼집니다.
 */
function refreshContinuity() {
  const mode = (state.session && state.session.mode) || state.mode;
  if (!state.session || mode !== 'counseling' || !featureAllowed('continuity')) {
    state.continuity = null;
    return;
  }
  const prev = continuityContext(state.session, state.sessions, {
    lang: state.lang,
    currentEmotions: (state.session.note && state.session.note.emotions) || null,
  });
  state.continuity = prev.has ? prev : null;
}

/** 풀패키지·비식별화 확인에 쓰는 가림 내역 */
function refreshRedaction() {
  if (!state.session) { state.redaction = []; return; }
  state.redaction = redactionSummary(state.masker, allTexts(state.session), state.lang);
}

/** 설정은 평문(비민감), 회기 초안·키·사전은 AES-GCM 암호문으로 보관합니다. */
function persist() {
  state.settings.lang = state.lang;
  state.settings.fontScale = state.fontScale;
  saveSettings(state.settings);
  if (!isUnlocked()) return;
  const scope = state.settings.keyInMemory ? 'session' : 'local';
  if (state.settings.apiKey) put('apikey', state.settings.apiKey, scope);
  else drop('apikey');
  if (state.settings.deepgramKey) put('deepgram', state.settings.deepgramKey, scope);
  else drop('deepgram');
  if (state.settings.cfAccountId) put('cfaccount', state.settings.cfAccountId, scope);
  else drop('cfaccount');
  if (state.settings.cfToken) put('cftoken', state.settings.cfToken, scope);
  else drop('cftoken');
  putJSON('pii', state.settings.customPii || { ko: [], en: [] });
  putJSON('draft', {
    session: state.session,
    sessions: state.sessions,
    clients: state.clients || [],
    activeClient: state.activeClient || '',
    savedAt: new Date().toISOString(),
  });
}

/* ── 내담자(대상자) ──────────────────────────────────────── */

function activeClientObj() {
  if (!state.activeClient) return null;
  return (state.clients || []).find((c) => c.id === state.activeClient) || null;
}

/** 새 회기를 만들 때 미리 고른 내담자를 붙입니다(없으면 미분류). */
function attachActiveClient(s) {
  const c = activeClientObj();
  if (c) assignClient(s, c, state.sessions, state.lang);
  return s;
}

function makeClient(label) {
  const name = String(label || '').trim().slice(0, 24);
  const list = state.clients || [];
  const hit = list.find((c) => (c.label || '').toLowerCase() === name.toLowerCase());
  if (hit) return hit;
  const c = { id: uid('cl'), label: name, note: '', createdAt: new Date().toISOString() };
  state.clients = [...list, c];
  return c;
}

/** 모달의 입력값으로 내담자를 만들고 바로 이번 회기(또는 다음 회기)에 붙입니다. */
function createClientFromInput() {
  const el = document.getElementById('cl-name');
  const raw = (el && el.value ? el.value : '').trim().slice(0, 24);
  if (!raw) {
    // 빈 이름으로 조용히 'A·B·C'를 만들지 않습니다 — 무엇을 넣어야 하는지 그 자리에서 알려 줍니다.
    toast(L(state.lang, '이름을 먼저 적어 주세요. 실명 대신 가명·이니셜이면 충분합니다.', 'Add a name first — a pseudonym or initials is enough.'), 'warn');
    if (el) el.focus();
    return;
  }
  const existed = (state.clients || []).find((c) => (c.label || '').toLowerCase() === raw.toLowerCase());
  const c = makeClient(raw);
  if (state.clientMode === 'assign' && state.session) {
    assignClient(state.session, c, state.sessions, state.lang);
    toast(L(state.lang, `${c.label} · ${state.session.sessionNo}회기로 옮겼습니다.`, `Moved to ${c.label} · session ${state.session.sessionNo}.`), 'ok');
  } else {
    state.activeClient = c.id;
    toast(existed
      ? L(state.lang, `‘${c.label}’은 이미 있는 이름입니다. 그 내담자로 지정했습니다.`, `‘${c.label}’ already exists — this session will use it.`)
      : L(state.lang, `‘${c.label}’ ${L(state.lang, '내담자', 'client')}를 만들었습니다. 이번 회기가 그 이름으로 저장됩니다.`, `‘${c.label}’ added — this session will save under that name.`), existed ? 'info' : 'ok');
  }
  state.modal = null;
  persist();
  render({ scroll: 'keep' });
}

/* ── 내담자 이름 수정 · 삭제 ─────────────────────────────── */

function startClientRename(key) {
  state.clientEdit = key;
  render({ scroll: 'keep' });
  const el = document.getElementById('cl-edit');
  if (el) { el.focus(); el.select(); }
}

function saveClientRename(key) {
  const el = document.getElementById('cl-edit');
  const raw = (el && el.value ? el.value : '').trim().slice(0, 24);
  const target = (state.clients || []).find((c) => c.id === key);
  if (!target) { state.clientEdit = ''; render({ scroll: 'keep' }); return; }
  if (!raw) { toast(L(state.lang, '이름을 비울 수는 없습니다.', 'A name cannot be empty.'), 'warn'); if (el) el.focus(); return; }
  const dup = (state.clients || []).find((c) => c.id !== key && (c.label || '').toLowerCase() === raw.toLowerCase());
  if (dup) {
    toast(L(state.lang, `‘${dup.label}’이 이미 있습니다. 다른 이름을 써 주세요.`, `‘${dup.label}’ already exists — use another name.`), 'warn');
    if (el) el.focus();
    return;
  }
  const before = target.label;
  target.label = raw;
  // 그 이름으로 저장된 회기의 표기만 함께 바꿉니다(회기 번호·내용은 그대로).
  (state.sessions || []).forEach((s) => {
    if (s.clientId === key) s.client = { ...(s.client || {}), label: raw, code: raw };
  });
  if (state.session && state.session.clientId === key) state.session.client = { ...(state.session.client || {}), label: raw, code: raw };
  state.clientEdit = '';
  persist();
  render({ scroll: 'keep' });
  toast(L(state.lang, `‘${before}’ → ‘${raw}’로 바꿨습니다.`, `Renamed ‘${before}’ to ‘${raw}’.`), 'ok');
}

function deleteClient(key) {
  const target = (state.clients || []).find((c) => c.id === key);
  const label = target?.label || '';
  const n = (state.sessions || []).filter((s) => s.clientId === key).length;
  confirmDialog({
    title: L(state.lang, `‘${label}’ 내담자를 지울까요?`, `Remove ‘${label}’?`),
    body: L(state.lang,
      n ? `이 이름의 회기 ${n}개가 ‘미분류’로 남습니다. 회기 내용은 지워지지 않습니다.` : '이 이름으로 저장된 회기는 없습니다.',
      n ? `${n} session(s) under this name will move to ‘Unassigned’. Session content is not deleted.` : 'No sessions are saved under this name.'),
    confirm: L(state.lang, '지우기', 'Remove'),
    danger: true,
    onOk: () => {
      state.clients = (state.clients || []).filter((c) => c.id !== key);
      const moved = (state.sessions || []).filter((s) => s.clientId === key);
      moved.forEach((s) => { s.clientId = ''; s.client = { ...(s.client || {}), label: '', note: '', code: '' }; });
      // 미분류로 옮긴 회기 번호를 날짜 순으로 다시 매깁니다.
      moved.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
      moved.forEach((s, i) => { s.sessionNo = i + 1; });
      if (state.activeClient === key) state.activeClient = '';
      if (state.session && moved.includes(state.session)) state.session.sessionNo = state.session.sessionNo || 1;
      state.dialog = null;
      state.modal = 'clients';
      state.clientEdit = '';
      persist();
      render({ scroll: 'keep' });
      toast(L(state.lang, `‘${label}’을 지웠습니다. 회기는 미분류로 남겼습니다.`, `Removed ‘${label}’. Sessions are kept as unassigned.`), 'ok');
    },
  });
}

/**
 * 'lbl:이름' 처럼 회기 라벨에서 생긴 그룹도 실제 내담자 항목으로 만들어 둡니다.
 * 숫자·샘플·붙여넣기로 만든 회기는 clientId 가 없어, 그대로 두면 ‘새 회기’가
 * 미분류로 떨어져 이전 회기 맥락이 끊깁니다. 같은 이름의 회기를 한 사람으로 묶습니다.
 */
function ensureClient(key) {
  if (!key || key === NO_CLIENT) return null;
  const hit = (state.clients || []).find((c) => c.id === key);
  if (hit) return hit;
  const group = clientGroups(state.sessions, state.clients).find((g) => g.key === key);
  const label = (group && group.label) || (String(key).startsWith('lbl:') ? String(key).slice(4) : '');
  if (!label) return null;
  const c = makeClient(label);
  (state.sessions || []).forEach((s) => {
    if (sessionClientKey(s) === key) s.clientId = c.id;
  });
  return c;
}

function pickClient(key) {
  if (!key || key === NO_CLIENT) {
    if (state.clientMode === 'assign' && state.session) {
      assignClient(state.session, null, state.sessions, state.lang);
      state.modal = null;
      toast(L(state.lang, '미분류로 옮겼습니다.', 'Moved to unassigned.'), 'ok');
      persist();
      render({ scroll: 'keep' });
      return;
    }
    state.activeClient = '';
    persist();
    render({ scroll: 'keep' });
    return;
  }
  if (state.clientMode === 'assign' && state.session) {
    const c = ensureClient(key) || (state.clients || []).find((x) => x.id === key);
    if (!c) {
      state.modal = null;
      render({ scroll: 'keep' });
      return;
    }
    assignClient(state.session, c, state.sessions, state.lang);
    state.modal = null;
    toast(L(state.lang, `${c.label} · ${state.session.sessionNo}회기로 옮겼습니다.`, `Moved to ${c.label} · session ${state.session.sessionNo}.`), 'ok');
    persist();
    render({ scroll: 'keep' });
    return;
  }
  state.activeClient = key;
  persist();
  render({ scroll: 'keep' });
}

function startForClient(key) {
  const c = ensureClient(key);
  state.activeClient = c ? c.id : key;
  state.clientMode = 'new';
  state.modal = null;
  state.session = null;
  state.view = 'work';
  state.start = 'onboard';
  persist();
  render({ scroll: 'top' });
}

function render({ scroll = 'keep' } = {}) {
  // 녹음은 '녹음 화면'에서만 켜져 있어야 합니다. 다른 화면으로 옮겼으면 여기서 즉시 끕니다.
  enforceRecordingScope();
  // 모달 안에서만 바뀌는 동작(설정 토글·테마 등)은 오버레이 안쪽만 다시 그립니다.
  // 뒤 화면을 통째로 갈아엎지 않아 레이아웃이 흔들리지 않고, 배경 블러 레이어도 다시 만들지 않습니다.
  if (state.__renderScope === 'overlay' && root().querySelector(':scope > .overlay')) {
    state.__renderScope = null;
    renderOverlay();
    return;
  }
  state.__renderScope = null;
  const y = window.scrollY;
  applyFontScale();
  if (document.documentElement.lang !== state.lang) document.documentElement.lang = state.lang;
  if (state.locked) {
    // 잠금 중에는 회기 DOM 자체를 만들지 않습니다(가림이 아니라 제거).
    root().innerHTML = modals.lockScreen(state);
    return;
  }
  refreshMask();
  refreshSafety();
  refreshContinuity();
  const start = state.view === 'work' && state.start === 'onboard';
  const main = state.session && state.view === 'session'
    ? views.sessionView(state)
    : start ? views.onboarding(state) : views.workbench(state);
  state.lockLabel = lockLabelText();
  const viewKey = `${state.view}|${state.session ? state.session.id : ''}|${state.start || ''}`;
  const viewChanged = viewKey !== state.__viewKey;
  state.__viewKey = viewKey;
  root().innerHTML = `
    ${shell.topbar(state)}
    <div class="shell ${start ? 'bare' : ''}">
      ${start ? '' : shell.rail(state)}
      <main class="main">${main}</main>
    </div>
    ${state.session ? views.printRoot(state) : ''}
    <div class="floaters">
      ${state.busy ? `<div class="busy-strip"><span class="spin"></span><span>${shell.esc(state.busyLabel || '')}</span></div>` : ''}
      <div id="toast-root">${shell.toast(state)}</div>
    </div>
    ${modals.modal(state)}
    ${modals.lockScreen(state)}
  `;
  if (scroll === 'top') window.scrollTo(0, 0);
  else if (scroll === 'keep') window.scrollTo(0, y);
  if (viewChanged) {
    const main = root().querySelector('.main');
    if (main) main.classList.add('view-enter');
    const top = root().querySelector('.top');
    if (top) top.classList.add('top-enter');
  }
  syncOverlayLock();
  // 모달을 열었을 때 키보드 포커스를 안으로 — Tab·Esc 가 본문으로 새지 않게.
  const openedModal = root().querySelector(':scope > .overlay .modal');
  if (openedModal && !openedModal.contains(document.activeElement)) {
    if (!openedModal.hasAttribute('tabindex')) openedModal.setAttribute('tabindex', '-1');
    try { openedModal.focus({ preventScroll: true }); } catch { /* noop */ }
  }
  attachHooks();
  startClock();
}

/* ── 모달만 다시 그리기 ───────────────────────────────────── */

/**
 * 열려 있는 오버레이(.overlay) 안쪽만 새로 그립니다.
 *  · 오버레이 노드와 배경(블러) 레이어는 그대로 두어 깜빡임·전환 재생이 없습니다.
 *  · 모달 안의 스크롤 위치와 포커스를 유지합니다.
 */
function renderOverlay() {
  const r = root();
  const host = r.querySelector(':scope > .overlay');
  const html = modals.modal(state);
  if (!host || !html) {
    render({ scroll: 'keep' });
    return;
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  const next = tpl.content.firstElementChild;
  if (!next) {
    render({ scroll: 'keep' });
    return;
  }
  const modal = host.querySelector('.modal');
  const prevScroll = host.scrollTop;
  const mBody = host.querySelector('.m-body');
  const prevBodyScroll = mBody ? mBody.scrollTop : 0;
  const focused = document.activeElement;
  const focusKey = focused && host.contains(focused)
    ? (focused.id || focused.dataset.action || focused.className || '')
    : '';

  // 같은 종류의 모달이면 안쪽만 교체 — 모달 노드가 살아 있어 등장 애니메이션이 다시 돌지 않습니다.
  const nextModal = next.querySelector('.modal');
  if (modal && nextModal && nextModal.className === modal.className) {
    modal.innerHTML = nextModal.innerHTML;
  } else {
    host.replaceWith(next);
  }
  const live = (host.isConnected ? host : next);
  live.scrollTop = prevScroll;
  const body = live.querySelector('.m-body');
  if (body) body.scrollTop = prevBodyScroll;
  if (focusKey) {
    const again = [...live.querySelectorAll('[id],[data-action]')]
      .find((el) => (el.id || el.dataset.action || el.className || '') === focusKey);
    if (again && typeof again.focus === 'function') {
      try { again.focus({ preventScroll: true }); } catch { again.focus(); }
    }
  }
  syncOverlayLock();
  startClock();
}

/* ── 오버레이 열림 동안 뒤 화면 차단 ─────────────────────── */

function overlayVisible() {
  return Boolean(state.dialog || state.modal) || Boolean(state.locked);
}

/**
 * 모달·다이얼로그가 떠 있는 동안:
 *  · body 스크롤을 잠그고(iOS Safari 포함) 스크롤 위치를 기억합니다.
 *  · 뒤쪽 화면(상단 바·본문)에 inert 를 걸어 터치·클릭·키보드 포커스가 통하지 않게 합니다.
 */
function syncOverlayLock() {
  if (typeof document === 'undefined') return;
  const docEl = document.documentElement;
  const body = document.body;
  const open = overlayVisible();
  const rootEl = root();
  const locked = docEl.classList.contains('sg-locked');

  if (open) {
    if (!locked) {
      state.__lockY = window.scrollY || window.pageYOffset || 0;
      const sbw = Math.max(0, window.innerWidth - docEl.clientWidth);
      body.style.setProperty('--sg-sbw', `${sbw}px`);
      body.style.top = `-${state.__lockY}px`;
      docEl.classList.add('sg-locked');
    }
    if (!rootEl) return;
    [...rootEl.children].forEach((node) => {
      if (node.classList && node.classList.contains('overlay')) return;
      if (node.id === 'toast-root') return;
      if (!node.hasAttribute('inert')) node.setAttribute('inert', '');
    });
    return;
  }

  if (locked) {
    docEl.classList.remove('sg-locked');
    body.style.top = '';
    const y = state.__lockY || 0;
    state.__lockY = 0;
    if (rootEl) [...rootEl.children].forEach((n) => n.removeAttribute('inert'));
    // 본문을 고정했던 위치로 되돌립니다(모바일 Safari 포함).
    window.scrollTo(0, y);
  }
}

/* 열려 있는 모달 안에서 Tab 이 본문으로 빠져나가지 않게 합니다. */
function trapOverlayFocus(e) {
  const overlay = root().querySelector(':scope > .overlay');
  if (!overlay) return;
  const modal = overlay.querySelector('.modal');
  if (!modal) return;
  const nodes = [...modal.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )].filter((el) => el.offsetParent !== null || el.getClientRects().length);
  if (!nodes.length) return;
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  const active = document.activeElement;
  if (!modal.contains(active)) {
    e.preventDefault();
    first.focus({ preventScroll: true });
    return;
  }
  if (e.shiftKey && active === first) {
    e.preventDefault();
    last.focus({ preventScroll: true });
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus({ preventScroll: true });
  }
}

/** 위기 신호는 내담자 발화에서만 읽습니다(상담자의 위험 기록 문장은 제외). */
function refreshSafety() {
  if (!state.session) {
    state.crisis = { level: 'none', hits: [], turnIds: [] };
    return;
  }
  state.crisis = scanCrisis(state.session, state.session.lang || state.lang);
}

let cooldownTimer = null;
function startCooldownTicker() {
  clearInterval(cooldownTimer);
  if (!document.getElementById('cd-left')) return;
  cooldownTimer = setInterval(() => {
    const el = document.getElementById('cd-left');
    if (!el) { clearInterval(cooldownTimer); return; }
    const left = Math.ceil(((state.cooldownUntil || 0) - Date.now()) / 1000);
    if (left <= 0) {
      el.textContent = '0';
      const btn = document.getElementById('reanalyze-btn');
      if (btn) btn.disabled = false;
      clearInterval(cooldownTimer);
    } else {
      el.textContent = String(left);
    }
  }, 500);
}

function attachHooks() {
  const canvas = document.getElementById('wave');
  if (canvas && state.rec.active) drawWave(canvas);
  slideTabs();
  bindAudio();
  paintLiveNotice();
  startCooldownTicker();
  markClientScroll();
}

/**
 * 내담자 카드 줄 — 더 넘길 카드가 있는 쪽만 가장자리를 흐리게.
 * (카드가 화면폭을 넘치면 오른쪽이 잘려 보이므로, 스크롤 가능하다는 것을
 *  글자 없이 표면으로만 알립니다.)
 */
function markClientScroll() {
  const row = document.querySelector('.cl-strip-row');
  if (!row) return;
  const paint = () => {
    const max = row.scrollWidth - row.clientWidth;
    if (max <= 4) {
      row.dataset.clScroll = 'none';
      return;
    }
    const left = row.scrollLeft > 4;
    const right = row.scrollLeft < max - 4;
    row.dataset.clScroll = left && right ? 'both' : right ? 'more' : left ? 'end' : 'none';
  };
  if (row.__clPainted) {
    paint();
    return;
  }
  row.__clPainted = true;
  row.addEventListener('scroll', paint, { passive: true });
  window.addEventListener('resize', paint, { passive: true });
  paint();
}

/* 탭 밑줄이 옮겨 다니도록 — 활성 탭 위치를 재서 인디케이터를 움직입니다. */
function slideTabs() {
  document.querySelectorAll('.tabs').forEach((bar) => {
    const on = bar.querySelector('.tab.on');
    let ind = bar.querySelector('.seg-ind');
    if (!on) { if (ind) ind.remove(); return; }
    if (!ind) { ind = document.createElement('span'); ind.className = 'seg-ind'; bar.appendChild(ind); }
    const br = bar.getBoundingClientRect();
    const r = on.getBoundingClientRect();
    if (!br.width) return;
    ind.style.width = `${Math.round(r.width - 12)}px`;
    ind.style.transform = `translateX(${Math.round(r.left - br.left + bar.scrollLeft + 6)}px)`;
  });
}

window.addEventListener('resize', () => slideTabs());
window.addEventListener('beforeunload', () => releaseAudio());
// 탭을 닫거나 앱이 백그라운드로 내려가면 마이크를 즉시 끕니다(녹음이 계속 돌지 않게).
window.addEventListener('pagehide', () => haltRecording('background'));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') haltRecording('background');
});
window.addEventListener('pageshow', (e) => { if (e.persisted) render({ scroll: 'keep' }); });


/* ── 토스트 / 다이얼로그 ──────────────────────────────────── */

let toastTimer = null;
/** 토스트만 다시 그립니다 — 모달 입력 중에 전체 렌더가 일어나 입력이 날아가지 않도록. */
function paintToast() {
  const el = document.getElementById('toast-root');
  if (!el) return false;
  el.innerHTML = shell.toast(state);
  return true;
}

function toast(message, kind = 'info') {
  state.toast = { message, kind };
  if (!paintToast()) render();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    state.toast = null;
    if (!paintToast()) render();
  }, 3600);
}

function confirmDialog({ title, body, confirm, cancel, danger, onOk, rec }) {
  const from = state.modal;
  state.dialog = { title, body, confirm, cancel, danger, onOk, from, rec: !!rec };
  state.modal = 'dialog';
  render();
}

function closeModal() {
  fileAfterEngine = false;   // 모델 안내를 닫았으면 자동으로 파일 화면을 열지 않습니다.
  const ov = document.querySelector('.overlay');
  if (ov && !ov.classList.contains('closing')) {
    ov.classList.add('closing');
    const modal = ov.querySelector('.modal');
    if (modal) modal.classList.add('closing');
    setTimeout(() => {
      state.modal = null;
      state.testResult = null;
      state.dialog = null;
      render();
    }, 170);
    return;
  }
  state.modal = null;
  state.testResult = null;
  state.dialog = null;
  render();
}

/* ── 공유 ─────────────────────────────────────────────────── */

async function shareLink() {
  const url = BRAND.url;
  const lang = state.lang;
  try {
    if (navigator.share) {
      await navigator.share({ title: '소곤 · Sogon', text: shareText(lang), url });
      return;
    }
  } catch { /* 취소는 조용히 */ return; }
  const ok = await copyText(url);
  if (ok) {
    toast(lang === 'ko' ? '링크를 복사했어요. 붙여 넣기만 하면 됩니다.' : 'Link copied — just paste it.', 'ok');
  } else {
    toast(L(lang,
      `여기서는 복사를 지원하지 않아요. 주소는 ${url} 입니다.`,
      `Copying is unavailable here. The address is ${url}.`), 'warn');
  }
}

/* ── 샘플 / 회기 ─────────────────────────────────────────── */

function openSample(id) {
  const raw = ALL_SAMPLES.find((s) => s.id === id);
  if (!raw) return;
  const session = fromSample(raw);
  session.sampleId = raw.id;
  state.mode = isMode(session.mode) ? session.mode : 'counseling';
  state.settings.mode = state.mode;
  state.session = session;
  state.sessions = [session, ...state.sessions.filter((s) => s.sampleId !== raw.id)].slice(0, 12);
  state.view = 'session';
  state.start = 'session';
  state.tab = 'verbatim';
  state.filter = 'all';
  state.pendingAnalysis = false;
  state.coach = null;
  state.probes = null;
  state.crisisOpen = false;
  state.noteFormat = state.settings.noteFormat[session.lang] || 'soap';
  state.numbering = state.settings.numberingDefault !== false;
  state.masked = state.settings.maskedDefault !== false;
  persist();
  render({ scroll: 'top' });
  toast(t(state.lang, 'toast.sample'), 'ok');
}

function openSession(id) {
  const s = state.sessions.find((x) => x.id === id);
  if (!s) return;
  state.mode = isMode(s.mode) ? s.mode : 'counseling';
  state.settings.mode = state.mode;
  state.session = s;
  state.view = 'session';
  state.start = 'session';
  state.tab = 'verbatim';
  state.pendingAnalysis = false;
  state.coach = null;
  state.probes = null;
  state.crisisOpen = false;
  state.noteFormat = state.settings.noteFormat[s.lang || state.lang] || 'soap';
  state.numbering = state.settings.numberingDefault !== false;
  state.masked = state.settings.maskedDefault !== false;
  persist();
  render({ scroll: 'top' });
}

/* ── 첫 화면 대화형 시작 ─────────────────────────────────── */

function setFontScale(v) {
  if (!['n', 'l', 'xl'].includes(v) || v === state.fontScale) return;
  state.fontScale = v;
  applyFontScale();
  persist();
  render();
  const msg = {
    n: L(state.lang, '보통 글자(16px)로 봅니다.', 'Normal text (16px).'),
    l: L(state.lang, '글자를 키웠습니다 (18px).', 'Text enlarged to 18px.'),
    xl: L(state.lang, '글자를 아주 크게 키웠습니다 (20px).', 'Text enlarged to 20px.'),
  }[v];
  toast(msg, 'ok');
}

/* ── 모드 전환 ───────────────────────────────────────────── */

function setMode(mode) {
  if (!isMode(mode)) return;
  if (mode === state.mode) {
    state.modal = null;
    render();
    return;
  }
  state.mode = mode;
  state.settings.mode = mode;
  if (state.session) state.session.mode = mode;
  state.tab = 'verbatim';
  state.coach = null;
  state.probes = null;
  state.crisisOpen = false;
  state.modal = null;
  state.noteFormat = state.settings.noteFormat[state.lang] || 'soap';
  persist();
  render({ scroll: 'top' });
  toast(L(state.lang,
    `${modeConfig(mode).name.ko} 모드로 바꿨습니다.`,
    `Switched to ${modeConfig(mode).name.en}.`), 'ok');
}

function startFromMic() {
  const mini = !!(typeof window !== 'undefined' && window.__SG_MINI__);
  const micBlocked = mini || !(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');
  state.view = 'work';
  state.start = 'input';
  state.inputTab = 'mic';
  state.consent = true;              // 카드에서 동의 확인까지 한 번에
  render({ scroll: 'top' });
  // 녹음은 어디에서도 빼지 않습니다. 막힌 화면에서는 이유와 대안을 그 자리에서 알려 줍니다.
  if (micBlocked) {
    const lang = state.lang;
    state.dialog = {
      title: L(lang, '이 화면에서는 마이크를 쓸 수 없어요', 'The microphone is blocked on this screen'),
      body: L(lang,
        `앱 안 화면(미니앱)은 마이크가 막혀 있습니다. 브라우저에서 ${BRAND.url} 을 열면 바로 녹음할 수 있고, 지금은 ‘텍스트’ 탭에 축어록을 붙여넣어도 일지까지 만들 수 있습니다.`,
        `This in-app screen blocks the microphone. Open ${BRAND.url} in a browser to record, or paste a transcript in the Text tab to draft the note now.`),
      confirm: L(lang, '텍스트로 붙여넣기', 'Paste a transcript'),
      cancel: L(lang, '닫기', 'Close'),
      onOk: () => { state.dialog = null; state.modal = null; state.inputTab = 'text'; render({ scroll: 'top' }); },
    };
    render();
    return;
  }
  startRecording();
}

function startFromText() {
  state.view = 'work';
  state.start = 'input';
  state.inputTab = 'text';
  state.modal = null;
  render({ scroll: 'top' });
  const el = document.getElementById('paste-text');
  if (el) el.focus();
}

function startFromFile() {
  state.view = 'work';
  state.start = 'input';
  state.inputTab = 'file';
  state.consent = true;              // 동의 확인은 입력 카드에서 바로 해제할 수 있습니다
  const mini = !!(typeof window !== 'undefined' && window.__SG_MINI__);
  if (mini) {
    render({ scroll: 'top' });
    // 앱 안 화면은 외부 네트워크가 막혀 있어 받아쓰기 파일을 받을 수 없습니다.
    // 파일을 고르게 하고 나서 실패시키지 않고, 할 수 있는 일을 먼저 알려 줍니다.
    const lang = state.lang;
    state.dialog = {
      title: L(lang, '이 화면에서는 파일을 글로 바꿀 수 없어요', 'A file cannot be turned into text on this screen'),
      body: L(lang,
        `앱 안 화면은 외부 네트워크가 막혀 있어 받아쓰기 파일(약 76MB)을 받을 수 없습니다. 브라우저에서 ${BRAND.url} 을 열면 파일을 올려 바로 축어록을 만들 수 있어요. 지금은 ‘텍스트’ 탭에 축어록을 붙여넣어도 일지까지 만들어집니다.`,
        `This in-app screen blocks outside network access, so the speech-to-text file (about 76MB) cannot be downloaded. Open ${BRAND.url} in a browser to turn a file into text, or paste a transcript in the Text tab to draft the note now.`),
      confirm: L(lang, '텍스트로 붙여넣기', 'Paste a transcript'),
      cancel: L(lang, '닫기', 'Close'),
      onOk: () => { state.dialog = null; state.inputTab = 'text'; render({ scroll: 'top' }); const el = document.getElementById('paste-text'); if (el) el.focus(); },
    };
    render();
    return;
  }
  // 파일 받아쓰기에는 이 기기 파일이 필요합니다. 아직 없으면 지금 이 자리에서 받게 하고,
  // 다 받으면 바로 파일 화면으로 이어 줍니다(첫 화면에는 이 카드를 두지 않습니다).
  const st = engineState();
  if (st.status !== 'ready') {
    fileAfterEngine = true;
    state.modal = 'engine';
    render({ scroll: 'keep' });
    return;
  }
  render({ scroll: 'top' });
  const input = document.getElementById('file-input');
  if (input) input.click();
}

function startFromSample() {
  const m = modeConfig(state.mode);
  const id = m.samples[state.lang] || m.samples.ko;
  openSample(id);
}

/* ── 상담 기법 코치 ──────────────────────────────────────── */

function coachSummary(ctx, lang) {
  const bits = [];
  if (ctx.topEmotion) {
    bits.push(lang === 'ko' ? `정서 ‘${ctx.topEmotion.key}’ ${ctx.topEmotion.count}회` : `“${ctx.topEmotion.key}” ${ctx.topEmotion.count}×`);
  }
  bits.push(lang === 'ko'
    ? (ctx.unlabeled
      ? `화자 미분리 · 발화 ${ctx.turns.length}개`
      : `상담자 발화 ${ctx.kTurns.length}개 중 질문 ${ctx.questions}개(${Math.round(ctx.questionRatio * 100)}%)`)
    : (ctx.unlabeled
      ? `speakers unlabeled · ${ctx.turns.length} turns`
      : `${ctx.questions} questions in ${ctx.kTurns.length} turns (${Math.round(ctx.questionRatio * 100)}%)`));
  if (ctx.techniqueCount) bits.push(lang === 'ko' ? `기법 태그 ${ctx.techniqueCount}개` : `${ctx.techniqueCount} technique tags`);
  if (ctx.interpersonal) bits.push(lang === 'ko' ? `관계 인물 언급 ${ctx.interpersonal}회` : `${ctx.interpersonal} mentions of people`);
  return lang === 'ko'
    ? `이 회기에서 눈에 띈 것 — ${bits.join(' · ')}. 이 장면들에 맞춰 순서대로 골라 봤어요.`
    : `What stood out in this session — ${bits.join(' · ')}. I picked these for those moments, in order.`;
}

function ensureCoach({ force = false, angle, note } = {}) {
  const s = state.session;
  if (!s) return;
  const lang = s.lang || state.lang;
  const prev = state.coach && state.coach.sessionId === s.id ? state.coach : null;
  const useAngle = angle || prev?.angle || 'default';
  const exclude = force ? (prev?.cards || []).map((c) => c.id) : [];
  let res = suggestSkills(s, lang, { angle: useAngle, exclude, limit: 3 });
  if (res.cards.length < 2 && exclude.length) res = suggestSkills(s, lang, { angle: useAngle, limit: 3 });
  state.coach = {
    sessionId: s.id,
    angle: useAngle,
    note: note != null ? note : prev?.note || '',
    cards: res.cards.map((c) => ({ ...c, source: 'library' })),
    thread: prev?.thread || [],
    summary: coachSummary(res.ctx, lang),
    loading: false,
    error: '',
    source: 'demo',
  };
}

function pushThread(role, text) {
  if (!state.coach) ensureCoach();
  if (!state.coach) return;
  state.coach.thread = [...(state.coach.thread || []), { role, text }];
}

function coachAction(verb, arg) {
  const s = state.session;
  if (!s) return;
  const lang = s.lang || state.lang;

  if (verb === 'angle') {
    pushThread('user', angleLabel(arg, lang));
    ensureCoach({ angle: arg });
    pushThread('ai', L(lang, `‘${angleLabel(arg, lang)}’ 상황으로 다시 골랐어요.`, `Re-ranked for “${angleLabel(arg, lang)}”.`));
    render();
    return;
  }
  if (verb === 'ask') {
    const input = document.getElementById('coach-input');
    askCoach((input?.value || '').trim());
    return;
  }
  if (verb === 'more') {
    pushThread('user', L(lang, '다른 각도로 제안해 주세요.', 'Suggest another angle.'));
    ensureCoach({ force: true });
    pushThread('ai', L(lang, '앞의 제안을 빼고, 이 회기에 남은 장면에서 다시 골랐어요.', 'Dropped the previous cards and re-picked from what is left.'));
    render();
    return;
  }
  if (verb === 'use') {
    const c = (state.coach?.cards || []).find((x) => x.id === arg);
    if (!c) return;
    const note = s.note || (s.note = {});
    if (!Array.isArray(note.next)) note.next = [];
    if (!note.next.some((n) => n.text === c.plan)) note.next.push({ id: uid('n'), text: c.plan });
    persist();
    render();
    toast(L(lang, `‘다음 회기 계획’에 넣었습니다 — ${c.plan}`, `Added to the next-session plan — ${c.plan}`), 'ok');
  }
}

async function askCoach(text) {
  const s = state.session;
  if (!s) return;
  const lang = s.lang || state.lang;
  const said = text || L(lang, '이 회기에 맞는 기법을 제안해 주세요.', 'Suggest techniques for this session.');
  pushThread('user', said);
  const angle = angleFromText(text, lang);
  ensureCoach({ angle, note: text });
  render();

  if (state.link === 'live' && canProcess()) {
    state.coach.loading = true;
    render();
    try {
      const res = await coachApi({
        turns: s.turns,
        session: s,
        settings: state.settings,
        lang,
        angle: angleLabel(angle, lang) + (text ? ` · ${text}` : ''),
        note: text,
        maskText: (x) => state.masker.maskText(x),
      });
      state.coach.cards = res.cards;
      state.coach.source = res.__engine === 'local' ? 'library' : 'live';
      state.coach.loading = false;
      pushThread('ai', L(lang, '이 장면에 맞는 제안을 골랐어요. 근거를 확인하고 골라 주세요.', 'Picked for this scene. Check the reasoning, then choose.'));
    } catch (e) {
      state.coach.loading = false;
      state.coach.error = errMessage(e);
    }
  } else {
    pushThread('ai', L(lang, '샘플 모드에서는 상황별 기법 사전에서 골라요. 키를 연결하면 이 장면으로 더 구체적인 제안을 받아요.', 'In sample mode these come from the technique library. With a key connected, the suggestions get more specific to this scene.'));
  }
  render();
}

/* ── 입력 ────────────────────────────────────────────────── */

async function handleAudio(blob, filename, liveSegments, marks) {
  if (!state.consent) {
    toast(t(state.lang, 'err.needConsent'), 'warn');
    return;
  }
  if (!blob) return;
  if (blob.size > 500 * 1024 * 1024) {
    toast(t(state.lang, 'err.fileBig'), 'warn');
    return;
  }
  // 파일명 비식별화 — 메모리에 올리는 즉시 이름을 바꾸고 원래 이름은 보관하지 않습니다.
  const safeName = deidentifyFilename(filename || 'session', todayISO(), (state.sessions || []).length + 1);
  const risky = filename ? looksIdentifying(filename) : false;
  if (risky) {
    toast(L(state.lang,
      `파일명에 개인정보가 있을 수 있어 ${safeName} 로 바꿨습니다. 원래 이름은 저장하지 않습니다.`,
      `The file name may contain identifiers, so it was replaced with ${safeName}. The original name is not stored.`), 'warn');
  }

  if (!canProcess()) {
    state.dialog = {
      title: t(state.lang, 'settings.title'),
      body: t(state.lang, 'err.noKey'),
      confirm: t(state.lang, 'nav.settings'),
      cancel: t(state.lang, 'common.cancel'),
      onOk: () => { state.modal = 'settings'; state.dialog = null; render(); },
    };
    render();
    return;
  }

  // 정적 호스팅에서 프록시가 남아 있으면 POST 대신 로컬(즉시) 받아쓰기로 바꿉니다(405 방지).
  if (proxyBlocked(state.settings)) {
    state.settings.transport = 'instant';
    persist();
    state.link = modeFor(state.settings);
    toast(L(state.lang,
      '이 주소는 서버가 없어 이 기기에서 바로 글로 바꿉니다.',
      'This host has no server, so the audio is turned into text on this device.'), 'warn');
  }

  // 로그인 창이 뜰 수 있는 경로는 남기지 않습니다 — 이 기기·내 키·자체 서버만.
  processAudio(blob, safeName, risky, undefined, liveSegments, marks);
}

/* ── 텍스트 붙여넣기 (음성·마이크가 막힌 화면의 안전 경로) ───────── */

const SPEAKER_ALIASES = {
  '상담자': 'k', '연구자': 'k', '면담자': 'k', '컨설턴트': 'k', 'counselor': 'k', 'clinician': 'k', 'researcher': 'k', 'consultant': 'k',
  '내담자': 'c', '참여자': 'c', '의뢰인': 'c', '대상자': 'c', '학생': 'c', 'client': 'c', 'participant': 'c', 'student': 'c',
  '상대방': 'x', '학부모': 'x', '참석자': 'x', '목격자': 'x', 'parent': 'x', 'other': 'x', 'attendee': 'x',
  '화자': 'u', '미분리': 'u', 'speaker': 'u',
};

function parsePastedTurns(raw) {
  const lines = String(raw || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  return lines.map((line, i) => {
    let rest = line;
    let t = '';
    const time = rest.match(/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*/);
    if (time) { t = time[1]; rest = rest.slice(time[0].length); }
    let sp = 'u';
    const who = rest.match(/^\[?([^\]:：]{1,12})\]?\s*[:：]\s*/);
    if (who) {
      const role = SPEAKER_ALIASES[who[1].trim().toLowerCase()] || SPEAKER_ALIASES[who[1].trim()];
      if (role) { sp = role; rest = rest.slice(who[0].length); }
    }
    return { id: uid('t'), t: t || fmtTime(i * 4), sp, text: rest.trim() };
  }).filter((x) => x.text);
}

function createFromPaste() {
  const lang = state.lang;
  const el = document.getElementById('paste-text');
  const raw = String(el && el.value ? el.value : '').trim();
  if (!raw) {
    toast(L(lang, '붙여넣을 텍스트가 없습니다.', 'There is no text to use.'), 'warn');
    return;
  }
  if (!state.consent) {
    toast(t(lang, 'err.needConsent'), 'warn');
    return;
  }
  const turns = parsePastedTurns(raw);
  if (!turns.length) {
    toast(L(lang, '읽을 수 있는 발화가 없습니다.', 'No readable turns were found.'), 'warn');
    return;
  }
  if (!canProcess()) {
    state.dialog = {
      title: t(lang, 'settings.title'),
      body: t(lang, 'err.noKey'),
      confirm: t(lang, 'nav.settings'),
      cancel: t(lang, 'common.cancel'),
      onOk: () => { state.modal = 'settings'; state.dialog = null; render(); },
    };
    render();
    return;
  }
  const s = blankSession(lang, state.mode);
  s.source = 'paste';
  s.title = L(lang, '붙여넣은 축어록', 'Pasted transcript');
  s.fileLabel = '';
  s.engine = 'paste';
  s.turns = turns;
  s.durationSec = turns.length * 4;
  s.durationMin = Math.max(1, Math.round(s.durationSec / 60));
  s.durationLabel = `${s.durationMin}${L(lang, '분', ' min')}`;
  s.unlabeled = turns.every((x) => x.sp === 'u');
  attachActiveClient(s);
  state.session = s;
  state.sessions = [s, ...state.sessions].slice(0, 12);
  state.view = 'session';
  state.start = 'session';
  state.tab = 'verbatim';
  state.coach = null;
  state.pendingAnalysis = true;
  persist();
  render({ scroll: 'top' });
  if (s.unlabeled) {
    toast(L(lang, '“상담자:”, “내담자:”처럼 화자를 앞에 적으면 다음부터는 자동으로 나눕니다.', 'Put “Counselor:” or “Client:” at the start of a line to label speakers next time.'), 'warn');
  }
  openAudit();
}

/** 받아쓰기 실패로 남은 녹음 — 엔진을 받은 뒤 이어서 다시 시도할 수 있게 이 탭 메모리에만 둡니다. */
let retryAudio = null;
/** 파일 올리기를 누른 뒤 모델을 받는 중이면, 다 받았을 때 파일 화면으로 이어 줍니다. */
let fileAfterEngine = false;

async function processAudio(blob, safeName, risky, resumeState, liveSegments, marks) {
  state.busy = true;
  const onDevice = state.settings.transport === 'instant';
  state.busyLabel = onDevice
    ? L(state.lang, '이 기기에서 글로 바꾸는 중…', 'Turning the audio into text on this device…')
    : L(state.lang, '음성을 글로 바꾸는 중…', 'Turning the audio into text…');
  render({ scroll: 'keep' });

  try {
    const res = await transcribe({
      blob,
      filename: safeName,
      settings: state.settings,
      lang: state.lang,
      resumeState,
      liveSegments,
      onStage: (stage, info) => {
        if (stage === 'chunk' && info) {
          state.busyLabel = L(state.lang, `${info.index + 1}/${info.total} 구간 글로 바꾸는 중…`, `Turning part ${info.index + 1}/${info.total} into text…`);
          render({ scroll: 'keep' });
        }
        if (stage === 'chunk_plan' && info && info.total > 1) {
          state.busyLabel = L(state.lang, `${info.total}개 구간으로 나눠서 글로 바꿉니다…`, `Splitting into ${info.total} parts and turning them into text…`);
          render({ scroll: 'keep' });
        }
        if (stage === 'local_stt') {
          state.busyLabel = L(state.lang, '이 기기에서 음성을 준비하는 중…', 'Preparing the audio on this device…');
          render({ scroll: 'keep' });
        }
        if (stage === 'local_progress' && info) {
          if (info.stage === 'download') {
            const totalMB = info.total ? (info.total / 1048576).toFixed(0) : '';
            const gotMB = typeof info.loaded === 'number' ? (info.loaded / 1048576).toFixed(1) : '';
            const pct = info.pct ? Math.round(info.pct) : 0;
            state.busyLabel = L(state.lang,
              `받아쓰기 파일 준비 중 ${pct}%${gotMB && totalMB ? ` · ${gotMB}/${totalMB}MB` : ''}`,
              `Preparing speech-to-text ${pct}%${gotMB && totalMB ? ` · ${gotMB}/${totalMB}MB` : ''}`);
          } else if (info.stage === 'warm') {
            state.busyLabel = L(state.lang, '받아쓰기 기능을 켜는 중… (처음 한 번만)', 'Starting speech-to-text… (first time only)');
          } else if (info.stage === 'transcribe') {
            state.busyLabel = L(state.lang,
              `이 기기에서 글로 바꾸는 중${info.pct ? ` ${info.pct}%` : '…'}`,
              `Turning the audio into text on this device${info.pct ? ` ${info.pct}%` : '…'}`);
          }
          // 진행률 콜백은 바이트마다 옵니다 — 화면은 400ms 에 한 번만 다시 그립니다.
          const now = Date.now();
          if (!state.__busyPaintAt || now - state.__busyPaintAt > 400) {
            state.__busyPaintAt = now;
            render({ scroll: 'keep' });
          }
        }
        if (stage === 'transcribed') state.busyLabel = L(state.lang, `${info}개 발화 · 개인정보를 확인하세요`, `${info} turns · check for identifiers`);
      },
    });
    // 무음·잡음 파일은 빈 발화만 만들어 빈 회기를 남깁니다. 그럴 때는 회기를 만들지 않고
    // 무엇이 문제였는지와 다음 방법(다른 파일 · 텍스트 붙여넣기)을 알려 줍니다.
    const spoken = (res.segments || []).filter((seg) => (seg.text || '').trim());
    if (!spoken.length) {
      state.busy = false;
      render({ scroll: 'keep' });
      toast(L(state.lang,
        '이 파일에서는 말소리를 찾지 못했습니다(무음이거나 소리만 있는 파일). 다른 파일을 올리거나 ‘텍스트’ 탭에 축어록을 붙여넣어 주세요.',
        'No speech was found in that audio (silent or tone-only). Try another file, or paste the transcript in the Text tab.'), 'warn');
      return;
    }
    const s = blankSession(state.lang, state.mode);
    s.source = 'live';
    s.title = safeName;
    s.fileLabel = safeName;
    s.filenameRedacted = risky;
    s.engine = res.engine;
    s.durationSec = res.durationSec || 0;
    s.chunkCount = res.chunkCount;
    s.unlabeled = !!res.unlabeled;
    s.marks = (marks || []).slice();
    s.durationMin = Math.round((res.durationSec || 0) / 60);
    s.durationLabel = s.durationMin ? `${s.durationMin}${L(state.lang, '분', ' min')}` : '—';
    s.turns = spoken.map((seg) => ({
      id: uid('t'),
      t: fmtTime(seg.start),
      sp: seg.speaker,
      text: seg.text,
      codes: [],
    }));
    s.summary = '';
    attachActiveClient(s);
    state.session = s;
    state.sessions = [s, ...state.sessions].slice(0, 12);
    state.view = 'session';
    state.start = 'session';
    state.tab = 'verbatim';
    state.coach = null;
    state.busy = false;
    state.pendingAnalysis = true;
    // 전사에 쓴 원본 오디오는 이 탭 메모리에만 둡니다(축어록 대조용, 저장 안 함).
    holdAudio(blob, safeName, s.id, res.durationSec || 0);
    persist();
    render({ scroll: 'top' });
    if (s.unlabeled) {
      toast(L(state.lang,
        '화자는 자동으로 나뉘지 않았습니다. 축어록에서 화자 버튼을 눌러 상담자/내담자를 맞춰 주세요.',
        'Speakers were not separated. Tap the speaker label on a turn to mark clinician or client.'), 'warn');
    }
    openAudit();
  } catch (e) {
    state.busy = false;
    render({ scroll: 'keep' });
    if (e && e.code === 'partial' && e.partial) {
      const { done, total, state: resume } = e.partial;
      state.dialog = {
        title: L(state.lang, '일부 구간을 글로 바꾸지 못했어요', 'Some parts could not be turned into text'),
        body: L(state.lang,
          `${done}/${total} 구간까지 완료했습니다. 실패한 구간부터 이어서 다시 시도할 수 있어요.`,
          `${done}/${total} parts are done. You can resume from the part that failed.`),
        confirm: L(state.lang, '이어서 받아쓰기', 'Resume'),
        cancel: t(state.lang, 'common.cancel'),
        onOk: () => {
          state.dialog = null;
          render();
          processAudio(blob, safeName, risky, resume);
        },
      };
      render();
      return;
    }
    const code = e && e.code;
    const instant = state.settings.transport === 'instant' || !state.settings.transport;
    if (instant && ['cdn', 'model', 'local_stt', 'decode'].includes(code)) {
      // 모델을 못 받았을 때 — 녹음은 살아 있고, 바로 할 수 있는 대안을 준다.
      engineFail(code === 'cdn' ? 'cdn' : 'model', e.message);
      retryAudio = { blob, safeName, risky };
      state.dialog = {
        title: L(state.lang, '이 기기에서 글로 바꾸지 못했어요', 'The audio could not be turned into text on this device'),
        body: L(state.lang,
          '녹음은 아직 이 화면에 남아 있어요. 가벼운 파일(42MB)을 받으면 이어서 받아쓸 수 있고, ‘텍스트’ 탭에 축어록을 붙여넣어 일지까지 정리할 수도 있습니다.',
          'The recording is still on this screen. Download the lighter file (42MB) to turn it into text, or paste the transcript in the Text tab to get the full note.'),
        confirm: L(state.lang, '가벼운 파일로 다시', 'Retry with the lighter file'),
        cancel: t(state.lang, 'common.close'),
        onOk: () => {
          state.dialog = null;
          if (!state.settings) state.settings = {};
          state.settings.localSttSize = 'tiny';
          saveSettings(state.settings);
          render();
          processAudio(blob, safeName, risky);
        },
      };
      render();
      return;
    }
    toast(errMessage(e), 'warn');
  }
}

function canProcess() {
  if (state.settings.transport === 'instant') return true;  // 로그인·키 없이
  if (state.settings.transport === 'proxy') return true;
  return hasCredentials(state.settings);
}

function errMessage(e) {
  const lang = state.lang;
  if (e instanceof ApiError || e.code) {
    if (e.code === 'network') return t(lang, 'err.sandbox');
    if (e.code === 'auth') return L(lang, 'API 키가 거부되었습니다. 연결 설정에서 확인하세요.', 'The API key was rejected. Check your connection settings.');
    if (e.code === 'no_key') return L(lang, '선택한 받아쓰기 방식의 키가 없습니다. 연결 설정에서 키를 넣거나 다른 방식을 고르세요.', 'The selected speech-to-text option has no key. Add one in Connection settings or choose another.');
    if (e.code === 'proxy_unavailable') return L(lang, '이 주소는 정적 호스팅이라 서버 프록시를 쓸 수 없습니다. 기본 무료 AI나 이 기기 분석으로 그대로 동작합니다.', 'This is a static host; the server proxy cannot work here. The default free AI and on-device analysis work as usual.');
    if (e.code === 'decode') return e.message || L(lang, '이 녹음을 나누지 못했습니다.', 'This recording could not be split.');
    if (e.code === 'abort') return L(lang, '취소했습니다.', 'Cancelled.');
    if (e.code === 'unavailable') {
      return L(lang,
        '지금은 무료 AI에 연결하지 못해요. 다시 시도하면 이 기기에서 바로 초안을 만듭니다.',
        'The free AI is unreachable right now. Trying again drafts the note on this device.');
    }
    if (e.code === 'input_too_large') {
      return L(lang, '파일이 무료 AI 한도(25MB)를 넘습니다. 파일을 나누거나 ‘텍스트’ 탭에 축어록을 붙여넣어 주세요.', 'The file is over the free AI limit (25 MB). Split it, or paste the transcript in the Text tab.');
    }
    if (e.code === 'empty') return L(lang, '알아들은 말이 없습니다. 다른 파일로 시도해 보세요.', 'No speech was found in the file. Try another file.');
    if (e.code === 'abort') return L(lang, '취소했습니다.', 'Cancelled.');
    if (e.code === 'cdn') {
      return L(lang,
        '받아쓰기 파일을 받지 못했어요(연결이 막힘). 녹음은 이 탭에 그대로 있으니, 가벼운 파일로 다시 시도하거나 ‘텍스트’ 탭에 축어록을 붙여넣어 이어가세요.',
        'The speech-to-text file could not be downloaded (connection blocked). The recording stays in this tab — retry with the lighter file or paste the transcript in the Text tab.');
    }
    if (e.code === 'model' || e.code === 'local_stt') {
      return L(lang,
        `이 기기에서 글로 바꾸지 못했어요: ${e.message} — 가벼운 파일로 다시 시도하거나 ‘텍스트’ 탭에 축어록을 붙여넣어 이어가세요.`,
        `On-device speech-to-text failed: ${e.message} — retry with the lighter file or paste the transcript in the Text tab.`);
    }
    if (e.code === 'stt_failed') {
      return L(lang,
        `글로 바꾸다 실패했어요: ${e.message} — 잠시 뒤 다시 시도하거나, ‘텍스트’ 탭에 축어록을 붙여넣어 주세요.`,
        `Turning the audio into text failed: ${e.message} — try again in a moment, or paste the transcript in the Text tab.`);
    }
    if (e.code === 'chat_failed') {
      return L(lang,
        `정리에 실패했습니다: ${e.message} — 다시 시도하면 이 기기에서 초안을 만듭니다.`,
        `Drafting failed: ${e.message} — trying again drafts it on this device.`);
    }
    return L(lang, `요청에 실패했습니다: ${e.message}`, `Request failed: ${e.message}`);
  }
  return t(lang, 'err.unknown');
}

function fmtTime(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/* ── 임시 오디오 — 메모리에만 ─────────────────────────────── */

/**
 * 전사에 쓴 원본 오디오를 '이 탭의 메모리'에만 둡니다.
 * - localStorage·IndexedDB·서버 어디에도 쓰지 않습니다.
 * - 새 회기 · 다른 회기 열기 · Panic Wipe · 탭 닫기 · '원본 폐기'에서 즉시 revoke 합니다.
 */
const audioHold = { url: '', blob: null, name: '', sessionId: '', duration: 0 };

function holdAudio(blob, name, sessionId, duration) {
  releaseAudio();
  if (!blob || !blob.size) return;
  audioHold.blob = blob;
  audioHold.name = name || '';
  audioHold.sessionId = sessionId || '';
  audioHold.duration = Number(duration) || 0;
  try { audioHold.url = URL.createObjectURL(blob); } catch { audioHold.url = ''; }
  state.audio = audioHold.url
    ? { url: audioHold.url, name: audioHold.name, size: blob.size, sessionId: audioHold.sessionId, duration: audioHold.duration }
    : null;
}

function releaseAudio() {
  if (audioHold.url) {
    try { URL.revokeObjectURL(audioHold.url); } catch { /* ignore */ }
  }
  audioHold.url = '';
  audioHold.blob = null;
  audioHold.name = '';
  audioHold.sessionId = '';
  audioHold.duration = 0;
  state.audio = null;
}

function audioPlaying() {
  const au = document.getElementById('sg-audio');
  return !!(au && !au.paused && !au.ended);
}

function toggleAudio() {
  const au = document.getElementById('sg-audio');
  if (!au) return;
  if (au.paused || au.ended) au.play().catch(() => {});
  else au.pause();
  paintAudio();
}

function paintAudio() {
  const au = document.getElementById('sg-audio');
  const bar = document.getElementById('audiobar');
  if (!au || !bar) return;
  const playing = !au.paused && !au.ended;
  bar.classList.toggle('playing', playing);
  const total = Number.isFinite(au.duration) && au.duration > 0
    ? au.duration
    : (state.audio && state.audio.duration ? state.audio.duration : 0);
  const t = au.currentTime || 0;
  const label = document.getElementById('ab-time');
  if (label) label.textContent = `${fmtTime(t)} / ${total ? fmtTime(total) : '--:--'}`;
  const seek = document.getElementById('ab-seek');
  if (seek && total) {
    const v = Math.round((t / total) * 1000);
    if (document.activeElement !== seek) seek.value = String(v);
  }
}

function bindAudio() {
  const au = document.getElementById('sg-audio');
  if (!au) return;
  au.addEventListener('timeupdate', paintAudio);
  au.addEventListener('loadedmetadata', paintAudio);
  au.addEventListener('play', paintAudio);
  au.addEventListener('pause', paintAudio);
  au.addEventListener('ended', () => { paintAudio(); });
  const seek = document.getElementById('ab-seek');
  if (seek) {
    seek.addEventListener('input', () => {
      const total = Number.isFinite(au.duration) && au.duration > 0
        ? au.duration
        : (state.audio && state.audio.duration ? state.audio.duration : 0);
      if (total) au.currentTime = (Number(seek.value) / 1000) * total;
    });
  }
  paintAudio();
}

/* ── 마이크 녹음 ─────────────────────────────────────────── */

let rec = {
  stream: null, recorder: null, chunks: [], ctx: null, analyser: null, raf: null, timer: null,
  mime: '', speech: null, speechDead: false, speechWatch: null, liveSegments: [], liveInterim: '', liveEnd: 0,
  marks: [],
};

function startRecTimer() {
  clearInterval(rec.timer);
  rec.timer = setInterval(() => {
    if (!state.rec.active || state.rec.paused) return;
    state.rec.seconds += 1;
    state.rec.label = fmtTime(state.rec.seconds);
    const el = document.getElementById('rec-timer');
    if (el) el.textContent = state.rec.label;
    if (state.rec.seconds >= 3 * 3600) stopRecording();
  }, 1000);
}

/** 실시간 받아쓰기를 켭니다. 없거나 끊기면 안내만 하고, 녹음은 계속합니다. */
function startLiveSpeech() {
  const lang = state.lang;
  clearTimeout(rec.speechWatch);
  if (!speechAvailable()) {
    state.sttSpeech = false;
    state.liveNotice = L(lang,
      '이 브라우저는 실시간 받아쓰기를 지원하지 않아요. 녹음은 그대로 되고, 마치면 이 기기에서 글로 바꿉니다.',
      'This browser has no live dictation. Recording still works; the audio is transcribed on this device when you stop.');
    paintLiveNotice();
    return;
  }
  try {
    rec.speech = startSpeechRecognition(lang, {
      onInterim: (text) => {
        rec.liveInterim = text;
        paintLive();
      },
      onFinal: (text, elapsed) => {
        clearTimeout(rec.speechWatch);
        const start = rec.liveEnd;
        rec.liveEnd = Math.max(start + 0.4, elapsed);
        rec.liveSegments.push({ start, end: rec.liveEnd, sp: 'u', text });
        rec.liveInterim = '';
        state.liveNotice = '';
        paintLiveNotice();
        paintLive();
      },
      onError: (code) => {
        rec.speechDead = true;
        state.liveNotice = L(lang,
          '실시간 받아쓰기가 멈췄어요. 녹음은 계속되고, 마치면 이 기기에서 글로 바꿉니다.',
          'Live dictation stopped. Recording continues; the audio will be turned into text on this device when you stop.');
        paintLiveNotice();
      },
    });
  } catch {
    rec.speech = null;
  }
  if (rec.speech) {
    // 8초 동안 한 줄도 못 받아 적으면 '응답 없음'으로 보고 안내합니다(녹음은 계속).
    rec.speechWatch = setTimeout(() => {
      if (!state.rec.active || state.rec.paused || rec.liveSegments.length) return;
      rec.speechDead = true;
      state.liveNotice = L(lang,
        '실시간 받아쓰기가 응답하지 않아요. 녹음은 계속되고, 마치면 이 기기에서 글로 바꿉니다.',
        'Live dictation is not responding. Recording continues; the audio will be turned into text on this device when you stop.');
      paintLiveNotice();
    }, 8000);
  }
  if (!rec.speech) {
    state.sttSpeech = false;
    state.liveNotice = L(lang,
      '실시간 받아쓰기를 시작하지 못했어요. 녹음은 계속되고, 마치면 이 기기에서 글로 바꿉니다.',
      'Live dictation could not start. Recording continues and will be turned into text on this device.');
    paintLiveNotice();
  }
}

function paintLiveNotice() {
  const el = document.getElementById('live-notice');
  if (!el) return;
  el.hidden = !state.liveNotice;
  el.textContent = state.liveNotice || '';
}

async function startRecording() {
  const lang = state.lang;
  if (!state.consent) { toast(t(lang, 'err.needConsent'), 'warn'); return; }
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showMicWarn(t(lang, 'wb.mic.unsupported'));
    return;
  }
  try {
    rec.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    showMicWarn(t(lang, 'wb.mic.denied'));
    return;
  }
  // 권한을 기다리는 사이 화면을 벗어났으면 마이크를 바로 돌려줍니다(켜진 든 남기지 않게).
  if (!recordingScreenActive()) {
    try { rec.stream.getTracks().forEach((tr) => tr.stop()); } catch { /* ignore */ }
    rec.stream = null;
    return;
  }
  rec.chunks = [];
  rec.marks = [];
  rec.liveSegments = [];
  rec.liveInterim = '';
  rec.liveEnd = 0;
  rec.speechDead = false;
  rec.mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : 'audio/mp4';
  try {
    rec.recorder = new MediaRecorder(rec.stream, { mimeType: rec.mime });
  } catch {
    try { rec.recorder = new MediaRecorder(rec.stream); } catch { showMicWarn(t(lang, 'wb.mic.unsupported')); return; }
  }
  rec.recorder.ondataavailable = (e) => { if (e.data && e.data.size) rec.chunks.push(e.data); };
  rec.recorder.onstop = () => {
    const type = rec.mime || 'audio/webm';
    const blob = new Blob(rec.chunks, { type });
    const ext = type.includes('mp4') ? 'm4a' : 'webm';
    stopMeter();
    if (rec.speech) { try { rec.speech.stop(); } catch { /* ignore */ } rec.speech = null; }
    if (rec.stream) rec.stream.getTracks().forEach((tr) => tr.stop());
    rec.stream = null;
    const liveSegments = rec.liveSegments.slice();
    const marks = (rec.marks || []).slice();
    rec.liveSegments = [];
    rec.liveInterim = '';
    state.rec = { active: false, seconds: 0, label: '00:00', paused: false };
    state.liveTranscript = '';
    state.liveNotice = '';
    render();
    if (blob.size > 2000 || liveSegments.length) handleAudio(blob, `recording-${Date.now()}.${ext}`, liveSegments, marks);
    else toast(L(lang, '녹음이 너무 짧습니다.', 'That recording is too short.'), 'warn');
  };
  rec.recorder.start(500);
  state.rec = { active: true, seconds: 0, label: '00:00', paused: false };
  state.liveTranscript = '';
  state.liveNotice = '';
  render();

  // 레벨 미터
  try {
    rec.ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = rec.ctx.createMediaStreamSource(rec.stream);
    rec.analyser = rec.ctx.createAnalyser();
    rec.analyser.fftSize = 1024;
    rec.analyser.smoothingTimeConstant = 0.6;
    src.connect(rec.analyser);
    // 자동재생 정책으로 컨텍스트가 잠들어 있으면 깨웁니다(파형이 평평하게 보이는 원인).
    if (rec.ctx.state === 'suspended') rec.ctx.resume().catch(() => {});
  } catch { rec.analyser = null; }

  startRecTimer();

  // 실시간 받아쓰기 — 녹음과 동시에 돌립니다. 지원하지 않으면 안내 후 기기 전사로 이어집니다.
  startLiveSpeech();
  attachHooks();
}

/** 녹음 일시정지 — 타이머·미터·받아쓰기를 함께 멈춥니다. */
function pauseRecording() {
  const lang = state.lang;
  if (!state.rec.active || state.rec.paused) return;
  if (!rec.recorder || typeof rec.recorder.pause !== 'function') {
    toast(L(lang,
      '이 브라우저는 녹음 일시정지를 지원하지 않아요. 녹음을 마친 뒤 파일로 나눠 주세요.',
      'This browser cannot pause a recording. Stop and split the file instead.'), 'warn');
    return;
  }
  try { rec.recorder.pause(); } catch {
    toast(L(lang, '일시정지를 하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not pause. Try again in a moment.'), 'warn');
    return;
  }
  clearInterval(rec.timer);
  clearTimeout(rec.speechWatch);
  if (rec.raf) cancelAnimationFrame(rec.raf);
  rec.raf = null;
  if (rec.speech) { try { rec.speech.stop(); } catch { /* ignore */ } rec.speech = null; }
  state.rec.paused = true;
  render();
}

/** 녹음 재개 — 멈춘 지점부터 이어서 기록합니다(한 파일로 이어짐). */
function resumeRecording() {
  if (!state.rec.active || !state.rec.paused) return;
  try { rec.recorder.resume(); } catch { return; }
  state.rec.paused = false;
  startRecTimer();
  const canvas = document.getElementById('wave');
  if (canvas && rec.analyser) drawWave(canvas);
  if (!rec.speechDead) startLiveSpeech();
  render();
}

/** 녹음 중 실시간 축어록을 캔버스 옆에 그립니다(전체 렌더 없이). */
function paintLive() {
  const box = document.getElementById('live-transcript');
  if (!box) return;
  const finals = rec.liveSegments.slice(-6)
    .map((s) => `<span class="lt-final">${escapeText(s.text)}</span>`)
    .join('');
  const interim = rec.liveInterim
    ? `<span class="lt-interim">${escapeText(rec.liveInterim)}<span class="lt-caret" aria-hidden="true"></span></span>`
    : '';
  state.liveTranscript = rec.liveSegments.map((s) => s.text).join(' ') + (rec.liveInterim ? ` ${rec.liveInterim}` : '');
  box.innerHTML = finals || interim
    ? `${finals}${interim}`
    : `<span class="lt-empty">${escapeText(L(state.lang, '말씀하시면 여기에 바로 받아 적습니다.', 'Speak and the words appear here.'))}</span>`;
  box.scrollTop = box.scrollHeight;
}

function escapeText(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function stopRecording() {
  clearInterval(rec.timer);
  clearTimeout(rec.speechWatch);
  // 받아쓰기의 마지막 결과가 도착할 시간을 잠깐 줍니다(그 뒤 녹음 파일을 닫음).
  const hadSpeech = !!rec.speech && !state.rec.paused;
  if (rec.speech) { try { rec.speech.stop(); } catch { /* ignore */ } rec.speech = null; }
  const finish = () => {
    if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop();
    else stopMeter();
  };
  if (hadSpeech) setTimeout(finish, 450);
  else finish();
}

/** 녹음 중 ‘중요 순간’ 표시 — 전체를 다시 그리지 않고 숫자만 올려 녹음이 끊기지 않게 합니다. */
function addMark() {
  if (!state.rec || !state.rec.active) return;
  const sec = state.rec.seconds || 0;
  rec.marks = rec.marks || [];
  const last = rec.marks[rec.marks.length - 1];
  if (last && sec - last.t < 2) return;   // 연타로 같은 지점이 쌓이지 않게
  rec.marks.push({ id: uid('m'), t: sec, label: fmtTime(sec) });
  const n = document.getElementById('rec-mark-n');
  if (n) n.textContent = String(rec.marks.length);
  toast(L(state.lang, `${fmtTime(sec)} — 중요한 순간으로 표시했습니다. 마치면 이 지점으로 바로 갈 수 있어요.`,
    `${fmtTime(sec)} marked. You can jump back to it after the session.`), 'ok');
}

/** 표시해 둔 순간 → 가장 가까운 발화로 이동. */
function jumpToMark(id) {
  const s = state.session;
  if (!s) return;
  const mk = (s.marks || []).find((x) => x.id === id);
  if (!mk) return;
  const target = Number(mk.t) || 0;
  const turns = s.turns || [];
  const toSec = (label) => {
    const m = String(label || '').match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (!m) return 0;
    return m[3] ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : Number(m[1]) * 60 + Number(m[2]);
  };
  let best = null;
  let bestGap = Infinity;
  turns.forEach((t) => {
    const gap = Math.abs(toSec(t.t) - target);
    if (gap < bestGap) { bestGap = gap; best = t; }
  });
  if (!best) return;
  const el = document.querySelector(`[data-turn="${best.id}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

function removeMark(id) {
  const s = state.session;
  if (!s) return;
  s.marks = (s.marks || []).filter((x) => x.id !== id);
  persist();
  render({ scroll: 'keep' });
}

/** 녹음 취소 — 확인 후 지금까지의 오디오를 버립니다(저장·전사 없음). */
function cancelRecording() {
  const lang = state.lang;
  if (!state.rec || !state.rec.active) return;
  confirmDialog({
    title: L(lang, '녹음을 취소할까요?', 'Discard this recording?'),
    body: L(lang, '지금까지 녹음한 내용을 버리고 처음으로 돌아갑니다. 저장되거나 글로 바뀌지 않아요.',
      'The audio recorded so far is discarded and nothing is saved or turned into text.'),
    confirm: L(lang, '버리고 그만두기', 'Discard'),
    cancel: L(lang, '계속 녹음', 'Keep recording'),
    danger: true,
    rec: true,
    onOk: discardRecording,
  });
}

function discardRecording() {
  const lang = state.lang;
  clearInterval(rec.timer);
  clearTimeout(rec.speechWatch);
  if (rec.recorder && rec.recorder.state !== 'inactive') {
    try { rec.recorder.onstop = null; rec.recorder.stop(); } catch { /* ignore */ }
  }
  if (rec.speech) { try { rec.speech.stop(); } catch { /* ignore */ } rec.speech = null; }
  if (rec.stream) rec.stream.getTracks().forEach((tr) => tr.stop());
  rec.stream = null;
  rec.chunks = [];
  rec.marks = [];
  rec.liveSegments = [];
  rec.liveInterim = '';
  stopMeter();
  state.rec = { active: false, seconds: 0, label: '00:00', paused: false };
  state.liveTranscript = '';
  state.liveNotice = '';
  state.dialog = null;
  state.modal = null;
  render({ scroll: 'keep' });
  toast(L(lang, '녹음을 취소했습니다. 저장된 내용은 없습니다.', 'Recording cancelled — nothing was saved.'), 'ok');
}

function stopMeter() {
  clearInterval(rec.timer);
  if (rec.raf) cancelAnimationFrame(rec.raf);
  rec.raf = null;
  if (rec.ctx) { try { rec.ctx.close(); } catch { /* ignore */ } rec.ctx = null; }
  rec.analyser = null;
}

/* ── 녹음 화면을 벗어남 — 마이크를 즉시 끄고 녹음은 살려 둡니다 ──────────
 * 녹음은 '녹음 화면'(녹음 탭·모달 없음)에서만 켜져 있어야 합니다.
 * 홈·파일·텍스트·내담자·다른 회기·설정 모달로 옮기거나 탭·앱이 백그라운드로 내려가면
 * 곷바로 멈추고 마이크 트랙·오디오 컨텍스트를 해제합니다. 그때까지의 음성은 이 탭의
 * 메모리에만 남겨 두어(home·녹음 탭의 '마저 정리하기') 전사·저장이 날아가지 않습니다.
 */
let pendingRec = null;   // { blob, name, liveSegments, marks, seconds } — 메모리에만

/** 지금 화면이 녹음 화면인가 — 녹음이 켜져 있어도 되는 유일한 자리 */
function recordingScreenActive() {
  return state.view === 'work' && state.start === 'input' && state.inputTab === 'mic'
    && !state.modal
    && !(state.dialog && !state.dialog.rec);
}

/** render() 마다 불립니다. 녹음 중에 화면을 벗어났으면 거기서 멈춥니다. */
function enforceRecordingScope() {
  if (!state.rec || !state.rec.active) return false;
  if (recordingScreenActive()) return false;
  return haltRecording('leave');
}

/**
 * 녹음을 멈추고 마이크를 끕니다(전사·저장은 하지 않음).
 * @param {'leave'|'background'} why 화면을 옮겼는지, 앱·탭이 백그라운드로 갔는지
 */
function haltRecording(why) {
  if (!state.rec || !state.rec.active) return false;
  const lang = state.lang;
  const seconds = state.rec.seconds || 0;
  const label = state.rec.label || fmtTime(seconds);
  const liveSegments = rec.liveSegments.slice();
  const marks = (rec.marks || []).slice();
  const whyText = why === 'background'
    ? L(lang, '탭을 벗어나 멈췄어요', 'stopped when the tab went to the background')
    : L(lang, '다른 화면으로 옮겨 멈췄어요', 'stopped when you moved to another screen');

  // 타이머·레벨 미터·받아쓰기를 먼저 끕니다(인디케이터가 더 돌지 않게).
  clearInterval(rec.timer);
  rec.timer = null;
  clearTimeout(rec.speechWatch);
  if (rec.speech) { try { rec.speech.stop(); } catch { /* ignore */ } rec.speech = null; }

  const rc = rec.recorder;
  if (rc && rc.state !== 'inactive') {
    // 마지막 조각까지 받은 뒤 메모리에만 담습니다 — 이어서 정리할 수 있게.
    rc.onstop = () => {
      const type = rec.mime || 'audio/webm';
      const chunks = rec.chunks.slice();
      rec.chunks = [];
      const blob = new Blob(chunks, { type });
      const ext = type.includes('mp4') ? 'm4a' : 'webm';
      stopMeter();
      if (blob.size > 2000) {
        pendingRec = { blob, name: `recording-${Date.now()}.${ext}`, liveSegments, marks, seconds };
        state.pendingRec = { label, why: whyText, at: Date.now() };
      } else {
        pendingRec = null;
        state.pendingRec = null;
      }
      render({ scroll: 'keep' });
      toast(state.pendingRec
        ? L(lang,
          `녹음을 멈췄어요(${label}). 지금까지 한 말은 이 탭에만 남겨 두었습니다 — ‘마저 정리하기’를 누르면 축어록을 만듭니다.`,
          `Recording stopped (${label}). What was captured stays in this tab only — press “Finish it” to make the verbatim.`)
        : L(lang, '녹음이 너무 짧아 남기지 않았어요.', 'That recording was too short to keep.'),
        state.pendingRec ? 'ok' : 'warn');
    };
    try { rc.stop(); } catch { /* ignore */ }
  }

  // 마이크 해제 — 트랙을 멈추고 오디오 컨텍스트를 닫습니다.
  if (rec.stream) { try { rec.stream.getTracks().forEach((tr) => tr.stop()); } catch { /* ignore */ } }
  rec.stream = null;
  rec.liveSegments = [];
  rec.liveInterim = '';
  rec.marks = [];
  stopMeter();
  state.rec = { active: false, seconds: 0, label: '00:00', paused: false };
  state.liveTranscript = '';
  state.liveNotice = '';
  return true;
}

/** '마저 정리하기' — 화면을 뚜난 뒤 남겨 둔 녹음을 이어서 전사합니다. */
function resumePendingRecording() {
  const p = pendingRec;
  if (!p) {
    state.pendingRec = null;
    render({ scroll: 'keep' });
    return;
  }
  pendingRec = null;
  state.pendingRec = null;
  state.consent = true;
  render({ scroll: 'keep' });
  handleAudio(p.blob, p.name, p.liveSegments, p.marks);
}

/** '버리기' — 남겨 둔 녹음을 메모리에서 지웁니다(저장·전송 없음). */
function dropPendingRecording() {
  const lang = state.lang;
  if (!pendingRec && !state.pendingRec) return;
  confirmDialog({
    title: L(lang, '이 녹음을 버릴까요?', 'Discard this recording?'),
    body: L(lang, '화면을 떠나며 멸춰 둔 녹음입니다. 버리면 글로 바꾸지 않고 메모리에서 지웝니다.',
      'This is the recording that stopped when you left the screen. Discarding removes it from memory without turning it into text.'),
    confirm: L(lang, '버리기', 'Discard'),
    cancel: t(lang, 'common.cancel'),
    danger: true,
    onOk: () => {
      pendingRec = null;
      state.pendingRec = null;
      state.dialog = null;
      state.modal = null;
      render({ scroll: 'keep' });
      toast(L(lang, '녹음을 버렸습니다. 저장된 내용은 없습니다.', 'Recording discarded — nothing was saved.'), 'ok');
    },
  });
}

let waveBuf = null;
let waveBars = [];
let waveLast = 0;
let waveRms = 0;

/** 실제 마이크 레벨(AnalyserNode)로 움직이는 파형 — 가짜 애니메이션이 아닙니다. */
function drawWave(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const bars = 56;
  if (!waveBuf || waveBuf.length !== (rec.analyser ? rec.analyser.fftSize : 1024)) {
    waveBuf = new Uint8Array(rec.analyser ? rec.analyser.fftSize : 1024);
  }
  if (waveBars.length !== bars) waveBars = new Array(bars).fill(0);

  const color = getComputedStyle(document.body).getPropertyValue('--wave').trim() || '#BC4830';
  const mid = h / 2;

  const paint = (now) => {
    // 60fps 화면에서도 30fps 면 충분히 부드럽고, 배터리·발열 부담을 줄입니다.
    if (now - waveLast < 33) {
      if (state.rec.active) rec.raf = requestAnimationFrame(paint);
      return;
    }
    waveLast = now;

    let level = 0;
    if (rec.ctx && rec.ctx.state === 'suspended') rec.ctx.resume().catch(() => {});
    if (rec.analyser) {
      rec.analyser.getByteTimeDomainData(waveBuf);
      let sum = 0;
      let peak = 0;
      for (let i = 0; i < waveBuf.length; i += 1) {
        const v = (waveBuf[i] - 128) / 128;
        sum += v * v;
        const a = Math.abs(v);
        if (a > peak) peak = a;
      }
      level = Math.min(1, Math.sqrt(sum / waveBuf.length) * 5.2 + peak * 0.55);
    }
    // 일시정지·무음일 때는 서서히 잦아들게(딱 멈추면 고장처럼 보입니다).
    const target = state.rec.paused ? 0 : level;
    waveRms = waveRms + (target - waveRms) * (target > waveRms ? 0.55 : 0.12);
    waveBars.push(Math.max(0.02, waveRms));
    waveBars.shift();

    ctx.clearRect(0, 0, w, h);
    const bw = w / bars;
    ctx.fillStyle = color;
    for (let i = 0; i < bars; i += 1) {
      const v = waveBars[i];
      // 작은 소리도 보이도록 제곱근 곡선으로 살짝 끌어올립니다.
      const bh = Math.max(3, Math.pow(v, 0.72) * (h - 18));
      const x = i * bw + bw * 0.22;
      const fade = 0.25 + (i / bars) * 0.75;
      ctx.globalAlpha = fade * (state.rec.paused ? 0.35 : 1);
      const r = Math.min(bw * 0.28, 3);
      const y = mid - bh / 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y, bw * 0.56, bh, r);
      else ctx.rect(x, y, bw * 0.56, bh);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    canvas.dataset.level = waveRms.toFixed(3);
    // 중앙 기준선
    ctx.globalAlpha = 0.18;
    ctx.fillRect(0, mid - 0.5, w, 1);
    ctx.globalAlpha = 1;

    if (state.rec.active) rec.raf = requestAnimationFrame(paint);
  };
  paint(performance.now());
}

function showMicWarn(msg) {
  const el = document.getElementById('mic-warn');
  if (el) { el.hidden = false; el.textContent = msg; }
  else toast(msg, 'warn');
}

/* ── 전송 전 점검 ────────────────────────────────────────── */

function openAudit() {
  if (!state.session) return;
  const a = auditTexts(state.masker, allTexts(state.session));
  state.audit = { stats: a, leaks: a.leaks };
  state.auditReveal = false;
  state.modal = 'audit';
  render();
}

async function runAnalysis() {
  const lang = state.lang;
  const s = state.session;
  if (!s) return;
  const mode = s.mode || state.mode;
  state.modal = null;
  state.pendingAnalysis = false;
  const instant = state.settings.transport === 'instant' || !state.settings.transport;
  state.busy = true;
  state.busyLabel = instant
    ? L(lang, '무료 AI로 분석하는 중… (응답이 없으면 이 기기에서 초안을 만듭니다)', 'Drafting with the free AI… (if it does not answer, the draft is made on this device)')
    : L(lang, '마스킹된 발화로 분석하는 중…', 'Analyzing the redacted turns…');
  render();

  try {
    const cont = mode === 'counseling' && featureAllowed('continuity')
      ? (state.continuity || continuityContext(s, state.sessions, { lang: s.lang || lang }))
      : null;
    const data = await analyze({
      mode,
      turns: s.turns,
      session: s,
      settings: state.settings,
      lang: s.lang || lang,
      format: state.noteFormat,
      maskText: (x) => state.masker.maskText(x),
      history: cont && cont.has ? cont : null,
      historyText: cont && cont.has ? state.masker.maskText(continuityPrompt(cont, s.lang || lang)) : '',
    });
    if (mode === 'research') mergeResearch(s, data);
    else if (mode === 'legal' || mode === 'hr' || mode === 'edu') mergeStructured(s, data);
    else mergeAnalysis(s, data);
    const engine = data.__engine
      || (state.settings.transport === 'instant' ? 'pollinations' : 'model');
    const retryAfter = Number(data.__retryAfter) || 0;
    state.cooldownUntil = retryAfter ? Date.now() + retryAfter * 1000 : 0;
    s.analysis = {
      done: true,
      source: state.settings.transport === 'instant' ? 'free' : 'model',
      engine,
      fallback: engine === 'local',
      reason: data.__reason || '',
      cooldownUntil: state.cooldownUntil,
    };
    if (state.settings.transport === 'proxy') markRun();   // 무료 베타: 서버 키로 한 번 돌았습니다
    state.busy = false;
    persist();
    render({ scroll: 'top' });
    if (engine === 'local') {
      const wait = Math.max(0, Math.ceil((state.cooldownUntil - Date.now()) / 1000));
      const mini = !!(typeof window !== 'undefined' && window.__SG_MINI__);
      toast(mini
        ? L(lang,
          '이 화면에서는 기기 내 기본 분석으로 정리했어요. 폰 브라우저에서 열면 무료 AI 초안으로도 만들 수 있어요.',
          'This screen used the built-in on-device analysis. In your phone browser the free AI can draft it instead.')
        : wait > 0
          ? L(lang,
            `무료 AI 한도(45초에 1회)에 걸려 이번 초안은 이 기기에서 만들었습니다. ${wait}초 뒤 ‘다시 분석’을 누르면 AI 초안으로 바꿀 수 있어요.`,
            `The free AI is limited to one reply every 45 seconds, so this draft was made on this device. In ${wait}s you can tap Re-analyze for the AI draft.`)
          : L(lang,
            '무료 AI가 응답하지 않아 이 기기에서 초안을 만들었습니다. 내용을 확인하고 고쳐 주세요.',
            'The free AI did not answer, so the draft was made on this device. Review and edit it.'), 'ok');
    } else {
      toast(modeToast(lang, mode), 'ok');
    }
  } catch (e) {
    // 오류 원인을 콘솔에 남깁니다(화면에는 친절한 한 줄만).
    if (typeof console !== 'undefined' && console.error) console.error('[sogon] analysis failed', e);
    state.busy = false;
    render();
    toast(errMessage(e), 'warn');
  }
}

function modeToast(lang, mode) {
  if (mode === 'research') return L(lang, '코딩·테마·탐침 질문을 만들었습니다.', 'Codes, themes and probing questions are ready.');
  if (mode === 'legal') return L(lang, '사건 요지·쟁점·증거 체크리스트를 만들었습니다.', 'Case brief, issues and evidence checklist are ready.');
  if (mode === 'hr') return L(lang, '사실 타임라인과 조서 초안을 만들었습니다.', 'Fact timeline and statement draft are ready.');
  if (mode === 'edu') return L(lang, '강약점 진단과 학부모 안내문·커리큘럼을 만들었습니다.', 'Diagnosis, parent note and curriculum are ready.');
  return L(lang, '일지와 사례개념화를 만들었습니다.', 'Progress note and conceptualization are ready.');
}

/* ── 연구 모드 병합 ─────────────────────────────────────── */

function turnTime(s, i) {
  const turn = (s.turns || [])[Number(i)];
  return turn ? turn.t || '' : '';
}

function mergeResearch(s, data) {
  const themes = (data.themes || []).slice(0, 5).map((t) => ({
    title: t.title || '',
    definition: t.definition || '',
    codes: Array.isArray(t.codes) ? t.codes.map(String).slice(0, 8) : [],
    quotes: (Array.isArray(t.quotes) ? t.quotes : []).slice(0, 6).map((q) => ({
      i: Number(q.i) || 0,
      text: String(q.text || ''),
      t: turnTime(s, q.i),
    })),
  }));
  const probeItems = (data.probes || []).slice(0, 8).map((p) => ({
    text: String(p.text || ''),
    why: String(p.why || ''),
    theme: String(p.theme || ''),
  }));
  s.research = normalizeResearch({
    summary: data.summary,
    profile: data.profile,
    themes,
    categories: data.categories,
    probes: probeItems,
  });
  (data.coding || []).forEach((c) => {
    const turn = (s.turns || [])[Number(c.i)];
    if (turn && Array.isArray(c.codes)) turn.codes = c.codes.map((x) => String(x)).filter(Boolean).slice(0, 4);
  });
  state.probes = null;
}

function mergeStructured(s, data) {
  s.structured = normalizeStructured(data);
  s.structured.issues = (data.issues || []).map((x) => ({ id: uid('n'), text: String(x && x.text != null ? x.text : x || ''), kind: String((x && x.kind) || '') }));
  s.summary = data.summary || s.summary;
}

/* ── 탐침 질문 다시 만들기 ───────────────────────────────── */

async function askProbes(text) {
  const s = state.session;
  if (!s || !s.research) return;
  const lang = s.lang || state.lang;
  const focus = String(text || '').trim();
  state.probes = { ...(state.probes || {}), loading: true, error: '', focus };
  render();
  try {
    if (state.link === 'live' && canProcess()) {
      const res = await probeSuggest({
        turns: s.turns,
        session: s,
        settings: state.settings,
        lang,
        focus,
        themes: s.research.themes,
        maskText: (x) => state.masker.maskText(x),
      });
      s.research.probes = (res.probes || []).slice(0, 8).map((p) => ({ id: uid('pr'), text: String(p.text || ''), why: String(p.why || ''), theme: String(p.theme || '') }));
      state.probes = { ...state.probes, loading: false, source: 'live' };
    } else {
      s.research.probes = localProbes(s.research, lang, focus);
      state.probes = { ...state.probes, loading: false, source: 'local' };
    }
    persist();
    render();
  } catch (e) {
    state.probes = { ...state.probes, loading: false, error: errMessage(e) };
    render();
  }
}

/** 연결 전·샘플 모드에서 쓰는 탐침 질문 초안 — 테마에서 기계적으로 만듭니다. */
function localProbes(r, lang, focus) {
  const out = (r.probes || []).map((p) => ({ ...p }));
  const themes = (r.themes || []).slice(0, 3);
  themes.forEach((th) => {
    out.push({
      id: uid('pr'),
      text: L(lang,
        `‘${th.title}’이 처음 시작된 때를 조금 더 듣고 싶어요. 그 무렵 하루는 어땠나요?`,
        `I’d like to hear more about when “${th.title}” first began. What were your days like around then?`),
      why: L(lang, '테마의 시작 조건과 맥락을 확인합니다.', 'Checks the conditions and context where the theme began.'),
      theme: th.title,
    });
  });
  if (focus) {
    out.push({
      id: uid('pr'),
      text: L(lang, `${focus} — 그 상황을 구체적인 한 장면으로 말해 주시겠어요?`, `${focus} — could you give me one concrete scene of that?`),
      why: L(lang, '연구자가 적은 초점을 장면으로 구체화합니다.', 'Turns the researcher’s focus into a concrete scene.'),
      theme: focus,
    });
  }
  return out;
}

function toItems(list) {
  return (list || [])
    .map((x) => (typeof x === 'string' ? { id: uid('n'), text: x } : { id: uid('n'), text: x && x.text != null ? String(x.text) : '' }))
    .filter((x) => x.text.trim());
}

function mergeAnalysis(s, data) {
  const n = data.note || {};
  s.note = {
    headline: n.headline || s.note.headline || '',
    chief: n.chief || n.chiefComplaint || '',
    focus: n.focus || '',
    s: toItems(n.s),
    o: toItems(n.o),
    a: toItems(n.a),
    p: toItems(n.p),
    response: toItems(n.response),
    emotions: (n.emotions || []).map((e) => ({ id: uid('e'), label: e.label || '', intensity: Number(e.intensity) || 5, note: e.note || '' })),
    interventions: (n.interventions || []).map((e) => ({ id: uid('x'), t: e.t || '', name: e.name || '', note: e.note || '' })),
    risk: n.risk || '',
    next: toItems(n.next),
    consentNote: n.consentNote || '',
  };
  const c = data.concept || {};
  s.concept = {
    headline: c.headline || '',
    sections: (c.sections || []).map((sec) => ({ id: uid('c'), title: sec.title || '', items: toItems(sec.items), hypothesis: !!sec.hypothesis, caution: !!sec.caution })),
    questions: toItems(c.questions),
  };
  s.summary = s.note.focus || s.summary;
  (data.techniques || []).forEach((tag) => {
    const turn = s.turns[Number(tag.i)];
    if (turn && tag.technique) turn.tech = tag.technique;
  });
}

/* ── 도입 · 제휴 문의 ───────────────────────────────────── */

/** 새 탭으로 엽니다. window.open 에 noopener 를 주면 null 이 돌아와 현재 창이 이동하므로 앵커를 씁니다. */
function openExternal(url) {
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function readInquiry() {
  const g = (id) => document.getElementById(id);
  const c = state.contact || {};
  return {
    type: c.type || 'pilot',
    org: (g('inq-org')?.value || '').trim(),
    scale: (g('inq-scale')?.value || '').trim(),
    contact: (g('inq-contact')?.value || '').trim(),
    body: (g('inq-body')?.value || '').trim(),
  };
}

function contactStatus(message, kind = 'ok') {
  state.contact = { ...(state.contact || {}), status: message, statusKind: kind };
  render();
}

async function contactAction(verb) {
  const lang = state.lang;
  if (verb.startsWith('type:')) {
    // 유형을 바꿔도 적던 내용이 사라지지 않게, 먼저 입력칸을 읽어 둡니다.
    const typed = readInquiry();
    state.contact = { ...(state.contact || {}), ...typed, type: verb.slice(5), status: '', statusKind: '' };
    render();
    return;
  }
  const inquiry = readInquiry();
  if (!inquiry.body && !inquiry.org && !inquiry.contact) {
    contactStatus(L(lang, '내용이나 연락처를 한 줄이라도 적어 주세요.', 'Add at least a line of message or a contact.'), 'bad');
    return;
  }
  state.contact = { ...(state.contact || {}), ...inquiry };

  if (verb === 'send') {
    const endpoint = state.settings.contactFormUrl || '';
    if (!endpoint) {
      // 폼 서버가 없으면 이메일로 여는 것이 실제 전달 경로입니다.
      await contactMail(inquiry, lang);
      return;
    }
    contactStatus(L(lang, '보내는 중…', 'Sending…'), 'ok');
    const res = await sendToForm(endpoint, inquiry, lang);
    contactStatus(res.ok
      ? L(lang, '문의를 보냈습니다. 회신까지 조금 기다려 주세요.', 'Inquiry sent. We will reply soon.')
      : L(lang, `전송하지 못했습니다(${res.code}). 내용을 복사해 이메일이나 이슈로 보내 주세요.`, `Could not send (${res.code}). Copy the text and use email or an issue.`), res.ok ? 'ok' : 'bad');
    return;
  }

  if (verb === 'copy') {
    const text = buildInquiry(inquiry, lang);
    const ok = await copyText(text);
    if (!ok) {
      state.copyPayload = text;
      state.modal = 'copy';
      render();
      return;
    }
    contactStatus(L(lang, '내용을 복사했습니다.', 'Copied.'), 'ok');
    return;
  }

  if (verb === 'github') {
    openExternal(issueUrl(inquiry, lang));
    contactStatus(L(lang, 'GitHub 이슈 작성 화면을 새 탭으로 열었습니다. 공개 게시이니 연락처는 복사한 내용으로 따로 보내 주세요.', 'Opened a GitHub issue draft in a new tab. It is public, so send contact details separately.'), 'ok');
    return;
  }

  if (verb === 'mail') {
    await contactMail(inquiry, lang);
    return;
  }
}

/** 문의를 메일 앱으로 엽니다. 메일 앱이 없을 수 있으니 같은 내용을 클립보드에도 넣어 둡니다. */
async function contactMail(inquiry, lang) {
  const email = state.settings.operatorEmail || OPERATOR_EMAIL;
  const url = mailtoUrl(inquiry, lang, email);
  if (!url) {
    contactStatus(L(lang, '보낼 이메일 주소가 없습니다. 내용을 복사해 보내 주세요.', 'No email address is configured. Copy the text and send it.'), 'bad');
    return;
  }
  const copied = await copyText(buildInquiry(inquiry, lang)).catch(() => false);
  openExternal(url);
  contactStatus(L(lang,
    `메일 앱으로 문의를 열었습니다. 열리지 않으면 ‘복사’${copied ? '(이미 복사됨)' : ''}한 내용을 ${email} 로 보내 주세요.`,
    `Opened your mail app with the inquiry. If nothing opened, send the copied text to ${email}.`), 'ok');
}

/* ── 내보내기 ────────────────────────────────────────────── */

function exportAs(kind) {
  const s = state.session;
  if (!s) return;
  const lang = state.lang;
  const mode = s.mode || state.mode;
  const mask = (x) => state.masker.maskText(x);
  const opts = { lang, mask, format: state.noteFormat, numbering: state.numbering, scope: 'all', mode };
  const part = L(lang, '전체', 'all');
  const md = () => (mode === 'research' ? toResearchMarkdown(s, opts) : mode === 'counseling' ? toMarkdown(s, opts) : toStructuredMarkdown(s, opts));

  // 내려받은 파일 이름을 그대로 알려 줘, 어디서 열면 되는지 헤매지 않게 합니다.
  const saved = (name) => toast(L(lang, `${name} 내려받았습니다 · 다운로드 폴더에서 열어 보세요`, `${name} downloaded · open it from your Downloads`), 'ok');

  if (kind === 'md') {
    const name = `${fileName(s, part, lang)}.md`;
    downloadFile(name, md(), 'text/markdown;charset=utf-8');
    saved(name);
  } else if (kind === 'txt') {
    const name = `${fileName(s, part, lang)}.txt`;
    downloadFile(name, toText(s, { ...opts, markdown: md() }), 'text/plain;charset=utf-8');
    saved(name);
  } else if (kind === 'doc') {
    const name = `${fileName(s, part, lang)}.doc`;
    downloadFile(name, toWordHTML(s, { ...opts, markdown: md() }), 'application/msword;charset=utf-8');
    saved(name);
  } else if (kind === 'csv') {
    const csv = mode === 'research' ? toCodingCSV(s, { lang, mask }) : toStructuredCSV(s, { lang, mask, mode });
    const name = `${fileName(s, mode === 'research' ? L(lang, '코딩표', 'codebook') : L(lang, '표', 'table'), lang)}.csv`;
    downloadFile(name, csv, 'text/csv;charset=utf-8');
    saved(name);
  } else if (kind === 'supdoc') {
    // 수퍼비전 제출 양식 — 학회·수퍼바이저에게 그대로 내는 한 장(Word)
    const numbering = buildNumbering(s, lang);
    const markdown = toSupervisionMarkdown(s, { lang, mask, numbering, stats: state.maskStats });
    const name = `${fileName(s, L(lang, '수퍼비전', 'supervision'), lang)}.doc`;
    downloadFile(name, toWordHTML(s, { markdown }), 'application/msword;charset=utf-8');
    saved(name);
  } else if (kind === 'packdoc') {
    // 수퍼비전 풀패키지 — 회기 정보·이전 회기 맥락·상담일지·사례개념화·축어록·가림 내역
    const numbering = buildNumbering(s, lang);
    const markdown = toSupervisionPackageMarkdown(s, {
      lang, mask, numbering, stats: state.maskStats,
      continuity: state.continuity, redaction: state.redaction || [],
    });
    const name = `${fileName(s, L(lang, '수퍼비전-풀패키지', 'supervision-package'), lang)}.doc`;
    downloadFile(name, toWordHTML(s, { markdown }), 'application/msword;charset=utf-8');
    saved(name);
  } else if (kind === 'json') {
    const name = `${fileName(s, L(lang, '데이터', 'data'), lang)}.json`;
    downloadFile(name, toJSON(s, { lang, mask }), 'application/json;charset=utf-8');
    saved(name);
  } else if (kind === 'copy') {
    const text = toText(s, { ...opts, markdown: md() });
    copyText(text).then((ok) => {
      if (ok) { toast(t(lang, 'toast.copied'), 'ok'); return; }
      state.copyPayload = text;
      state.modal = 'copy';
      render();
    });
  }
}

function doPrint(kind = '') {
  state.modal = null;
  state.supDoc = kind === 'sup' || kind === 'pkg' ? kind : '';
  render();
  setTimeout(() => {
    try { window.print(); } catch { toast(t(state.lang, 'exp.printHint'), 'warn'); }
  }, 80);
}

/** 인쇄가 끝나면(또는 취소되면) 다음 인쇄는 원래 문서로 돌아갑니다. */
if (typeof window !== 'undefined') {
  window.addEventListener('afterprint', () => {
    if (!state.supDoc) return;
    state.supDoc = '';
    render({ scroll: 'keep' });
  });
}

/* ── 수퍼비전 제출 양식 ─────────────────────────────────── */

/** 유료 기능이 잠겨 있으면 요금제 안내로 보냅니다(베타에서는 항상 열려 있음). */
function needPro(key) {
  if (featureOpen(key)) return true;
  const name = (PRO_FEATURES[key] || {})[state.lang] || '';
  toast(L(state.lang, `${name}은(는) 유료 플랜에서 열립니다.`, `${name} opens on a paid plan.`), 'info');
  state.modal = 'pricing';
  render();
  return false;
}

function saveSupForm() {
  const s = state.session;
  if (!s) return;
  const val = (id) => (document.getElementById(id)?.value || '').trim();
  const sup = {
    ...ensureSup(s),
    supervisor: val('sup-supervisor'),
    program: val('sup-program'),
    approach: val('sup-approach'),
    goal: val('sup-goal'),
    focus: val('sup-focus'),
    submittedAt: val('sup-date'),
    scope: document.getElementById('sup-scope')?.value === 'excerpt' ? 'excerpt' : 'full',
    from: val('sup-from'),
    to: val('sup-to'),
    consent: !!document.getElementById('sup-consent')?.checked,
    memo: (document.getElementById('sup-memo')?.value || '').trim(),
    questions: [0, 1, 2].map((i) => val(`sup-q${i}`)).filter(Boolean),
  };
  s.sup = sup;
  // 발화별 개입 의도·메모
  document.querySelectorAll('[data-sup-turn]').forEach((el) => {
    const turn = (s.turns || []).find((t) => t.id === el.dataset.supTurn);
    if (!turn) return;
    const v = String(el.value || '').trim();
    if (el.dataset.supField === 'intent') turn.intent = v;
    if (el.dataset.supField === 'nv') turn.nv = v;
    if (el.dataset.supField === 'sup') turn.sup = v;
  });
  persist();
  state.modal = null;
  render();
  toast(L(state.lang, '수퍼비전 정보를 저장했습니다. 내보내기에서 제출 양식을 열어 확인하세요.', 'Saved. Open the submission form from Export to check it.'), 'ok');
}

/* ── 인라인 편집 ─────────────────────────────────────────── */

function maskedFor(text, masked) {
  const res = state.masker ? state.masker.apply(text) : { segments: [{ text, rule: null }] };
  return renderMaskedHTML(res.segments, masked);
}

const PENCIL_SVG = '<svg class="ic xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" /><path d="m15 5 4 4" /></svg>';
const CHECK_SVG = '<svg class="ic xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>';

/**
 * 수정 시작 — 본문 탭이 아니라 연필 버튼을 눌렀을 때만 부릅니다.
 * 스크롤하다 본문이 눌려 키보드가 올라오는 일을 막습니다.
 */
function beginEdit(el) {
  if (!state.session) return;
  if (el.getAttribute('contenteditable') === 'true') return;
  const path = el.dataset.edit;
  const raw = getByPath(state.session, path);
  el.dataset.raw = raw;
  el.innerHTML = maskedFor(raw, false);
  el.setAttribute('contenteditable', 'true');
  el.setAttribute('enterkeyhint', 'done');
  el.classList.add('editing');
  el.focus();
  const range = document.createRange();
  range.selectNodeContents(el);
  range.collapse(false);
  const sel = window.getSelection();
  if (sel) { sel.removeAllRanges(); sel.addRange(range); }
  const wrap = el.closest('.ed-wrap');
  if (wrap) wrap.classList.add('editing');
  syncEditButtons();
}

/** 행 전체(시간·이름·설명)를 한 번에 수정 — 삭제 옆 연필에서 시작합니다. */
function beginRowEdit(btn) {
  if (!state.session) return;
  const path = btn.dataset.editrow;
  const row = btn.closest('[data-row]');
  const fields = row ? [...row.querySelectorAll('.ed[data-edit]')] : [];
  if (!fields.length) return;
  fields.forEach((f) => beginEdit(f));
  const target = fields.find((f) => f.dataset.edit === path) || fields[fields.length - 1];
  target.focus();
  const range = document.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  const sel = window.getSelection();
  if (sel) { sel.removeAllRanges(); sel.addRange(range); }
  const rd = row.querySelector('.row-ed-btn');
  if (rd) { rd.classList.add('on'); rd.innerHTML = CHECK_SVG; rd.title = t(state.lang, 'edit.done'); }
}

function endEdit(el, opts = {}) {
  if (el.getAttribute('contenteditable') !== 'true') return;
  const path = el.dataset.edit;
  const raw = opts.cancel
    ? (el.dataset.raw || '')
    : el.textContent.replace(/\u00a0/g, ' ').replace(/\s+$/g, '');
  setByPath(state.session, path, raw);
  el.removeAttribute('contenteditable');
  el.removeAttribute('enterkeyhint');
  el.classList.remove('editing');
  el.innerHTML = maskedFor(raw, state.masked);
  const wrap = el.closest('.ed-wrap');
  if (wrap) wrap.classList.remove('editing');
  updateStatsDom();
  saveDraftLater();

  // 발화를 고치면 위기 신호를 다시 읽습니다. 새 신호가 생기면 그때만 다시 그립니다.
  const before = state.crisis ? `${state.crisis.level}:${state.crisis.hits.length}` : '';
  refreshSafety();
  if (`${state.crisis.level}:${state.crisis.hits.length}` !== before) render({ scroll: 'keep' });
  syncEditButtons();
}

/** 열려 있는 편집에 맞춰 연필/체크 아이콘을 맞춥니다. */
function syncEditButtons() {
  document.querySelectorAll('.ed-wrap .ed-btn').forEach((b) => {
    const on = b.closest('.ed-wrap')?.classList.contains('editing');
    b.classList.toggle('on', !!on);
    b.innerHTML = on ? CHECK_SVG : PENCIL_SVG;
    b.title = on ? t(state.lang, 'edit.done') : t(state.lang, 'edit.edit');
  });
}

function endRowEdit(row, opts = {}) {
  if (!row) return;
  row.querySelectorAll('.ed[data-edit][contenteditable="true"]').forEach((el) => endEdit(el, opts));
  const rd = row.querySelector('.row-ed-btn');
  if (rd) { rd.classList.remove('on'); rd.innerHTML = PENCIL_SVG; rd.title = t(state.lang, 'edit.edit'); }
}

let draftTimer = null;
function saveDraftLater() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(persist, 500);
}

function updateStatsDom() {
  refreshMask();
  const el = document.querySelector('[data-stat]');
  if (!el) return;
  const lang = state.lang;
  el.className = `stat ${state.masked ? 'ok' : 'warn'}`;
  el.innerHTML = state.masked
    ? `<svg class="ic xs" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.8 4.5 5v4.6c0 3.7 2.3 6.4 5.5 7.6 3.2-1.2 5.5-3.9 5.5-7.6V5L10 2.8Z"/></svg> ${t(lang, 'toolbar.masked')} <b>${state.maskStats.total}</b> · ${state.maskStats.kinds.length}${t(lang, 'toolbar.kinds')}`
    : t(lang, 'toolbar.revealed');
}

/** 내담자 모달의 회기 검색 — 다시 그리지 않고 지금 화면에서 걸러 냅니다(입력이 끊기지 않게). */
function filterClientRows(raw) {
  const q = String(raw || '').trim().toLowerCase();
  const cards = [...document.querySelectorAll('.cl-body .cl-card')];
  let shown = 0;
  cards.forEach((card) => {
    const head = (card.querySelector('.cl-t')?.textContent || '').toLowerCase();
    const headHit = !q || head.includes(q);
    const rows = [...card.querySelectorAll('.cl-s')];
    let rowHit = 0;
    rows.forEach((row) => {
      const text = row.textContent.toLowerCase();
      const hit = !q || headHit || text.includes(q);
      row.style.display = hit ? '' : 'none';
      if (hit) rowHit += 1;
    });
    const keep = !q || headHit || rowHit > 0;
    card.style.display = keep ? '' : 'none';
    if (keep) shown += rowHit || (rows.length ? 0 : 1);
  });
  const counter = document.getElementById('cl-search-n');
  if (counter) {
    counter.textContent = q
      ? L(state.lang, `회기 ${shown}`, `${shown} sessions`)
      : L(state.lang, `회기 ${state.sessions.length}`, `${state.sessions.length} sessions`);
  }
}

/* ── 이벤트 ──────────────────────────────────────────────── */

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action],[data-add],[data-del]');
  if (!el) return;

  // 오버레이의 닫기 액션은 바깥(오버레이 자체)을 눌렀을 때만 — 모달 안 입력·문장 클릭으로 닫히지 않게.
  if (el.classList.contains('overlay') && el.dataset.action === 'modal:close' && e.target !== el) return;

  if (el.dataset.del) {
    e.preventDefault();
    const ok = removeByPath(state.session, el.dataset.del);
    if (ok) { persist(); render(); toast(t(state.lang, 'toast.deleted')); }
    return;
  }
  if (el.dataset.add) {
    e.preventDefault();
    const path = el.dataset.add;
    const item = path.includes('emotions')
      ? { id: uid('e'), label: '', intensity: 5, note: '' }
      : path.includes('interventions')
        ? { id: uid('x'), t: '', name: '', note: '' }
        : { id: uid('n'), text: '' };
    const added = addByPath(state.session, path, () => item);
    if (added) {
      persist();
      render();
      const selector = path.includes('emotions')
        ? `[data-edit="note/emotions/${item.id}/note"]`
        : path.includes('interventions')
          ? `[data-edit="note/interventions/${item.id}/note"]`
          : `[data-edit="${path}/${item.id}/text"]`;
      const node = document.querySelector(selector);
      if (node) beginEdit(node);
    }
    return;
  }

  const action = el.dataset.action || '';
  const [verb, p1, p2] = action.split(':');

  // 모달 안에서만 결과가 바뀌는 동작은 오버레이만 다시 그립니다(뒤 화면 재구성·깜박임 방지).
  const OVERLAY_LOCAL = new Set(['set', 'char', 'theme', 'fs', 'mode', 'pii', 'audit', 'plan', 'legal', 'consent', 'itab', 'fmt', 'filter', 'crisis', 'beta', 'settings', 'supmask']);
  if (el.closest('.overlay') && OVERLAY_LOCAL.has(verb)) {
    state.__renderScope = 'overlay';
    setTimeout(() => { state.__renderScope = null; }, 0);
  }

  switch (verb) {
    case 'engine': {
      const st = engineState();
      const size = (state.settings && state.settings.localSttSize) === 'tiny' ? 'tiny' : 'base';
      if (p1 === 'yes' || p1 === 'retry') {
        engineDecide('yes');
        engineDownload(state.lang, st.errorCode === 'quota' || st.errorCode === 'model' ? 'tiny' : size);
      } else if (p1 === 'tiny') {
        engineDecide('yes');
        if (state.settings) { state.settings.localSttSize = 'tiny'; saveSettings(state.settings); }
        engineDownload(state.lang, 'tiny');
        toast(L(state.lang, '가벼운 파일(42MB)로 받습니다.', 'Downloading the lighter 42MB file.'), 'ok');
      } else if (p1 === 'cancel') {
        engineCancel();
      } else if (p1 === 'clear') {
        engineClear();
        toast(L(state.lang, '받아 둔 파일을 지웠습니다. 필요하면 다시 받을 수 있어요.', 'The saved speech-to-text file was deleted. You can download it again any time.'), 'ok');
      } else if (p1 === 'later') {
        engineDecide('later');
        toast(L(state.lang, '나중에 설정에서 다시 받을 수 있어요.', 'You can download it later in settings.'), 'ok');
      }
      state.engine = { ...st };
      render({ scroll: 'keep' });
      // 방금 받아쓰기에 실패한 녹음이 있으면, 엔진을 받은 뒤 이어서 받아쓰기로 돌아감니다.
      if (retryAudio && ['yes', 'retry', 'tiny'].includes(p1)) {
        const r = retryAudio;
        retryAudio = null;
        setTimeout(() => processAudio(r.blob, r.safeName, r.risky), 120);
      }
      break;
    }
    case 'share':
      shareLink();
      break;
    case 'reanalyze':
      // 샘플처럼 이미 채워진 초안도 덮어쓰면 되돌릴 수 없으니 먼저 확인합니다.
      if (state.session?.analysis?.done || (state.session?.note && state.session.note.headline)) {
        confirmDialog({
          title: t(state.lang, 'toolbar.reanalyze'),
          body: L(state.lang, '지금 일지·사례개념화 초안을 새로 만들면 고쳐 둔 문장은 사라집니다. 계속할까요?', 'Re-drafting replaces the current note and conceptualization, including your edits. Continue?'),
          confirm: t(state.lang, 'toolbar.reanalyze'),
          onOk: () => { state.dialog = null; runAnalysis(); },
        });
      } else {
        runAnalysis();
      }
      break;
    case 'new':
      releaseAudio();
      state.view = 'work';
      state.start = 'onboard';
      state.session = null;
      state.modal = null;
      state.tab = 'verbatim';
      state.coach = null;
      state.crisisOpen = false;
      persist();
      render({ scroll: 'top' });
      break;
    case 'fs':
      setFontScale(p1);
      break;
    case 'start':
      // 모달(베타·설정 등) 안의 ‘샘플 열기’ 같은 버튼에서도 모달이 남지 않게 먼저 닫습니다.
      if (p1 !== 'back' && p1 !== 'advanced') state.modal = null;
      if (p1 === 'back') { state.view = 'work'; state.start = 'onboard'; state.session = null; render({ scroll: 'top' }); }
      if (p1 === 'advanced') { state.view = 'work'; state.start = 'input'; state.inputTab = 'file'; state.modal = null; render({ scroll: 'top' }); }
      if (p1 === 'file') startFromFile();
      if (p1 === 'mic') startFromMic();
      if (p1 === 'text') startFromText();
      if (p1 === 'sample') startFromSample();
      break;
    case 'mode':
      setMode(p1);
      break;
    case 'theme':
      setTheme(p1);
      break;
    case 'client': {
      const sub = p1 || '';
      const arg = p2 ? decodeURIComponent(p2) : '';
      if (sub === 'open') { state.clientMode = arg === 'assign' ? 'assign' : 'new'; state.clientEdit = ''; state.modal = 'clients'; render(); }
      else if (sub === 'pick') pickClient(arg);
      else if (sub === 'create') createClientFromInput();
      else if (sub === 'new-session') startForClient(arg);
      else if (sub === 'rename') startClientRename(arg);
      else if (sub === 'rename-save') saveClientRename(arg);
      else if (sub === 'rename-cancel') { state.clientEdit = ''; render({ scroll: 'keep' }); }
      else if (sub === 'delete') deleteClient(arg);
      break;
    }
    case 'contact':
      // contact:type:partner 처럼 세 번째 조각이 있는 동작도 그대로 넘깁니다.
      contactAction(p2 ? `${p1}:${p2}` : p1);
      break;
    case 'probe':
      if (p1 === 'ask' || p1 === 'more') {
        const input = document.getElementById('probe-input');
        askProbes(p1 === 'ask' ? input?.value || '' : '');
      }
      break;
    case 'coach':
      coachAction(p1, p2);
      break;
    case 'crisis':
      if (p1 === 'toggle') { state.crisisOpen = !state.crisisOpen; render(); }
      break;
    case 'turn':
      if (p1 === 'focus') {
        const el = document.querySelector(`[data-turn="${p2}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('flash');
          setTimeout(() => el.classList.remove('flash'), 1600);
        }
      }
      break;
    case 'paste':
      createFromPaste();
      break;
    case 'itab':
      state.inputTab = p1;
      render();
      break;
    case 'sample':
      openSample(p1);
      break;
    case 'open':
      releaseAudio();
      openSession(p1);
      break;
    case 'lang':
      setLang(p1);
      break;
    case 'tab': {
      const prev = state.tab;
      state.tab = p1;
      if (p1 === 'coach' && state.mode === 'counseling') ensureCoach();
      // 초안이 아직 없으면 ‘다음: 상담일지’처럼 넘어가는 순간에 바로 만들어 줍니다.
      // (키가 없어도 무료 AI 또는 이 기기 분석으로 반드시 결과가 나옵니다.)
      const s = state.session;
      const drafted = !!(s && ((s.analysis && s.analysis.done) || (s.note && s.note.headline)));
      if (prev === 'verbatim' && p1 !== 'verbatim' && p1 !== 'coach' && s && !drafted && !state.busy) {
        runAnalysis();
      } else {
        render();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'fmt':
      if (state.mode !== 'counseling') break;
      state.noteFormat = p1;
      state.settings.noteFormat[state.session?.lang || state.lang] = p1;
      persist();
      render();
      break;
    case 'filter':
      state.filter = p1;
      render();
      break;
    case 'swap':
      if (p1 === 'all') {
        confirmDialog({
          title: t(state.lang, 'toolbar.swapAll'),
          body: t(state.lang, 'toolbar.swapAllQ'),
          confirm: t(state.lang, 'toolbar.swapAll'),
          onOk: () => {
            state.session.turns.forEach((x) => { x.sp = x.sp === 'k' ? 'c' : 'k'; });
            state.dialog = null;
            persist();
            render();
            toast(t(state.lang, 'toast.swapped'), 'ok');
          },
        });
      } else {
        const turn = state.session.turns.find((x) => x.id === p1);
        if (turn) { turn.sp = turn.sp === 'k' ? 'c' : 'k'; persist(); render(); }
      }
      break;
    case 'modal':
      if (p1 === 'close') closeModal();
      else {
        if (p1 === 'audit') openAudit();
        else if (p1 === 'consent') { state.modal = 'consent'; render(); }
        else { state.modal = p1; state.testResult = null; render(); }
      }
      break;
    case 'settings':
      if (p1 === 'save') saveSettingsForm();
      if (p1 === 'test') testSettings();
      break;
    case 'set':
      setSetting(p1, p2);
      break;
    case 'pii':
      if (p1 === 'add') addPiiTerm();
      if (p1 === 'del') removePiiTerm(Number(p2));
      break;
    case 'audit':
      if (p1 === 'reveal') { state.auditReveal = !state.auditReveal; render(); }
      if (p1 === 'send') runAnalysis();
      if (p1 === 'skip') { state.pendingAnalysis = false; state.modal = null; render(); }
      break;
    case 'pin':
      if (p1 === 'set') setPinFromForm();
      if (p1 === 'key') pushPin(p2);
      if (p1 === 'del') { state.pinEntry = state.pinEntry.slice(0, -1); state.lockError = ''; render(); }
      break;
    case 'lock':
      requestLock();
      break;
    case 'panic':
      confirmDialog({
        title: t(state.lang, 'sec.panicTitle'),
        body: t(state.lang, 'sec.panicBody'),
        confirm: t(state.lang, 'sec.wipe'),
        danger: true,
        onOk: wipeEverything,
      });
      break;
    case 'dialog':
      if (p1 === 'ok') {
        const fn = state.dialog?.onOk;
        state.dialog = null;
        if (fn) fn(); else { state.modal = null; render(); }
      }
      if (p1 === 'cancel') {
        const from = state.dialog?.from;
        state.dialog = null;
        state.modal = from || null;
        render();
      }
      break;
    case 'export':
      if (p1 === 'docview') { state.docview = ''; state.modal = 'docview'; render(); }
      else if (p1 === 'supview') {
        if (!needPro('supForm')) break;
        state.docview = 'sup';
        state.modal = 'docview';
        render();
      }
      else if (p1 === 'packview') {
        if (!needPro('supPack')) break;
        state.docview = 'pkg';
        state.modal = 'docview';
        render();
      }
      else if (p1 === 'supdoc') {
        if (!needPro('supForm')) break;
        state.modal = null;
        exportAs('supdoc');
        render();
      }
      else if (p1 === 'packdoc') {
        if (!needPro('supPack')) break;
        state.modal = null;
        exportAs('packdoc');
        render();
      }
      else if (p1 === 'supprint') {
        if (!needPro('supForm')) break;
        doPrint('sup');
      }
      else if (p1 === 'packprint') {
        if (!needPro('supPack')) break;
        doPrint('pkg');
      }
      else if (p1 === 'print') doPrint('');
      else { state.modal = null; exportAs(p1); render(); }
      break;
    case 'supmask':
      if (p1 === 'reveal') { state.supMaskReveal = !state.supMaskReveal; render({ scroll: 'keep' }); }
      break;
    case 'continuity':
      if (!needPro('continuity')) break;
      state.modal = p1 === 'close' ? null : 'continuity';
      render({ scroll: 'keep' });
      break;
    case 'sup':
      if (p1 === 'save') { if (needPro('supForm')) saveSupForm(); }
      break;
    case 'plan':
      // 무료 베타에서는 결제가 없습니다 — ‘선택’을 눌렀을 때 토스트만 띄우지 않고,
      // 실제 다음 행동(Pro 사전신청 문의)으로 이어 줍니다.
      if (p1 === '0') { toast(t(state.lang, 'plan.note'), 'info'); break; }
      {
        // 수급 종료 후 BILLING_ENABLED 를 켜고 결제 링크를 넣으면 이 자리에서 바로 결제로 이어집니다.
        const planId = ['free', 'personal', 'monthly'][Number(p1)] || '';
        const url = checkoutUrl(planId);
        if (BILLING_ENABLED && url) { window.open(url, '_blank', 'noopener'); break; }
        const plans = [
          { ko: '개인 40회기권 (19,900원)', en: 'Personal 40-session pack (₩19,900)' },
          { ko: '월 구독 (24,900원)', en: 'Monthly (₩24,900)' },
        ];
        const pick = plans[Number(p1) - 1];
        const line = pick ? (state.lang === 'ko' ? pick.ko : pick.en) : '';
        state.contact = { ...(state.contact || {}), type: 'pro', status: '', statusKind: '', body: L(state.lang, `[요금제 사전신청] ${line}\n`, `[Plan early access] ${line}\n`) };
        state.modal = 'contact';
        render();
      }
      break;
    case 'legal':
      if (p1 === 'copy') { copyLegalDoc(); break; }
      if (p1 && LEGAL[p1]) { state.legalDoc = p1; state.modal = 'legal'; render(); }
      break;
    case 'beta':
      if (p1 === 'hideinstall') {
        hideInstallHint();
        state.modal = null;
        render();
        toast(L(state.lang, '설치 안내를 다시 띄우지 않습니다.', 'The install hint will not be shown again.'), 'ok');
      }
      break;
    case 'install':
      if (p1 === 'now') promptInstall();
      break;
    case 'copy':
      if (p1 === 'letter') {
        const body = state.masker.maskText(state.session?.structured?.letter || '');
        copyText(body).then((ok) => {
          toast(ok ? L(state.lang, '학부모에게 보낼 문구를 복사했습니다.', 'Parent note copied.') : L(state.lang, '복사하지 못했습니다. 길게 눌러 선택해 주세요.', 'Could not copy. Select the text instead.'), ok ? 'ok' : 'warn');
        });
        break;
      }
      if (p1 === 'select') {
        const ta = document.getElementById('copy-area');
        if (ta) { ta.focus(); ta.select(); }
      } else {
        exportAs('copy');
      }
      break;
    case 'consent':
      if (p1 === 'copy') {
        const text = t(state.lang, 'consent.text');
        copyText(text).then((ok) => {
          if (ok) { toast(t(state.lang, 'toast.consent'), 'ok'); return; }
          state.copyPayload = text;
          state.modal = 'copy';
          render();
        });
      }
      break;
    case 'rec':
      if (p1 === 'start') startRecording();
      if (p1 === 'stop') stopRecording();
      if (p1 === 'pause') pauseRecording();
      if (p1 === 'resume') resumeRecording();
      if (p1 === 'mark') addMark();
      if (p1 === 'cancel') cancelRecording();
      if (p1 === 'resume-pending') resumePendingRecording();
      if (p1 === 'drop-pending') dropPendingRecording();
      break;
    case 'mark':
      if (p1 === 'goto') jumpToMark(p2);
      if (p1 === 'del') removeMark(p2);
      break;
    case 'audio':
      if (p1 === 'play') toggleAudio();
      if (p1 === 'drop') {
        releaseAudio();
        render();
        toast(L(state.lang, '원본 녹음을 메모리에서 지웠습니다. 되돌릴 수 없습니다.', 'The original audio was removed from memory. This cannot be undone.'), 'ok');
      }
      break;
    case 'pick':
      // 모델이 아직 없으면 파일을 고르기 전에 이 자리에서 받게 합니다.
      if (!(typeof window !== 'undefined' && window.__SG_MINI__) && engineState().status !== 'ready') {
        fileAfterEngine = true;
        state.modal = 'engine';
        render({ scroll: 'keep' });
        break;
      }
      document.getElementById('file-input')?.click();
      break;
    default:
      break;
  }
});

/* 체크박스 · 파일 · 입력 */
document.addEventListener('change', (e) => {
  const el = e.target;
  const action = el.dataset.action || '';
  if (el.id === 'file-input') {
    const f = el.files && el.files[0];
    if (f) handleAudio(f, f.name);
    el.value = '';
    return;
  }
  if (action === 'mask') {
    state.masked = el.checked;
    render();
    toast(el.checked ? t(state.lang, 'toast.maskedOn') : t(state.lang, 'toast.maskedOff'), el.checked ? 'ok' : 'warn');
  } else if (action === 'numbering') {
    state.numbering = el.checked;
    render();
  } else if (action === 'consent') {
    state.consent = el.checked;
  } else if (action.startsWith('safe:')) {
    state.safetyChecks = { ...(state.safetyChecks || {}), [action.slice(5)]: el.checked };
  } else if (action === 'set:defaultMode') {
    setSetting('defaultMode', el.value);
  } else if (action === 'set:engine') {
    setSetting('engine', el.value);
  } else if (action === 'set:autolock') {
    state.settings.autoLockMin = Number(el.value) || 0;
    persist();
    armIdle();
  } else if (action.startsWith('rule:')) {
    const id = action.slice(5);
    const off = new Set(state.settings.disabledRules || []);
    if (el.checked) off.delete(id); else off.add(id);
    state.settings.disabledRules = [...off];
    persist();
    render();
  }
});

/* 내담자 입력칸 — Enter 로 바로 저장(모바일 키보드에서 ‘추가’를 다시 찾지 않게) */
document.addEventListener('keydown', (e) => {
  if (!overlayVisible()) return;
  if (e.key === 'Tab') { trapOverlayFocus(e); return; }
  if (e.key === 'Escape') {
    e.preventDefault();
    if (state.dialog) {
      const from = state.dialog.from;
      state.dialog = null;
      state.modal = from || null;
      render();
    } else if (state.modal) {
      closeModal();
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const t = e.target;
  if (!t || !t.id) return;
  if (t.id === 'cl-name') { e.preventDefault(); createClientFromInput(); }
  if (t.id === 'cl-edit' && state.clientEdit) { e.preventDefault(); saveClientRename(state.clientEdit); }
  if (t.id === 'inq-body' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); contactAction('mail'); }
});

/* 인라인 편집 시작 — 연필 버튼을 눌렀을 때만 (본문 탭으로는 열리지 않음) */
document.addEventListener('click', (e) => {
  const start = e.target.closest('[data-editstart]');
  if (start) {
    e.preventDefault();
    e.stopPropagation();
    const wrap = start.closest('.ed-wrap');
    let el = wrap && wrap.querySelector('.ed[data-edit]');
    if (!el) {
      const row = start.closest('[data-row]');
      const path = start.dataset.editstart || '';
      const scope = row || document;
      el = [...scope.querySelectorAll('.ed[data-edit]')].find((n) => n.dataset.edit === path);
    }
    if (!el) return;
    if (start.classList.contains('on')) endEdit(el);
    else beginEdit(el);
    return;
  }
  const rowBtn = e.target.closest('[data-editrow]');
  if (rowBtn) {
    e.preventDefault();
    e.stopPropagation();
    const row = rowBtn.closest('[data-row]');
    if (rowBtn.classList.contains('on')) endRowEdit(row);
    else beginRowEdit(rowBtn);
  }
});

/* 편집 중 Enter → 저장하고 읽기 전용으로 · Esc → 되돌리고 닫기 */
document.addEventListener('keydown', (e) => {
  const el = e.target;
  if (!el || !el.classList || !el.classList.contains('ed')) return;
  if (el.getAttribute('contenteditable') !== 'true') return;
  if (e.key === 'Escape') {
    e.preventDefault();
    const row = el.closest('[data-row]');
    if (row) endRowEdit(row, { cancel: true });
    else endEdit(el, { cancel: true });
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); endEdit(el); }
});

/* 편집 중 입력 → 상태 반영 */
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.id === 'pii-preview') {
    updatePiiPreview(el.value);
    return;
  }
  if (el.id === 'cl-search') {
    filterClientRows(el.value);
    return;
  }
  // 문의 양식 — 고치기 시작하면 지난 오류/성공 안내를 그 자리에서 지웁니다.
  if (el.id && el.id.startsWith('inq-') && (state.contact?.status || state.contact?.statusKind)) {
    state.contact = { ...(state.contact || {}), status: '', statusKind: '' };
    document.querySelector('.modal .test')?.remove();
  }
  if (el.classList && el.classList.contains('ed') && el.getAttribute('contenteditable') === 'true') {
    saveDraftLater();
  }
});

document.addEventListener('focusout', (e) => {
  const el = e.target;
  if (!el.classList || !el.classList.contains('ed')) return;
  if (el.getAttribute('contenteditable') !== 'true') return;
  const row = el.closest('[data-row]');
  // 같은 행 안에서 다른 칸으로 옮겨 간 것뿐이면 편집을 유지합니다(행 전체를 한 번에 저장).
  if (row && e.relatedTarget && row.contains(e.relatedTarget)) return;
  if (row) { endRowEdit(row); return; }
  endEdit(el);
});

/* 드래그 앤 드롭 */
document.addEventListener('dragover', (e) => {
  const dz = e.target.closest('#dropzone');
  if (!dz) return;
  e.preventDefault();
  dz.classList.add('over');
});
document.addEventListener('dragleave', (e) => {
  const dz = e.target.closest('#dropzone');
  if (dz) dz.classList.remove('over');
});
document.addEventListener('drop', (e) => {
  const dz = e.target.closest('#dropzone');
  if (!dz) return;
  e.preventDefault();
  dz.classList.remove('over');
  const f = e.dataTransfer?.files?.[0];
  if (f) handleAudio(f, f.name);
});

/* ── 설정 ────────────────────────────────────────────────── */

function readSettingsForm() {
  const g = (id) => document.getElementById(id);
  const s = state.settings;
  if (g('set-key')) s.apiKey = g('set-key').value.trim();
  if (g('set-deepgram')) s.deepgramKey = g('set-deepgram').value.trim();
  if (g('set-cf-account')) s.cfAccountId = g('set-cf-account').value.trim();
  if (g('set-cf-token')) s.cfToken = g('set-cf-token').value.trim();
  if (g('set-engine')) s.sttEngine = g('set-engine').value;
  if (g('set-proxy')) s.proxyBase = g('set-proxy').value.trim() || '/api';
  if (g('set-stt')) s.sttModel = g('set-stt').value;
  if (g('set-llm')) s.llmModel = g('set-llm').value;
  if (g('set-contact-form')) s.contactFormUrl = g('set-contact-form').value.trim();
  if (g('set-operator-email')) s.operatorEmail = g('set-operator-email').value.trim();
  return s;
}

function saveSettingsForm() {
  readSettingsForm();
  persist();
  state.hasKey = hasCredentials(state.settings);
  state.link = modeFor(state.settings);
  closeModal();
  toast(t(state.lang, 'settings.saved'), 'ok');
}
async function testSettings() {
  readSettingsForm();
  persist();
  state.testing = true;
  state.testResult = null;
  render();
  try {
    await testConnection(state.settings);
    const okKey = state.settings.transport === 'instant' ? 'settings.testOkInstant' : 'settings.testOk';
    state.testResult = { ok: true, message: t(state.lang, okKey) };
    state.link = modeFor(state.settings);
    state.hasKey = true;
  } catch (e) {
    state.testResult = { ok: false, message: t(state.lang, 'settings.testFail', { msg: e.code === 'network' ? L(state.lang, '네트워크 차단', 'network blocked') : e.message }) };
  } finally {
    state.testing = false;
    render();
  }
}

function setSetting(key, value) {
  readSettingsForm();
  const s = state.settings;
  if (key === 'transport') { s.transport = normalizeTransport(value); state.hasKey = hasCredentials(s); state.link = modeFor(s); render(); }
  if (key === 'localStt') { s.localSttSize = value === 'tiny' ? 'tiny' : 'base'; engineSyncSize(s.localSttSize); render(); }
  if (key === 'engine') { s.sttEngine = value; state.hasKey = hasCredentials(s); state.link = modeFor(s); render(); }
  if (key === 'scope') {
    s.keyInMemory = value === 'memory';
    render();
  }
  if (key === 'maskedDefault') { s.maskedDefault = value === 'on'; state.masked = s.maskedDefault; render(); }
  if (key === 'numberingDefault') { s.numberingDefault = value === 'on'; state.numbering = s.numberingDefault; render(); }
  if (key === 'defaultMode' && isMode(value)) {
    s.mode = value;
    if (!state.session) { state.mode = value; state.tab = 'verbatim'; }
    render();
  }
  if (key === 'noteFormat') { s.noteFormat[s.lang] = value; state.noteFormat = value; render(); }
  persist();
}

/* ── 비식별화 사전 ───────────────────────────────────────── */

function addPiiTerm() {
  const lang = state.lang;
  const term = (document.getElementById('pii-term')?.value || '').trim();
  const fallback = state.mode === 'research'
    ? L(lang, '[참여자]', '[PARTICIPANT]')
    : state.mode === 'legal'
      ? L(lang, '[의뢰인]', '[CLIENT]')
      : state.mode === 'hr'
        ? L(lang, '[대상자]', '[EMPLOYEE]')
        : state.mode === 'edu'
          ? L(lang, '[학생]', '[STUDENT]')
          : L(lang, '[가림]', '[REDACTED]');
  const label = (document.getElementById('pii-label')?.value || '').trim() || fallback;
  const kind = document.getElementById('pii-kind')?.value || 'other';
  if (!term) { toast(t(lang, 'pii.needTerm'), 'warn'); return; }
  const list = state.settings.customPii[lang] || [];
  if (list.some((x) => x.term === term)) { toast(t(lang, 'pii.dup'), 'warn'); return; }
  state.settings.customPii[lang] = [...list, { term, label, kind }];
  persist();
  render();
}

function removePiiTerm(i) {
  const lang = state.lang;
  const list = [...(state.settings.customPii[lang] || [])];
  list.splice(i, 1);
  state.settings.customPii[lang] = list;
  persist();
  render();
}

function updatePiiPreview(text) {
  const out = document.getElementById('pii-preview-out');
  if (!out) return;
  const lang = state.lang;
  const termRules = (state.settings.customPii[lang] || []).map((x, i) => ({ id: `pv${i}`, kind: x.kind || 'other', label: { ko: x.label, en: x.label }, note: x.term, re: null, term: x.term }));
  const mk = maskerFor({ pii: termRules }, lang, [], state.settings.disabledRules);
  const text2 = text || '';
  if (!text2.trim()) {
    out.innerHTML = `<span class="muted">${shell.esc(t(lang, 'pii.previewPh'))}</span>`;
    return;
  }
  const res = mk.apply(text2);
  res.segments.forEach((sg) => { if (sg.rule) sg.rule.lang = lang; });
  const n = res.stats.total;
  out.innerHTML = `<div class="pv-text">${renderMaskedHTML(res.segments, true)}</div><div class="pv-count">${shell.esc(t(lang, 'pii.count', { n }))}</div>`;
}

/* ── 잠금 (PIN → PBKDF2 → AES-GCM) ──────────────────────── */

function requestLock() {
  if (!state.pinSet) {
    toast(L(state.lang, '먼저 4자리 PIN을 설정하세요.', 'Set a 4-digit PIN first.'), 'warn');
    state.modal = 'security';
    render();
    return;
  }
  state.locked = true;
  state.pinEntry = '';
  state.lockError = '';
  state.modal = null;
  state.lockDeadline = 0;
  state.coach = null;
  cryptoLock();                       // 메모리의 복호화 키도 내립니다
  clearTimeout(idleTimer);
  render();
}

async function setPinFromForm() {
  const lang = state.lang;
  const a = (document.getElementById('pin-a')?.value || '').trim();
  const b = (document.getElementById('pin-b')?.value || '').trim();
  if (!/^\d{4}$/.test(a)) { toast(t(lang, 'sec.pinShort'), 'warn'); return; }
  if (a !== b) { toast(t(lang, 'sec.pinMismatch'), 'warn'); return; }
  await cryptoSetPin(a);
  state.crypto = cryptoInfo();
  state.pinSet = true;
  persist();                          // 지금까지의 값도 새 키로 다시 봉인
  armIdle();
  render();
  toast(t(lang, 'sec.pinSaved'), 'ok');
}

async function pushPin(d) {
  state.pinEntry = (state.pinEntry + d).slice(0, 4);
  state.lockError = '';
  if (state.pinEntry.length < 4) { render(); return; }
  const ok = await cryptoUnlock(state.pinEntry);
  if (ok) {
    state.locked = false;
    state.pinEntry = '';
    state.crypto = cryptoInfo();
    await loadVault();
    armIdle();
    render({ scroll: 'keep' });
  } else {
    state.pinEntry = '';
    state.lockError = t(state.lang, 'sec.pinWrong');
    render();
  }
}

async function wipeEverything() {
  releaseAudio();
  purge();
  wipeAll();
  resetRuns();
  Object.assign(state, {
    sessions: [], session: null, view: 'work', start: 'onboard', modal: null, dialog: null, audit: null,
    pinSet: false, locked: false, pinEntry: '', hasKey: false, link: 'demo', coach: null,
    settings: { ...state.settings, apiKey: '', deepgramKey: '', cfAccountId: '', cfToken: '', customPii: { ko: [], en: [] }, disabledRules: [], autoLockMin: 0, transport: 'instant' },
  });
  state.crypto = await secureInit();
  render({ scroll: 'top' });
  toast(t(state.lang, 'sec.wiped'), 'ok');
}

/* ── 자동 잠금 · 남은 시간 카운트다운 ───────────────────── */

let idleTimer = null;
let clockTimer = null;

function lockLabelText() {
  const lang = state.lang;
  const narrow = typeof window !== 'undefined' && window.innerWidth < 620;
  if (!state.pinSet) return narrow ? L(lang, '잠금 꺼짐', 'Lock off') : L(lang, '잠금 꺼짐 · PIN 설정', 'Lock off · set a PIN');
  const min = Number(state.settings.autoLockMin || 0);
  if (!min) return narrow ? L(lang, '잠금 꺼짐', 'Lock off') : L(lang, '자동 잠금 꺼짐', 'Auto-lock off');
  const left = Math.max(0, Math.round((state.lockDeadline - Date.now()) / 1000));
  const m = Math.floor(left / 60);
  const sec = String(left % 60).padStart(2, '0');
  return narrow
    ? L(lang, `잠금 ${m}:${sec}`, `Lock ${m}:${sec}`)
    : L(lang, `자동 잠금까지 ${m}:${sec}`, `Auto-lock in ${m}:${sec}`);
}

function armIdle() {
  clearTimeout(idleTimer);
  const min = Number(state.settings.autoLockMin || 0);
  if (!min || !state.pinSet) {
    state.lockDeadline = 0;
    return;
  }
  state.lockDeadline = Date.now() + min * 60 * 1000;
  idleTimer = setTimeout(() => {
    if (!state.locked) requestLock();
  }, min * 60 * 1000);
}

/** 1초마다 보안 바의 남은 시간만 갱신합니다(전체 렌더 없이). */
function startClock() {
  if (clockTimer) return;
  clockTimer = setInterval(() => {
    const nodes = document.querySelectorAll('[data-lock-cd]');
    if (!nodes.length) return;
    const text = lockLabelText();
    state.lockLabel = text;
    nodes.forEach((n) => { if (n.textContent !== text) n.textContent = text; });
  }, 1000);
}
['pointerdown', 'keydown'].forEach((ev) => document.addEventListener(ev, () => armIdle(), { passive: true }));

/* ── 언어 ────────────────────────────────────────────────── */

function setLang(lang) {
  if (!['ko', 'en'].includes(lang) || lang === state.lang) return;
  state.lang = lang;
  state.settings.lang = lang;
  if (state.session) {
    state.noteFormat = state.settings.noteFormat[state.session.lang || lang] || 'soap';
  } else {
    state.noteFormat = state.settings.noteFormat[lang] === 'soap' ? 'soap' : state.settings.noteFormat[lang];
  }
  state.coach = null;
  persist();
  render({ scroll: 'keep' });
}

/* ── 법적 문서 · 설치 (PWA) ────────────────────────────── */

function copyLegalDoc() {
  const lang = state.lang;
  const doc = LEGAL[state.legalDoc] ? state.legalDoc : 'privacy';
  const text = LEGAL[doc][lang] || LEGAL[doc].ko;
  copyText(text).then((ok) => {
    if (ok) { toast(L(lang, '문서를 복사했습니다.', 'Document copied.'), 'ok'); return; }
    state.copyPayload = text;
    state.modal = 'copy';
    render();
  });
}

async function promptInstall() {
  const lang = state.lang;
  const ev = state.installPrompt;
  if (!ev) {
    toast(L(lang, '아래 설치 방법을 따라 주세요.', 'Follow the install steps below.'), 'info');
    return;
  }
  try { ev.prompt(); } catch { /* 이미 소모된 이벤트 */ }
  const res = await ev.userChoice.catch(() => null);
  state.installPrompt = null;
  render();
  if (res && res.outcome === 'accepted') toast(L(lang, '설치를 시작했습니다.', 'Installing.'), 'ok');
  else toast(L(lang, '나중에 설치할 수 있습니다.', 'You can install later.'), 'info');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.installPrompt = e;
});
window.addEventListener('appinstalled', () => {
  state.installPrompt = null;
  state.installed = true;
  toast(L(state.lang, '설치했습니다. 바탕화면에서 열 수 있어요.', 'Installed. Open it from your desktop.'), 'ok');
});

/** 설치형 앱(PWA) — 미니앱 화면과 file:// 에서는 서비스워커를 등록하지 않습니다. */
if (!window.__SG_MINI__ && typeof navigator !== 'undefined' && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => {
    // 릴리스마다 다른 주소로 등록 — 브라우저가 sw.js 를 캐시해도 새 버전이 바로 설치됩니다.
    const meta = document.querySelector('meta[name="app-version"]');
    const v = ((meta && meta.content) || 'v').replace(/[^.0-9]/g, '') || 'v';
    navigator.serviceWorker.register(`./sw.js?v=${v}`).catch(() => { /* 오프라인 캐시는 없어도 동작 */ });
  });
}


/* ── 이 기기 전사 엔진 — 진행률만 제자리에서 갱신 ─────────────
 * 상태가 바뀔 때(내려받기 시작·완료·실패)만 화면을 다시 그리고,
 * 퍼센트가 올라가는 동안에는 노드 안의 숫자와 바만 바꿉니다.
 * → 글자 폭·줄바꿈·버튼 위치가 흔들리지 않습니다.
 */
function paintEngineProgress(st) {
  const pct = Math.max(0, Math.min(100, st.pct || 0));
  const mbText = engineMB(st);
  document.querySelectorAll('[data-engine]').forEach((node) => {
    if (node.dataset.state !== st.status) node.dataset.state = st.status;
    const pctEl = node.querySelector('[data-engine-pct]');
    if (pctEl) pctEl.textContent = `${String(Math.round(pct)).padStart(2, '0')}%`;
    const barEl = node.querySelector('[data-engine-bar]');
    if (barEl) barEl.style.transform = `scaleX(${Math.max(0.02, pct / 100).toFixed(4)})`;
    const prog = node.querySelector('[role="progressbar"]');
    if (prog) prog.setAttribute('aria-valuenow', String(Math.round(pct)));
    const mbEl = node.querySelector('[data-engine-mb]');
    if (mbEl && mbText) mbEl.textContent = mbText;
    const subEl = node.querySelector('[data-engine-sub]');
    if (subEl && st.status === 'downloading') {
      const speed = engineSpeed(st);
      const eta = humanEta(st.eta, state.lang);
      const file = st.file ? String(st.file).split('/').pop().replace(/\.(onnx|json)$/i, '') : '';
      const name = /decoder/i.test(file) ? 'decoder' : /encoder/i.test(file) ? 'encoder' : file;
      const line = L(state.lang,
        `파일 ${Math.max(1, Math.min(st.filesDone, st.filesTotal || 1))}/${st.filesTotal || 1}${name ? ` · ${name}` : ''}${speed ? ` · ${speed}` : ''}${eta ? ` · ${eta} 남음` : ''}`,
        `File ${Math.max(1, Math.min(st.filesDone, st.filesTotal || 1))}/${st.filesTotal || 1}${name ? ` · ${name}` : ''}${speed ? ` · ${speed}` : ''}${eta ? ` · ${eta}` : ''}`);
      subEl.textContent = line;
    }
  });
}

let engineStatusSeen = null;
let enginePaintAt = 0;
engineSubscribe((st) => {
  state.engine = { ...st };
  if (engineStatusSeen !== st.status) {
    const was = engineStatusSeen;
    engineStatusSeen = st.status;
    enginePaintAt = Date.now();
    // 파일 올리기를 눌러 모델을 받던 중이면, 다 받은 순간 파일 화면으로 이어 줍니다.
    const continueToFile = st.status === 'ready' && fileAfterEngine && state.modal === 'engine'
      && (was === 'downloading' || was === 'warming');
    if (continueToFile) {
      fileAfterEngine = false;
      state.modal = null;
      state.view = 'work';
      state.start = 'input';
      state.inputTab = 'file';
      state.consent = true;
    }
    if (!state.locked) render({ scroll: continueToFile ? 'top' : 'keep' });
    if (continueToFile) {
      toast(L(state.lang, '받아쓰기 준비를 마쳤어요. 파일을 골라 주세요.', 'Speech-to-text is ready — choose a file.'), 'ok');
    } else if (st.status === 'ready' && (was === 'downloading' || was === 'warming')) {
      toast(L(state.lang, '받아쓰기 준비됐어요. 이제 파일을 올리면 바로 축어록이 나옵니다.', 'Speech-to-text is ready. Upload a file and the transcript appears right away.'), 'ok');
    }
    return;
  }
  // 바이트마다 오는 진행률 — 화면 갱신은 150ms 에 한 번만(버튼이 덜덕이지 않게).
  const now = Date.now();
  if (now - enginePaintAt < 150) return;
  enginePaintAt = now;
  paintEngineProgress(st);
});

/* ── 모바일 키보드 — 실제 보이는 높이를 CSS에 알려 줍니다 ─────
 * visualViewport가 줄어들면(--vvh) 모달은 그 안에서만 커지고,
 * 본문(.m-body)이 스크롤됩니다. 포커스된 입력칸은 가리지 않게 맞춰 줍니다.
 */
function initViewport() {
  if (typeof window === 'undefined') return;
  const docEl = document.documentElement;
  const vv = window.visualViewport;
  const apply = () => {
    const h = vv ? vv.height : window.innerHeight;
    const top = vv ? vv.offsetTop : 0;
    docEl.style.setProperty('--vvh', `${Math.round(h)}px`);
    docEl.style.setProperty('--vv-top', `${Math.round(top)}px`);
    const kb = Math.max(0, Math.round(window.innerHeight - h - top));
    docEl.style.setProperty('--kb', `${kb}px`);
    docEl.classList.toggle('kb-open', kb > 110);
  };
  apply();
  if (vv) {
    vv.addEventListener('resize', apply, { passive: true });
    vv.addEventListener('scroll', apply, { passive: true });
  }
  window.addEventListener('resize', apply, { passive: true });
  window.addEventListener('orientationchange', apply, { passive: true });
}

function keepFieldVisible(el) {
  if (!el || !el.closest || !el.closest('.overlay')) return;
  if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)) return;
  const body = el.closest('.m-body') || el.closest('.modal');
  if (!body) return;
  // 키보드가 올라온 뒤에 재어야 실제 가시 영역이 나옵니다.
  setTimeout(() => {
    const vv = window.visualViewport;
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const r = el.getBoundingClientRect();
    const pad = 24;
    if (r.bottom > bottom - pad || r.top < (vv ? vv.offsetTop : 0) + pad) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }, 280);
}

document.addEventListener('focusin', (e) => keepFieldVisible(e.target));

initViewport();

/* ── 시작 ────────────────────────────────────────────────── */

boot().then(() => { if (state.pinSet && !state.locked) armIdle(); });
