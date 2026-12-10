/**
 * 이 기기 전사 엔진 — 미리 내려받기
 * ------------------------------------------------------------------
 * 파일 업로드 전사에 쓰는 Whisper 모델(약 44~76MB)을 회기 도중에 받느라 기다리지 않도록,
 * 앱을 처음 열 때 한 번 물어보고 동의하면 미리 받아 둡니다.
 *
 *   · '나중에'를 골라도, 내려받기가 실패해도 앱의 다른 기능은 그대로 동작합니다.
 *   · 언제든 설정 › 이 기기 전사 엔진, 또는 녹음·파일 화면에서 다시 받을 수 있습니다.
 *   · 받은 파일은 브라우저 캐시에 남아, 다음에는 다시 받지 않습니다(중간에 끊기면 이어받음).
 *   · 진행률은 '받은 바이트 / 전체 바이트'로 셉니다 — 허깅페이스 응답에 Content-Length 가
 *     없어도 숫자가 튀지 않습니다.
 */
import { MODELS, modelBytes, modelFor, modelReady, clearModel, downloadModel, ModelError } from './model-files.js';
import { preloadWhisper, releaseWhisper } from './stt-local.js';

const KEY = 'sogon.engine.pref.v1';
/** 화면 안내에 쓰는 크기(위 MODELS 의 실제 합계 기준). */
export const ENGINE_SIZE = { ko: '약 76MB', en: '약 42MB' };

const listeners = new Set();

/**
 * status: 'idle' | 'checking' | 'downloading' | 'warming' | 'ready' | 'error'
 * pct: 0~100 · loaded/total: 바이트 · speed: 바이트/초 · eta: 초
 */
const state = {
  decision: '',
  status: 'idle',
  size: 'base',
  pct: 0,
  loaded: 0,
  total: 0,
  filesDone: 0,
  filesTotal: 0,
  file: '',
  speed: 0,
  eta: 0,
  error: '',
  errorCode: '',
  startedAt: 0,
  finishedAt: 0,
};

const MB = 1048576;

function readPref() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

function writePref(patch) {
  try {
    const cur = readPref() || {};
    localStorage.setItem(KEY, JSON.stringify({ ...cur, ...patch, at: Date.now() }));
  } catch {
    /* 저장을 못 해도 이번 세션에서는 동작합니다. */
  }
}

function emit() {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch {
      /* 구독자 오류가 다운로드를 멈추지 않게 */
    }
  });
}

export function engineState() {
  return state;
}

export function engineSubscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function resetNumbers() {
  state.pct = 0;
  state.loaded = 0;
  state.total = 0;
  state.filesDone = 0;
  state.filesTotal = 0;
  state.file = '';
  state.speed = 0;
  state.eta = 0;
}

/** 앱 시작 때 한 번 — 저장된 선택을 읽고, 실제 파일이 남아 있는지 조용히 확인합니다. */
export function engineInit() {
  const pref = readPref();
  state.decision = pref && (pref.decision === 'yes' || pref.decision === 'later') ? pref.decision : '';
  state.size = pref && pref.size === 'tiny' ? 'tiny' : 'base';
  if (pref && pref.ready) {
    state.status = 'ready';
    state.pct = 100;
    state.loaded = modelBytes(state.size);
    state.total = state.loaded;
    state.filesTotal = modelFor(state.size).files.length;
    state.filesDone = state.filesTotal;
    state.decision = state.decision || 'yes';
    // 브라우저가 캐시를 비웠을 수 있으니 확인은 따로(화면을 막지 않게).
    setTimeout(() => { engineVerify(); }, 400);
  } else {
    state.status = 'idle';
    resetNumbers();
  }
  emit();
  return state;
}

/** 저장된 '준비됨'과 실제 캐시가 맞는지 확인합니다. 지워졌으면 다시 받으라고 알립니다. */
export async function engineVerify() {
  if (state.status === 'downloading' || state.status === 'warming') return state.status === 'ready';
  if (state.status === 'checking') return false;
  const prev = state.status;
  state.status = 'checking';
  emit();
  let ok = false;
  try {
    ok = await modelReady(state.size);
  } catch {
    ok = false;
  }
  if (ok) {
    const pref = readPref();
    if (prev !== 'ready' || !(pref && pref.ready)) writePref({ ready: true, size: state.size, decision: state.decision === 'later' ? 'later' : 'yes' });
    state.status = 'ready';
    state.pct = 100;
    state.loaded = modelBytes(state.size);
    state.total = state.loaded;
    state.filesTotal = modelFor(state.size).files.length;
    state.filesDone = state.filesTotal;
    state.error = '';
    state.errorCode = '';
  } else if (prev === 'ready' || prev === 'error') {
    // 캐시가 지워졌거나 모델이 없다 — 조용히 '아직 안 받음'으로 되돌립니다.
    state.status = state.errorCode === 'evicted' || prev === 'ready' ? 'error' : prev;
    state.errorCode = 'evicted';
    state.error = 'saved-model-missing';
    writePref({ ready: false });
    resetNumbers();
  } else {
    state.status = prev === 'checking' ? 'idle' : prev;
  }
  emit();
  return ok;
}

/** 설정에서 모델 크기(base↔tiny)를 바꿨을 때 — 상태를 그 모델 기준으로 다시 봅니다. */
export function engineSyncSize(size) {
  const next = size === 'tiny' ? 'tiny' : 'base';
  if (next === state.size) return state;
  state.size = next;
  if (state.status !== 'downloading' && state.status !== 'warming') {
    state.status = 'idle';
    resetNumbers();
    state.error = '';
    state.errorCode = '';
    emit();
    setTimeout(() => { engineVerify(); }, 60);
  }
  return state;
}

/** '지금 내려받기'(yes) · '나중에 받기'(later) */
export function engineDecide(choice) {
  state.decision = choice === 'yes' ? 'yes' : 'later';
  writePref({ decision: state.decision });
  emit();
}

/** 진행 중인 내려받기를 멈춥니다(받은 파일은 캐시에 남아 다음에 이어서). */
let currentAbort = null;
export function engineCancel() {
  if (currentAbort) {
    try { currentAbort.abort(); } catch { /* ignore */ }
  }
}

export function engineReset() {
  state.decision = '';
  state.status = 'idle';
  resetNumbers();
  state.error = '';
  state.errorCode = '';
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
  emit();
}

/** 내려받은 모델 파일을 지웁니다(저장 공간 회수). */
export async function engineClear() {
  try { await clearModel(state.size); } catch { /* ignore */ }
  try { releaseWhisper(); } catch { /* ignore */ }
  writePref({ ready: false });
  state.status = 'idle';
  resetNumbers();
  state.error = '';
  state.errorCode = '';
  emit();
}

function humanError(e) {
  const code = (e && e.code) || 'network';
  const map = {
    network: ['network', '연결이 끊겼어요'],
    timeout: ['timeout', '내려받기가 멈췄어요'],
    missing: ['missing', '받아쓰기 파일을 찾지 못했어요'],
    denied: ['denied', '서버가 내려받기를 거부했어요'],
    busy: ['busy', '서버가 잠시 붐벼요'],
    quota: ['quota', '브라우저 저장 공간이 부족해요'],
    cache: ['cache', '브라우저에 저장하지 못했어요'],
    cdn: ['cdn', '받아쓰기 프로그램을 불러오지 못했어요'],
    model: ['model', '이 기기에서 받아쓰기를 시작하지 못했어요'],
    abort: ['abort', '멈췄어요'],
  };
  return map[code] || ['network', '내려받지 못했어요'];
}

/**
 * 모델 파일을 받습니다. 이미 받았으면 즉시 ready.
 * size: 'base'(정확) | 'tiny'(가벼움)
 */
export async function engineDownload(lang = 'ko', size = state.size) {
  if (state.status === 'downloading' || state.status === 'warming') return state;
  const sizeKey = size === 'tiny' ? 'tiny' : 'base';
  const model = modelFor(sizeKey);
  const abort = new AbortController();
  currentAbort = abort;

  state.size = sizeKey;
  state.status = 'downloading';
  resetNumbers();
  state.total = modelBytes(sizeKey);
  state.filesTotal = model.files.length;
  state.error = '';
  state.errorCode = '';
  state.startedAt = Date.now();
  state.finishedAt = 0;
  emit();

  let sta = 0;
  const speedAt = { t: Date.now(), bytes: 0 };
  try {
    await downloadModel({
      size: sizeKey,
      signal: abort.signal,
      onProgress: (p) => {
        if (!p) return;
        if (typeof p.loaded === 'number') state.loaded = p.loaded;
        if (typeof p.total === 'number' && p.total) state.total = p.total;
        if (typeof p.fileIndex === 'number') state.filesDone = Math.min(p.fileIndex, model.files.length);
        if (p.file) state.file = p.file;
        if (p.stage === 'direct') {
          // 캐시를 못 쓰는 화면 — transformers 가 직접 받습니다. 퍼센트 대신 '받는 중'만.
          state.file = '';
        }
        const now = Date.now();
        const dt = (now - speedAt.t) / 1000;
        if (dt >= 0.6) {
          const delta = state.loaded - speedAt.bytes;
          const inst = delta / dt;
          state.speed = state.speed ? state.speed * 0.6 + inst * 0.4 : inst;
          speedAt.t = now;
          speedAt.bytes = state.loaded;
        }
        const total = state.total || 0;
        state.pct = total ? Math.max(0, Math.min(99, (state.loaded / total) * 100)) : 0;
        state.eta = state.speed > 8192 && total > state.loaded ? Math.round((total - state.loaded) / state.speed) : 0;
        emit();
      },
    });
    if (abort.signal.aborted) throw Object.assign(new Error('aborted'), { code: 'abort' });

    // ③ 완전히 받은 뒤에만 '준비' — 모델을 실제로 열어 봅니다.
    state.status = 'warming';
    state.pct = 100;
    state.loaded = state.total;
    emit();
    await preloadWhisper({ lang: lang === 'en' ? 'en' : 'ko', size: sizeKey });
    state.status = 'ready';
    state.pct = 100;
    state.file = '';
    state.speed = 0;
    state.eta = 0;
    state.finishedAt = Date.now();
    writePref({ ready: true, size: sizeKey, decision: state.decision === 'later' ? 'later' : 'yes' });
    emit();
  } catch (e) {
    const code = (e && e.code) || (e instanceof ModelError ? e.code : 'network');
    state.status = 'error';
    state.errorCode = code;
    state.error = String((e && e.message) || code).slice(0, 120);
    state.speed = 0;
    state.eta = 0;
    writePref({ ready: false, size: sizeKey });
    emit();
  } finally {
    if (currentAbort === abort) currentAbort = null;
  }
  return state;
}

/** 전사 중 모델·CDN 문제로 실패했을 때 — 화면의 엔진 줄이 '다시 시도/가벼운 모델'을 보여 주도록 기록합니다. */
export function engineFail(code, message) {
  const known = ['network', 'timeout', 'missing', 'denied', 'busy', 'quota', 'cache', 'cdn', 'model', 'abort'].includes(code);
  state.status = 'error';
  state.errorCode = known ? code : 'model';
  state.error = String(message || code || '').slice(0, 120);
  state.speed = 0;
  state.eta = 0;
  emit();
}

/** 사람이 읽는 한 줄 상태. */
export function engineLabel(lang = 'ko', st = state) {
  if (st.status === 'ready') return lang === 'en' ? 'Ready' : '준비됨';
  if (st.status === 'warming') return lang === 'en' ? 'Finishing' : '마무리 중';
  if (st.status === 'checking') return lang === 'en' ? 'Checking' : '확인 중';
  if (st.status === 'downloading') return lang === 'en' ? 'Downloading' : '내려받는 중';
  if (st.status === 'error') return lang === 'en' ? 'Not downloaded' : '내려받지 못함';
  return lang === 'en' ? 'Not downloaded yet' : '아직 받지 않음';
}

/** 내려받은 양 표기 — 폭이 흔들리지 않게 자리수를 고정합니다. */
export function engineMB(st = state) {
  if (!st.total) return '';
  const mb = (n) => (n / MB).toFixed(1);
  return `${mb(st.loaded)} / ${mb(st.total)} MB`;
}

/** 초 → '약 1분 20초' */
export function humanEta(sec, lang = 'ko') {
  const s = Math.max(0, Math.round(sec));
  if (!s) return '';
  if (s < 60) return lang === 'en' ? `${s}s left` : `약 ${s}초`;
  const m = Math.floor(s / 60);
  if (m < 60) return lang === 'en' ? `about ${m} min left` : `약 ${m}분`;
  const h = Math.floor(m / 60);
  return lang === 'en' ? `about ${h} h left` : `약 ${h}시간`;
}

/** 진행 속도 — '2.1 MB/s' */
export function engineSpeed(st = state) {
  if (!st.speed || st.speed < 1024) return '';
  const mb = st.speed / MB;
  if (mb >= 0.1) return `${mb.toFixed(1)} MB/s`;
  return `${Math.round(st.speed / 1024)} KB/s`;
}
