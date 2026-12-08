/**
 * 이 기기 전사 엔진 — 미리 내려받기
 * ------------------------------------------------------------------
 * 파일 업로드 전사에 쓰는 Whisper 모델(수십 MB)을 회기 도중에 받느라 기다리지 않도록,
 * 앱을 처음 열 때 한 번 물어보고 동의하면 백그라운드에서 미리 받아 둡니다.
 *
 *   · '나중에'를 고르거나 실패해도 앱의 다른 기능은 그대로 동작합니다.
 *   · 언제든 설정 › 이 기기 전사 엔진, 또는 녹음·파일 화면에서 다시 내려받을 수 있습니다.
 *   · 받은 파일은 브라우저 캐시(transformers.js useBrowserCache)에 남아, 다음에는 다시 받지 않습니다.
 */

const KEY = 'sogon.engine.pref.v1';
/** 대략적인 크기 — 화면 안내에만 씁니다(기기·모델에 따라 다름). */
export const ENGINE_SIZE = { ko: '약 80MB', en: '약 40MB' };

const listeners = new Set();

/** decision: '' | 'yes' | 'later' · status: 'idle' | 'downloading' | 'ready' | 'error' */
const state = {
  decision: '',
  status: 'idle',
  pct: 0,
  loaded: 0,
  total: 0,
  file: '',
  error: '',
  startedAt: 0,
  finishedAt: 0,
};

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

/** 앱 시작 때 한 번 — 저장된 선택과 준비 상태를 읽습니다. */
export function engineInit() {
  const pref = readPref();
  if (!pref) {
    state.decision = '';
    state.status = 'idle';
    return state;
  }
  state.decision = pref.decision === 'yes' || pref.decision === 'later' ? pref.decision : '';
  state.status = pref.ready ? 'ready' : state.decision === 'yes' ? 'error' : 'idle';
  if (pref.ready) state.pct = 100;
  emit();
  return state;
}

/** '지금 내려받기'(yes) · '나중에 받기'(later) */
export function engineDecide(choice) {
  state.decision = choice === 'yes' ? 'yes' : 'later';
  writePref({ decision: state.decision });
  emit();
}

export function engineReset() {
  state.decision = '';
  state.status = 'idle';
  state.pct = 0;
  state.loaded = 0;
  state.total = 0;
  state.error = '';
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
  emit();
}

/** 기본 다운로더 — transformers.js Whisper 모델을 브라우저 캐시에 받습니다. */
async function defaultDownloader({ lang, onProgress }) {
  const stt = await import('./stt-local.js');
  return stt.preloadWhisper({ lang: lang === 'en' ? 'en' : 'ko', onProgress });
}

/**
 * 모델 파일을 받습니다. 이미 받았으면 즉시 ready.
 * downloader 는 테스트·대체 경로용으로 갈아 끼울 수 있습니다(기본은 Whisper 사전 로드).
 */
export async function engineDownload(lang = 'ko', downloader = defaultDownloader) {
  if (state.status === 'downloading') return state;
  state.status = 'downloading';
  state.pct = 0;
  state.loaded = 0;
  state.total = 0;
  state.error = '';
  state.startedAt = Date.now();
  emit();

  try {
    await downloader({
      lang: lang === 'en' ? 'en' : 'ko',
      onProgress: (p) => {
        if (!p) return;
        if (p.stage === 'download') {
          state.pct = Math.max(state.pct, Math.min(99, Number(p.pct) || 0));
          state.loaded = Number(p.loaded) || state.loaded;
          state.total = Number(p.total) || state.total;
          state.file = p.file || state.file;
          emit();
        } else if (p.stage === 'ready') {
          state.status = 'ready';
          state.pct = 100;
          state.finishedAt = Date.now();
          writePref({ ready: true, decision: state.decision === 'later' ? 'later' : 'yes' });
          emit();
        }
      },
    });
    if (state.status !== 'ready') {
      state.status = 'ready';
      state.pct = 100;
      state.finishedAt = Date.now();
      writePref({ ready: true, decision: state.decision === 'later' ? 'later' : 'yes' });
      emit();
    }
  } catch (e) {
    state.status = 'error';
    state.error = String((e && e.message) || e || 'download failed').slice(0, 160);
    emit();
  }
  return state;
}

/** 사람이 읽는 한 줄 상태. */
export function engineLabel(lang = 'ko', st = state) {
  if (st.status === 'ready') return lang === 'en' ? 'Ready' : '준비됨';
  if (st.status === 'downloading') return lang === 'en' ? 'Downloading' : '내려받는 중';
  if (st.status === 'error') return lang === 'en' ? 'Not downloaded' : '내려받지 못함';
  return lang === 'en' ? 'Not downloaded yet' : '아직 받지 않음';
}

/** 내려받은 양 표기 — 폭이 흔들리지 않게 자리수를 고정합니다. */
export function engineMB(st = state) {
  if (!st.total) return '';
  const mb = (n) => (n / 1024 / 1024).toFixed(1);
  return `${mb(st.loaded)} / ${mb(st.total)} MB`;
}
