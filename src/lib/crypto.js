import { parseJSON } from './safe.js';
/**
 * Web Crypto 보관소 — AES-GCM 256
 * ------------------------------------------------------------------
 * sessionStorage / localStorage 에 회기 초안·API 키를 **평문으로 두지 않습니다.**
 * 저장되는 값은 `{ v, iv, ct }` 봉투이고, 복호화 키는 다음 두 가지 중 하나입니다.
 *
 *   pin     : 4자리 PIN → PBKDF2-SHA256(150,000회) → AES-GCM 키.
 *             키는 메모리에만 있고, PIN과 salt로만 다시 만들 수 있습니다.
 *   session : PIN이 없을 때. 탭마다 새로 만든 256비트 난수 키.
 *             탭을 닫으면 키가 사라져 저장된 봉투도 함께 의미를 잃습니다.
 *
 * "이 브라우저에 저장"(키 보관)을 고르면, 키가 PIN에서 파생되지 않은 경우
 * 기기 키를 localStorage 에 함께 둡니다. 이때는 PIN을 설정하는 편이 더 안전합니다.
 *
 * Web Crypto(subtle)가 없는 아주 오래된 웹뷰에서는 난독화로 대체하고,
 * 그 사실을 `info().weak` 로 화면에 알립니다(암호화로 표기하지 않습니다).
 */

const NS = 'mg.v3.';
const K_SALT = NS + 'salt';
const K_VERIFIER = 'verifier';   // 실제 저장 키는 PREFIX + 'verifier'
const K_MODE = NS + 'mode';
const K_SESSION_KEY = NS + 'sk';
const K_DEVICE_KEY = NS + 'dk';
const PREFIX = NS + 'enc.';

const ITERATIONS = 150000;
const enc = new TextEncoder();
const dec = new TextDecoder();

const state = {
  key: null,          // CryptoKey (또는 약한 모드의 문자열 키)
  mode: 'none',       // 'pin' | 'session' | 'none'
  weak: false,
  cache: new Map(),   // name → 평문 문자열 (메모리, PIN 변경 시 재암호화용)
};

/* ── 인코딩 도우미 ─────────────────────────────────────────── */

function b64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 1) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}

function unb64(text) {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

const store = (which) => (which === 'local' ? window.localStorage : window.sessionStorage);

function read(which, key) {
  try { return store(which).getItem(key); } catch { return null; }
}

function write(which, key, value) {
  try {
    if (value == null) store(which).removeItem(key);
    else store(which).setItem(key, value);
  } catch { /* private mode / quota */ }
}

/* ── 키 ───────────────────────────────────────────────────── */

export function subtleOK() {
  return !!(typeof window !== 'undefined' && window.crypto && window.crypto.subtle && window.crypto.getRandomValues);
}

async function derivePinKey(pin, saltBytes) {
  const base = await window.crypto.subtle.importKey('raw', enc.encode(String(pin)), 'PBKDF2', false, ['deriveKey']);
  return window.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: saltBytes, iterations: ITERATIONS, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function importRawKey(bytes) {
  return window.crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function newSessionKey(persistTo) {
  const bytes = window.crypto.getRandomValues(new Uint8Array(32));
  const k = await importRawKey(bytes);
  write(persistTo || 'session', persistTo === 'local' ? K_DEVICE_KEY : K_SESSION_KEY, b64(bytes));
  return k;
}

async function loadStoredKey(which, name) {
  const raw = read(which, name);
  if (!raw) return null;
  try { return await importRawKey(unb64(raw)); } catch { return null; }
}

/* ── 약한 대체(구형 웹뷰) ─────────────────────────────────── */

function weakKeyOf(pin) {
  let h = 0x811c9dc5;
  const text = 'mg-v3:' + String(pin || '');
  for (let i = 0; i < text.length; i += 1) {
    h = (h ^ text.charCodeAt(i)) * 0x01000193;
    h = (h ^ (h >>> 13)) >>> 0;
  }
  return h >>> 0;
}

function weakCrypt(text, key, decrypting) {
  const bytes = decrypting ? unb64(text) : enc.encode(text);
  const out = new Uint8Array(bytes.length);
  let s = key >>> 0;
  for (let i = 0; i < bytes.length; i += 1) {
    s = (s * 1664525 + 1013904223) >>> 0;
    out[i] = bytes[i] ^ (s >>> 24);
  }
  return decrypting ? dec.decode(out) : b64(out);
}

/* ── 봉투 ─────────────────────────────────────────────────── */

async function seal(plain) {
  if (!state.key) return null;
  if (state.weak) {
    return JSON.stringify({ v: 1, weak: true, ct: weakCrypt(plain, state.key, false) });
  }
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const ct = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, state.key, enc.encode(plain));
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct) });
}

async function unseal(envelope) {
  if (!envelope) return null;
  let env;
  try { env = JSON.parse(envelope); } catch { return null; }
  if (!env || !state.key) return null;
  if (env.weak || state.weak) {
    try { return weakCrypt(env.ct, state.key, true); } catch { return null; }
  }
  try {
    const buf = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(env.iv) },
      state.key,
      unb64(env.ct)
    );
    return dec.decode(buf);
  } catch {
    return null;
  }
}

/* ── 공개 API ─────────────────────────────────────────────── */

/** 앱 부팅 시 1회. PIN 금고가 있으면 잠긴 상태로 시작합니다. */
export async function secureInit() {
  state.weak = !subtleOK();
  const mode = read('session', K_MODE) || 'none';
  if (mode === 'pin' && read('session', K_SALT)) {
    state.mode = 'pin';
    state.key = null;
    return info();
  }
  state.mode = 'session';
  if (state.weak) {
    state.key = weakKeyOf(read('session', K_SESSION_KEY) || String(Date.now()));
    write('session', K_SESSION_KEY, String(state.key));
  } else {
    state.key = (await loadStoredKey('session', K_SESSION_KEY)) || (await newSessionKey('session'));
  }
  return info();
}

export function info() {
  return {
    algorithm: state.weak ? 'obfuscation' : 'AES-GCM-256',
    derived: state.weak ? 'none' : 'PBKDF2-SHA256',
    iterations: state.weak ? 0 : ITERATIONS,
    mode: state.mode,
    unlocked: !!state.key,
    weak: state.weak,
  };
}

export function hasPin() {
  return state.mode === 'pin' && !!read('session', K_SALT);
}

export function isUnlocked() {
  return !!state.key;
}

export function requiresPin() {
  return state.mode === 'pin';
}

/** PIN 설정 → 그 PIN에서만 키가 파생되고, 지금까지의 보관값을 새 키로 다시 씁니다. */
export async function setPin(pin) {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  if (state.weak) {
    state.key = weakKeyOf(pin);
    state.weak = true;
  } else {
    state.key = await derivePinKey(pin, salt);
  }
  state.mode = 'pin';
  write('session', K_SALT, b64(salt));
  write('session', K_MODE, 'pin');
  await writeEnvelope(K_VERIFIER, 'mg-v3-ok', 'session');
  write('session', K_SESSION_KEY, null);   // PIN 금고로 옮겼으니 탭 키는 버립니다
  await reencrypt();
  return true;
}

/** 잠금 해제 — PIN이 맞을 때만 키가 메모리에 올라옵니다. */
export async function unlock(pin) {
  if (!hasPin()) return false;
  const salt = unb64(read('session', K_SALT));
  if (state.weak) {
    state.key = weakKeyOf(pin);
  } else {
    state.key = await derivePinKey(pin, salt);
  }
  const ok = await unseal(read('session', PREFIX + K_VERIFIER));
  if (ok !== 'mg-v3-ok') {
    state.key = null;
    return false;
  }
  return true;
}

/** PIN을 잊었을 때 — 암호문은 키 없이 풀 수 없으므로 함께 버립니다. */
export function forgetPin() {
  write('session', K_SALT, null);
  write('session', K_MODE, null);
  write('session', PREFIX + K_VERIFIER, null);
  state.mode = 'session';
  state.key = null;
}

export function lockNow() {
  state.cache.clear();
  state.key = null;
}

async function writeEnvelope(name, value, which) {
  const sealed = await seal(value);
  if (!sealed) return false;
  write(which, PREFIX + name, sealed);
  return true;
}

/**
 * 값을 암호화해 보관합니다.
 * @param {string} name  보관 이름 (draft, apikey …)
 * @param {string} value 평문(JSON 문자열 권장)
 * @param {'session'|'local'} which
 */
export async function put(name, value, which = 'session') {
  if (!state.key) return false;
  const text = String(value == null ? '' : value);
  state.cache.set(name, text);
  if (which === 'local') write('session', PREFIX + name, null);
  else write('local', PREFIX + name, null);
  return writeEnvelope(name, text, which);
}

export async function get(name, fallback = null, which = 'session') {
  if (!state.key) return fallback;
  if (state.cache.has(name)) return state.cache.get(name);
  const plain = await unseal(read(which, PREFIX + name));
  if (plain == null) return fallback;
  state.cache.set(name, plain);
  return plain;
}

export function getJSON(name, fallback, which = 'session') {
  return get(name, null, which).then((raw) => {
    if (raw == null) return fallback;
    return parseJSON(raw, fallback);
  });
}

export function putJSON(name, value, which = 'session') {
  return put(name, JSON.stringify(value), which);
}

export function drop(name) {
  state.cache.delete(name);
  write('session', PREFIX + name, null);
  write('local', PREFIX + name, null);
}

/** PIN을 바꾸거나 설정할 때 — 지금 메모리에 있는 값들을 새 키로 다시 봉인합니다. */
async function reencrypt() {
  const entries = [...state.cache.entries()];
  for (const [name, text] of entries) {
    const which = read('local', PREFIX + name) ? 'local' : 'session';
    await writeEnvelope(name, text, which);
  }
}

export function purge() {
  state.cache.clear();
  [window.sessionStorage, window.localStorage].forEach((s) => {
    try {
      Object.keys(s)
        .filter((k) => k.startsWith(NS))
        .forEach((k) => s.removeItem(k));
    } catch { /* ignore */ }
  });
}

export const CRYPTO_ENV = { PREFIX, NS, ITERATIONS };
