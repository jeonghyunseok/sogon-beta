/**
 * 파일 위생 — 업로드 파일명 비식별화
 * ------------------------------------------------------------------
 * `김서연_3회기.m4a` 처럼 이름·연락처가 들어간 파일명은 기록에 그대로 남습니다.
 * 메모리에 올리는 즉시 `session_20261206_01.m4a` 로 바꾸고, 원래 이름은
 * 화면·전송·내보내기 어디에도 쓰지 않습니다(경고만 남깁니다).
 */

const EXT_RE = /\.([a-z0-9]{2,5})$/i;
const SAFE_EXT = new Set(['mp3', 'm4a', 'wav', 'webm', 'ogg', 'oga', 'mp4', 'aac', 'flac', 'opus', 'amr', '3gp']);

export function extOf(name) {
  const m = String(name || '').match(EXT_RE);
  const ext = m ? m[1].toLowerCase() : 'm4a';
  return SAFE_EXT.has(ext) ? ext : 'm4a';
}

function stamp(dateISO) {
  const iso = dateISO || new Date().toISOString().slice(0, 10);
  return String(iso).replace(/-/g, '');
}

/** 내부 표시·전송용 이름 — 날짜와 순번만 남깁니다. */
export function deidentifyFilename(original, dateISO, index = 1) {
  const n = String(index || 1).padStart(2, '0');
  return `session_${stamp(dateISO)}_${n}.${extOf(original)}`;
}

const GENERIC = /^(recording|record|audio|voice|memo|session|new[-_ ]?recording|untitled|clip|take|회의|상담|녹음)[-_ ]?[\d-]*$/i;

/**
 * 원래 파일명이 개인을 가리킬 수 있는지 판단합니다.
 * 한글 이름·숫자 4자리 이상(연락처·생년월일)·@·'-'로 이어진 이름 덩어리를 봅니다.
 */
export function looksIdentifying(name) {
  const base = String(name || '').replace(EXT_RE, '').trim();
  if (!base) return false;
  if (GENERIC.test(base)) return false;
  if (/@/.test(base)) return true;                       // 이메일
  if (/\d{4,}/.test(base)) return true;                  // 전화·생년월일·환자번호
  if (/[가-힣]/.test(base)) return true;                 // 한글 이름/기관
  if (/^[A-Z][a-z]+[-_ ][A-Z][a-z]+/.test(base)) return true; // Maya-Brenner
  return false;
}

/** 경고 문구에 쓸 짧은 요약 (원문 전체를 화면에 다시 남기지 않습니다) */
export function describeFilenameRisk(name) {
  const base = String(name || '');
  if (/@/.test(base)) return 'email';
  if (/\d{4,}/.test(base)) return 'number';
  if (/[가-힣]/.test(base)) return 'korean-name';
  return 'person-name';
}
