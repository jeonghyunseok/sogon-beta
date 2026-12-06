/**
 * 무료 AI 엔진 — Puter.js (키 입력 없음)
 * ------------------------------------------------------------------
 * 상담사가 토큰을 발급받지 않아도 바로 쓸 수 있게, Puter.js 의 무료 AI 를 1순위 엔진으로 씁니다.
 *   · 전사 : puter.ai.speech2txt(file, { model, response_format, chunking_strategy })
 *   · 정리 : puter.ai.chat(messages, { model, temperature, response_format })
 * 첫 사용 때 puter.auth.signIn() 으로 로그인 창이 한 번 뜹니다(무료 계정).
 *
 * 이 모듈이 지키는 선
 *   1) 앱 안의 미니앱 화면(window.__SG_MINI__)과 file:// 에서는 외부 스크립트를 부르지 않습니다.
 *      (그 화면은 네트워크가 막혀 있으므로, 조용히 "쓸 수 없음"으로 답합니다.)
 *   2) 스크립트를 못 불러와도 앱은 멈추지 않습니다. 부르는 쪽이 BYOK·샘플로 안내합니다.
 *   3) 음성은 전사 단계에서만 나가고, 텍스트는 마스킹된 것만 나갑니다(호출부 책임).
 */

const SDK_URL = 'https://js.puter.com/v2/';
const LOAD_TIMEOUT_MS = 12000;
const STT_MODEL = 'gpt-4o-transcribe-diarize';
const STT_FALLBACK = 'whisper-1';
const CHAT_MODEL = 'gpt-4o-mini';

let loadPromise = null;
let lastError = '';

export class PuterError extends Error {
  constructor(message, code = 'api') {
    super(message);
    this.name = 'PuterError';
    this.code = code;
  }
}

/** 이 환경에서 무료 AI 를 시도할 수 있는가(미니앱·file:// 제외) */
export function available() {
  if (typeof window === 'undefined') return false;
  if (window.__SG_MINI__) return false;
  try {
    return /^https?:$/.test(window.location.protocol);
  } catch {
    return false;
  }
}

export function sdk() {
  return (typeof window !== 'undefined' && window.puter) || null;
}

export function status() {
  return {
    available: available(),
    loaded: !!sdk(),
    error: lastError,
  };
}

/** 스크립트를 한 번만 불러옵니다. 실패하면 다음 호출에서 다시 시도합니다. */
export function preload() {
  if (!available()) {
    return Promise.reject(new PuterError('이 화면에서는 무료 AI를 쓸 수 없습니다.', 'unavailable'));
  }
  if (sdk()) return Promise.resolve(sdk());
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    let done = false;
    const finish = (ok, err) => {
      if (done) return;
      done = true;
      if (ok && sdk()) { lastError = ''; resolve(sdk()); return; }
      lastError = err || '무료 AI를 불러오지 못했습니다.';
      reject(new PuterError(lastError, 'unavailable'));
    };

    const el = document.createElement('script');
    el.src = SDK_URL;
    el.async = true;
    el.onload = () => finish(true);
    el.onerror = () => finish(false, '무료 AI(js.puter.com)를 불러오지 못했습니다. 네트워크를 확인하세요.');
    document.head.appendChild(el);

    setTimeout(() => finish(!!sdk(), '무료 AI 응답이 없습니다(시간 초과). 잠시 뒤 다시 시도하세요.'), LOAD_TIMEOUT_MS);
  }).catch((e) => {
    loadPromise = null;
    throw e;
  });

  return loadPromise;
}

export async function isSignedIn() {
  const p = await preload();
  try {
    return !!(p.auth && (await p.auth.isSignedIn()));
  } catch {
    return false;
  }
}

/** 필요하면 로그인 창을 한 번 띄웁니다. 사용자 클릭에서 이어지는 흐름이라 팝업이 허용됩니다. */
export async function ensureSignedIn() {
  const p = await preload();
  if (!p.auth) return true; // SDK 버전에 따라 auth 가 없을 수 있음 — 호출해 보고 판단
  try {
    if (await p.auth.isSignedIn()) return true;
  } catch { /* 아래 signIn 시도 */ }
  try {
    await p.auth.signIn();
  } catch (e) {
    throw new PuterError('무료 AI 로그인을 마치지 못했습니다. 다시 시도하거나 내 API 키로 실행하세요.', 'auth');
  }
  try {
    return !!(await p.auth.isSignedIn());
  } catch {
    return true;
  }
}

/* ── 전사 ─────────────────────────────────────────────────── */

function toSegments(payload) {
  if (!payload) return [];
  if (typeof payload === 'string') {
    return [{ start: 0, end: 0, speaker: 'c', text: payload.trim() }].filter((s) => s.text);
  }
  const label = (raw) => {
    const v = raw == null ? 'c' : String(raw);
    if (v === 'A' || v === 'counselor' || v === 'k' || v === '0') return 'k';
    if (v === 'B' || v === 'client' || v === 'c' || v === '1') return 'c';
    if (v === 'C' || v === 'D' || v === 'other' || v === 'x') return 'x';
    if (v === 'u') return 'u';
    return v; // E, F, 2, 3 … → 병합 단계에서 k/c/x/s4 로
  };
  const raw = payload.segments || payload.turns || payload.items || null;
  if (Array.isArray(raw)) {
    return raw
      .map((s) => ({
        start: Number(s.start || s.start_time || 0),
        end: Number(s.end || s.end_time || 0),
        speaker: label(s.speaker),
        text: String(s.text || s.content || '').trim(),
      }))
      .filter((s) => s.text);
  }
  if (typeof payload.text === 'string') {
    return [{ start: 0, end: 0, speaker: 'c', text: payload.text.trim() }].filter((s) => s.text);
  }
  return [];
}

/**
 * 음성 → 화자분리 발화. Puter 무료 AI 로 호출합니다.
 * @returns {{segments:{start:number,end:number,speaker:string,text:string}[], durationSec:number}}
 */
export async function transcribe({ blob, filename, lang = 'ko', onStage }) {
  if (!blob) throw new PuterError('음성이 없습니다.', 'empty');
  const p = await preload();
  await ensureSignedIn();

  // 화자분리 옵션은 백엔드에 따라 무시될 수 있습니다. 그래도 보내고, 결과 모양에 맞춰 정규화합니다.
  const name = filename || 'session.m4a';
  const type = blob.type || 'audio/m4a';
  const file = new File([blob], name, { type });

  if (onStage) onStage('transcribe');

  const attempts = [
    { model: STT_MODEL, response_format: 'diarized_json', chunking_strategy: 'auto', language: lang },
    { model: STT_FALLBACK, response_format: 'verbose_json', language: lang },
    { model: STT_FALLBACK, language: lang },
  ];

  let lastErr = null;
  for (const opts of attempts) {
    try {
      const payload = await p.ai.speech2txt(file, opts);
      const segments = toSegments(payload);
      if (segments.length) {
        if (onStage) onStage('transcribed', segments.length);
        const durationSec = Number(payload && payload.duration) || segments[segments.length - 1].end || 0;
        return { segments, durationSec, engine: 'puter', model: opts.model };
      }
      lastErr = new PuterError(lang === 'ko' ? '전사된 발화가 없습니다.' : 'No speech was transcribed.', 'empty');
    } catch (e) {
      lastErr = e;
      // 입력 크기 초과는 재시도해도 같습니다.
      const code = e && (e.code || (e.error && e.error.code));
      if (code === 'input_too_large') break;
    }
  }

  const message = lastErr && lastErr.message ? lastErr.message : '무료 AI 전사에 실패했습니다.';
  throw new PuterError(message, 'stt_failed');
}

/* ── 정리(일지·개념화·기법) ────────────────────────────────── */

/**
 * 채팅 완성. messages 는 [{role, content}] 형태이며, content 에는 마스킹된 텍스트만 넣으세요.
 * @returns {string} 모델이 돌려준 본문 텍스트
 */
export async function chat({ messages, model = CHAT_MODEL, temperature = 0.3, json = true }) {
  const p = await preload();
  await ensureSignedIn();
  const opts = { model, temperature };
  if (json) opts.response_format = { type: 'json_object' };

  let res;
  try {
    res = await p.ai.chat(messages, opts);
  } catch (e) {
    throw new PuterError(e && e.message ? e.message : '무료 AI 호출에 실패했습니다.', 'chat_failed');
  }

  if (typeof res === 'string') return res;
  const text = (res && res.message && res.message.content) || (res && typeof res.toString === 'function' ? String(res) : '');
  return String(text || '');
}

export const models = { stt: STT_MODEL, sttFallback: STT_FALLBACK, chat: CHAT_MODEL };
