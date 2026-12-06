/**
 * Deepgram Nova-3 — 화자분리 축어록 엔진
 * ------------------------------------------------------------------
 * OpenAI 화자분리 모델(gpt-4o-transcribe-diarize)은 2027-02-26 서비스 종료 예정입니다.
 * 소곤의 축어록은 Deepgram Nova-3 으로 옮길 수 있게 같은 인터페이스를 갖습니다.
 *   · 한국어·영어, diarize=true → utterances 의 speaker 로 화자를 나눕니다.
 *   · 키는 브라우저 금고(BYOK) 또는 서버 환경변수(프록시)에만 있습니다.
 *
 * 응답 정규화 결과: { segments:[{start,end,speaker,text}], durationSec, engine:'deepgram' }
 * speaker 는 Deepgram 의 화자 번호(0,1,2…) 문자열이며, 병합 단계에서 k/c/x 로 매핑합니다.
 */

export const DEEPGRAM_MODEL = 'nova-3';
const ENDPOINT = 'https://api.deepgram.com/v1/listen';

export function deepgramKey(settings) {
  return String((settings && settings.deepgramKey) || '').trim();
}

export function deepgramReady(settings) {
  return !!deepgramKey(settings);
}

/** 요청 URL — 테스트에서도 같은 함수를 씁니다. */
export function deepgramUrl(lang = 'ko') {
  const q = new URLSearchParams({
    model: DEEPGRAM_MODEL,
    language: lang === 'ko' ? 'ko' : 'en',
    diarize: 'true',
    utterances: 'true',
    smart_format: 'true',
    punctuate: 'true',
    filler_words: 'false',
  });
  return `${ENDPOINT}?${q.toString()}`;
}

/** 단어 배열 → 발화 묶음 (화자가 바뀌는 지점에서 자름) */
function wordsToSegments(words) {
  const out = [];
  let cur = null;
  (words || []).forEach((w) => {
    if (!w || typeof w.start !== 'number') return;
    const speaker = String(w.speaker == null ? 0 : w.speaker);
    const text = String(w.punctuated_word || w.word || '').trim();
    if (!text) return;
    if (!cur || cur.speaker !== speaker) {
      cur = { start: w.start, end: w.end == null ? w.start : w.end, speaker, text };
      out.push(cur);
    } else {
      cur.text = `${cur.text} ${text}`.replace(/\s+([,.!?])/g, '$1');
      cur.end = w.end == null ? cur.end : w.end;
    }
  });
  return out;
}

/** Deepgram 응답 → 표준 세그먼트 */
export function normalizeDeepgram(payload) {
  const results = (payload && payload.results) || {};
  const utterances = Array.isArray(results.utterances) ? results.utterances : [];
  let segments;
  if (utterances.length) {
    segments = utterances
      .map((u) => ({
        start: Number(u.start || 0),
        end: Number(u.end || 0),
        speaker: String(u.speaker == null ? 0 : u.speaker),
        text: String(u.transcript || '').trim(),
      }))
      .filter((s) => s.text);
  } else {
    const alt = (((results.channels || [])[0] || {}).alternatives || [])[0] || {};
    segments = wordsToSegments(alt.words || []);
    if (!segments.length && alt.transcript) {
      segments = [{ start: 0, end: 0, speaker: '0', text: String(alt.transcript).trim() }];
    }
  }
  const durationSec = Number(results.duration || (segments.length ? segments[segments.length - 1].end : 0)) || 0;
  return { segments, durationSec };
}

export async function transcribeDeepgram({ blob, lang = 'ko', key, signal }) {
  if (!key) throw new Error('Deepgram key missing');
  const res = await fetch(deepgramUrl(lang), {
    method: 'POST',
    headers: {
      Authorization: `Token ${key}`,
      'Content-Type': blob.type || 'audio/wav',
    },
    body: blob,
    signal,
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      message = (body && body.err_msg) || (body && body.error && body.error.message) || message;
    } catch { /* keep */ }
    const err = new Error(message);
    err.status = res.status;
    err.code = res.status === 401 || res.status === 403 ? 'auth' : 'stt_failed';
    throw err;
  }
  const payload = await res.json();
  return { ...normalizeDeepgram(payload), engine: 'deepgram', model: DEEPGRAM_MODEL };
}
