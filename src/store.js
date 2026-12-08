/**
 * 로컬 상태 저장소
 * ------------------------------------------------------------------
 * 민감한 것(키, 사전, 회기 초안, PIN)은 sessionStorage 에만 둡니다.
 * - 탭을 닫으면 사라집니다. (Zero-retention 을 화면에서 약속한 그대로)
 * - localStorage 에는 언어·모델 같은 비민감 설정만 남깁니다.
 */

import { parseJSON } from './lib/safe.js';

const NS = 'mg.v2.';
const KEY_SETTINGS = NS + 'settings';
const KEY_PIN = NS + 'pin';
const KEY_DRAFT = NS + 'draft';
const KEY_KEY = NS + 'apikey';

const safe = {
  get(store, k) {
    try { return store.getItem(k); } catch { return null; }
  },
  set(store, k, v) {
    try { if (v == null) store.removeItem(k); else store.setItem(k, v); } catch { /* private mode */ }
  },
  json(store, k, fallback) {
    const raw = this.get(store, k);
    if (!raw) return fallback;
    return parseJSON(raw, fallback);
  },
};

export const DEFAULT_SETTINGS = {
  lang: 'ko',
  // 기록 모드: counseling | research | legal | hr | edu
  mode: 'counseling',
  // 기본: 무로그인 즉시 모드(로그인·키 없음) → 원하면 내 키(BYOK) · 자체 서버
  transport: 'instant',
  // 로컬 Whisper 크기: tiny(빠름) | base(정확) — 한국어는 base 가 기본
  localSttSize: 'base',
  // 전사 엔진: auto | deepgram(축어록·화자분리) | cloudflare(빠른정리) | openai(기존)
  sttEngine: 'auto',
  proxyBase: '/api',
  sttModel: 'gpt-4o-transcribe-diarize',
  llmModel: 'gpt-4o-mini',
  keyInMemory: true,
  customPii: { ko: [], en: [] },
  disabledRules: [],
  autoLockMin: 0,
  noteFormat: { ko: 'soap', en: 'soap' },
  fontScale: 'n',
  // 화면 테마 — 기본은 항상 라이트(토스 스타일). 다크는 사용자가 고를 때만.
  theme: 'light',
  character: 'sparrow',
  maskedDefault: true,
  numberingDefault: true,
};

// 지원하는 연결 방식. 예전 버전의 'puter'(무료 AI 로그인)처럼 더 이상 없는 값은
// 무로그인 즉시 모드로 되돌립니다 — 사용자가 캐시를 지우지 않아도 바로 적용됩니다.
export const TRANSPORTS = ['instant', 'byok', 'proxy'];

export function normalizeTransport(value) {
  return TRANSPORTS.includes(value) ? value : 'instant';
}

/**
 * 비민감 설정만 평문(localStorage)으로 읽습니다.
 * API 키·비식별화 사전·회기 초안은 lib/crypto.js 금고에서 꺼냅니다(부팅 시 비동기).
 */
export function loadSettings() {
  const stored = safe.json(window.localStorage, KEY_SETTINGS, {}) || {};
  const transport = normalizeTransport(stored.transport);
  const settings = {
    ...DEFAULT_SETTINGS,
    ...stored,
    transport,
    customPii: { ko: [], en: [] },
    noteFormat: { ...DEFAULT_SETTINGS.noteFormat, ...(stored.noteFormat || {}) },
    apiKey: '',
    deepgramKey: '',
    cfAccountId: '',
    cfToken: '',
  };
  if (stored.transport !== transport) {
    // 예전 버전이 남긴 연결 방식은 이 기기에 바로 덮어써 둡니다(다음 부팅부터 조용히).
    saveSettings(settings);
  }
  return settings;
}

export function saveSettings(settings) {
  // 키는 금고(AES-GCM)에만 — localStorage 평문에는 절대 남기지 않습니다.
  const { apiKey, deepgramKey, cfAccountId, cfToken, customPii, ...rest } = settings;
  safe.set(window.localStorage, KEY_SETTINGS, JSON.stringify(rest));
}

export function saveDraft(session) {
  if (!session) {
    safe.set(window.sessionStorage, KEY_DRAFT, null);
    return;
  }
  try {
    safe.set(window.sessionStorage, KEY_DRAFT, JSON.stringify(session));
  } catch (e) {
    // 용량 초과 — 초안 복구본만 포기하고 앱은 계속 동작합니다.
  }
}

export function loadDraft() {
  return safe.json(window.sessionStorage, KEY_DRAFT, null);
}

/* ── 화면 잠금 ─────────────────────────────────────────────── */

export function getPinHash() {
  return safe.get(window.sessionStorage, KEY_PIN) || '';
}

export async function hashPin(pin) {
  const text = 'mg-lock:' + String(pin);
  if (window.crypto && window.crypto.subtle) {
    try {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch { /* fall through */ }
  }
  // crypto.subtle 이 없는 환경(구형 웹뷰)을 위한 대체 해시. 기기 잠금 용도로만 씁니다.
  let h1 = 0x811c9dc5;
  let h2 = 0x1000193;
  for (let i = 0; i < text.length; i += 1) {
    h1 = (h1 ^ text.charCodeAt(i)) * 0x01000193;
    h2 = (h2 + text.charCodeAt(i) * (i + 7)) | 0;
  }
  return `f${(h1 >>> 0).toString(16)}${(h2 >>> 0).toString(16)}`;
}

export function setPinHash(hash) {
  safe.set(window.sessionStorage, KEY_PIN, hash || null);
}

/* ── 전체 삭제 ─────────────────────────────────────────────── */

export function wipeAll() {
  const kill = (store) => {
    try {
      Object.keys(store)
        .filter((k) => k.startsWith(NS))
        .forEach((k) => store.removeItem(k));
    } catch { /* ignore */ }
  };
  kill(window.localStorage);
  kill(window.sessionStorage);
  try {
    window.localStorage.clear();
    window.sessionStorage.clear();
  } catch { /* ignore */ }
}

/* ── 유틸 ─────────────────────────────────────────────────── */

export function uid(prefix = 'i') {
  return `${prefix}${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-3)}`;
}

export function clone(v) {
  return JSON.parse(JSON.stringify(v));
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nowHM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
