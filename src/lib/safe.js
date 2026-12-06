/**
 * 안전한 파싱·내보내기 유틸
 * ------------------------------------------------------------------
 * 1) JSON 프로토타입 오염 방어 — __proto__ / constructor / prototype 키를 버립니다.
 * 2) CSV 수식 인젝션 방어 — = + - @ \t \r 로 시작하는 셀은 ' 를 붙입니다.
 * 3) 마크다운/Word 셀용 이스케이프.
 */

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** 깊은 복사 + 위험 키 제거. 객체/배열이 아니면 그대로 돌려줍니다. */
export function sanitize(value, depth = 0) {
  if (depth > 12 || value == null) return value;
  if (Array.isArray(value)) return value.map((v) => sanitize(v, depth + 1));
  if (typeof value !== 'object') return value;
  const out = {};
  Object.keys(value).forEach((k) => {
    if (BAD_KEYS.has(k)) return;
    out[k] = sanitize(value[k], depth + 1);
  });
  return out;
}

/** JSON.parse + sanitize. 실패하면 fallback. */
export function parseJSON(text, fallback = null) {
  try {
    const raw = JSON.parse(text);
    return sanitize(raw);
  } catch {
    return fallback;
  }
}

/** 셀 하나를 CSV 규칙으로. 수식 인젝션 접두사와 따옴표를 함께 처리합니다. */
export function csvCell(value) {
  let s = value == null ? '' : String(value);
  s = s.replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+\-@\t]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function csvRow(cells) {
  return cells.map(csvCell).join(',');
}

/** 마크다운 문단용 — 수식으로 해석될 수 있는 접두사만 방어합니다. */
export function mdText(value) {
  let s = value == null ? '' : String(value);
  if (/^[=+@\t]/.test(s)) s = `'${s}`;
  return s;
}

/** 마크다운 표/문단 셀. = + @ 탭으로 시작하면 ' 를 붙이고, - 는 목록 기호와 겹치지 않게만 처리합니다. */
export function mdCell(value) {
  let s = value == null ? '' : String(value).replace(/\r\n|\r|\n/g, ' ');
  if (/^[=+@\t]/.test(s)) s = `'${s}`;
  return s.replace(/\|/g, '\\|');
}

/** 링크 href 허용 스킴 — javascript: / data: / vbscript: 차단 */
export function safeHref(url) {
  const s = String(url || '').trim();
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  return '#';
}

/** 사용자가 넣은 파일명에서 경로 문자 제거 */
export function safeFileName(name, fallback = 'file') {
  const base = String(name || '').split(/[\\/]/).pop() || fallback;
  const cleaned = base.replace(/[\u0000-\u001f<>:"|?*]/g, '').replace(/^\.+/, '').trim();
  return cleaned || fallback;
}
