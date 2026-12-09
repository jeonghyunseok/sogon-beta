/**
 * 무로그인 즉시 엔진 — Pollinations (텍스트) + 로컬 폴백
 * ------------------------------------------------------------------
 * Pollinations 의 OpenAI 호환 엔드포인트는 로그인·API 키·서버 없이
 * 브라우저에서 바로 호출할 수 있습니다(CORS 허용).
 *
 *    POST https://text.pollinations.ai/openai
 *
 * 반드시 비식별화(redact)가 끝난 텍스트만 보냅니다 — 호출하는 쪽(pipeline)의 책임입니다.
 * 요청이 402/429/타임아웃/오프라인으로 실패하면 예외를 던지고,
 * pipeline 이 로컬 규칙 기반 엔진으로 즉시 폴백합니다.
 */

export const POLLINATIONS = 'https://text.pollinations.ai/openai';

/** 한 번에 보낼 수 있는 글자 수 — 요청 본문 기준(안전 여유 포함) */
export const MAX_CHARS = 15000;

export class InstantError extends Error {
  constructor(message, code, status) {
    super(message || 'instant request failed');
    this.code = code || 'instant';
    this.status = status || 0;
  }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function trimPayload(text) {
  const s = String(text || '');
  if (s.length <= MAX_CHARS) return s;
  const head = Math.floor(MAX_CHARS * 0.72);
  const tail = MAX_CHARS - head - 40;
  return `${s.slice(0, head)}\n\n[…긴 축어록 일부 생략…]\n\n${s.slice(-tail)}`;
}

/**
 * Pollinations 에 OpenAI 형식으로 요청하고 message.content 를 돌려줍니다.
 * @param {{messages:Array, temperature?:number, json?:boolean, signal?:AbortSignal, timeoutMs?:number, model?:string}} p
 */
export async function chatInstant({ messages, temperature = 0.3, json = true, signal, timeoutMs = 45000, model = 'openai', models = ['openai'] } = {}) {
  if (!messages || !messages.length) throw new InstantError('empty messages', 'empty');

  const lastUser = [...messages].reverse().find((m) => m && m.role === 'user');
  if (lastUser) lastUser.content = trimPayload(lastUser.content);

  const body = {
    model,
    messages,
    temperature,
    stream: false,
  };
  if (json) body.response_format = { type: 'json_object' };

  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  if (signal) {
    if (signal.aborted) throw new InstantError('aborted', 'abort');
    signal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => ctl.abort(), timeoutMs);

  try {
    let res;
    let lastText = '';
    let lastRetry = 0;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        res = await fetch(POLLINATIONS, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: ctl.signal,
        });
      } catch (e) {
        if (e && e.name === 'AbortError') throw new InstantError('timeout', 'timeout');
        throw new InstantError(String(e && e.message ? e.message : e), 'network');
      }
      if (res.status === 402 || res.status === 429) {
        // 무료 한도 — 짧은 대기가 가능하면 기다렸다가, 아니면 다른 무료 모델로 바꿔 시도합니다.
        try { lastText = await res.text(); } catch { lastText = ''; }
        const hint = Number(res.headers.get('retry-after')) || Number((lastText.match(/retry after\s+(\d+)\s*s?/i) || [])[1]) || 0;
        lastRetry = hint || 45;
        const nextModel = models[attempt + 1];
        if (attempt < 2 && hint && hint <= 20) {
          await wait((hint + 1) * 1000);
          continue;
        }
        if (attempt < 2 && nextModel && nextModel !== body.model) {
          body.model = nextModel;
          continue;
        }
      }
      break;
    }

    if (!res.ok) {
      const code = res.status === 402 ? 'payment' : res.status === 429 ? 'rate_limited' : res.status >= 500 ? 'unavailable' : 'http';
      let msg = `HTTP ${res.status}`;
      try {
        const t = lastText || (await res.text());
        if (t) msg = t.slice(0, 160);
      } catch { /* keep */ }
      const err = new InstantError(msg, code, res.status);
      if (code === 'payment' || code === 'rate_limited') err.retryAfter = lastRetry || 45;
      throw err;
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content || typeof content !== 'string') throw new InstantError('empty completion', 'empty');
    return content;
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

/**
 * 모델 응답에서 JSON 객체를 꺼냅니다. 코드펜스·앞뒤 설명이 섞여도 동작합니다.
 * @returns {object|null}
 */
export function extractJson(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  const tryParse = (t) => {
    try {
      const v = JSON.parse(t);
      return v && typeof v === 'object' ? v : null;
    } catch { return null; }
  };
  const direct = tryParse(s);
  if (direct) return direct;

  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) {
    const v = tryParse(fence[1].trim());
    if (v) return v;
  }

  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) {
    const v = tryParse(s.slice(start, end + 1));
    if (v) return v;
  }
  return null;
}

/** 가벼운 연결 확인 — 모델 목록만 읽습니다(요청 본문 없음). */
export async function probeInstant(timeoutMs = 8000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const res = await fetch('https://text.pollinations.ai/models', { signal: ctl.signal });
    if (!res.ok) throw new InstantError(`HTTP ${res.status}`, 'http', res.status);
    const list = await res.json();
    return { ok: true, models: Array.isArray(list) ? list.map((m) => m.name || m).slice(0, 6) : [] };
  } catch (e) {
    if (e && e.name === 'AbortError') throw new InstantError('timeout', 'timeout');
    throw e instanceof InstantError ? e : new InstantError(String(e && e.message ? e.message : e), 'network');
  } finally {
    clearTimeout(timer);
  }
}
