/**
 * POST /api/chat/completions — 비식별화된 발화 → 일지·개념화·기법 제안 (Vercel 서버리스)
 *
 * 받은 본문을 검증한 뒤 OpenAI로 전달하고 응답만 돌려줍니다. 저장하지 않습니다.
 * - 모델 화이트리스트, 본문 크기·메시지 수·문자 수 제한
 * - __proto__ / constructor / prototype 키 제거
 * - 오류 메시지에 내부 스택·키·업스트림 원문을 그대로 노출하지 않음
 * - CORS 는 ALLOWED_ORIGIN 을 설정했을 때만 그 출처를 허용(기본 same-origin)
 */

const OPENAI = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const DEFAULT_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const MAX_BODY = 1.5 * 1024 * 1024;
const MAX_MESSAGES = 40;
const MAX_MESSAGE_CHARS = 60000;
const MAX_TOTAL_CHARS = 160000;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ALLOWED = new Set(
  String(process.env.ALLOWED_MODELS || 'gpt-4o-mini,gpt-4.1-mini,gpt-4o')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean)
);

const SEC = {
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
};

function originOf(request) {
  const allowed = String(process.env.ALLOWED_ORIGIN || '').trim();
  const origin = request && request.headers.get('origin');
  if (allowed && origin && origin === allowed) return allowed;
  return null;
}

const json = (data, status = 200, request) => {
  const headers = { 'content-type': 'application/json; charset=utf-8', ...SEC };
  const allow = originOf(request);
  if (allow) {
    headers['access-control-allow-origin'] = allow;
    headers.vary = 'Origin';
  }
  return new Response(JSON.stringify(data), { status, headers });
};

function clean(value, depth = 0) {
  if (depth > 8 || value == null) return value;
  if (Array.isArray(value)) return value.map((v) => clean(v, depth + 1));
  if (typeof value !== 'object') return value;
  const out = {};
  for (const k of Object.keys(value)) {
    if (BAD_KEYS.has(k)) continue;
    out[k] = clean(value[k], depth + 1);
  }
  return out;
}

function safeMessage(text) {
  return String(text == null ? '' : text)
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, 'sk-***')
    .slice(0, 240);
}

export const config = { maxDuration: 60 };

export async function POST(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > MAX_BODY) {
    return json({ error: '요청 본문이 너무 큽니다.', code: 'too_large' }, 413, request);
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return json(
      {
        error: '서버에 OPENAI_API_KEY가 없습니다. Vercel 환경변수에 키를 넣거나 앱에서 BYOK로 전환하세요.',
        code: 'no_key',
      },
      503,
      request
    );
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) {
    return json({ error: '요청 본문이 너무 큽니다(1.5MB). 회기를 나눠 주세요.', code: 'too_large' }, 413, request);
  }

  let parsed;
  try {
    parsed = clean(JSON.parse(raw || '{}'));
  } catch {
    return json({ error: 'JSON 본문을 읽지 못했습니다.', code: 'bad_json' }, 400, request);
  }

  const messages = Array.isArray(parsed.messages) ? parsed.messages : [];
  if (!messages.length || messages.length > MAX_MESSAGES) {
    return json({ error: 'messages 가 필요합니다.', code: 'bad_request' }, 400, request);
  }

  let total = 0;
  const safeMessages = [];
  for (const m of messages) {
    const role = m && m.role;
    const content = m && typeof m.content === 'string' ? m.content : '';
    if (!['system', 'user', 'assistant'].includes(role)) {
      return json({ error: '허용되지 않은 메시지 역할입니다.', code: 'bad_request' }, 400, request);
    }
    if (content.length > MAX_MESSAGE_CHARS) {
      return json({ error: '메시지가 너무 깁니다.', code: 'too_large' }, 413, request);
    }
    total += content.length;
    safeMessages.push({ role, content });
  }
  if (total > MAX_TOTAL_CHARS) {
    return json({ error: '전체 메시지가 너무 깁니다. 회기를 나눠 주세요.', code: 'too_large' }, 413, request);
  }

  const model = typeof parsed.model === 'string' && parsed.model ? parsed.model : DEFAULT_MODEL;
  if (!ALLOWED.has(model)) {
    return json({ error: '허용되지 않은 모델입니다.', code: 'model_not_allowed' }, 400, request);
  }

  const body = {
    model,
    messages: safeMessages,
    temperature: Math.min(1, Math.max(0, Number(parsed.temperature) || 0.3)),
    max_tokens: Math.min(4000, Math.max(64, Number(parsed.max_tokens || parsed.max_completion_tokens) || Number(process.env.MAX_OUTPUT_TOKENS || 4000))),
  };
  if (parsed.response_format && parsed.response_format.type === 'json_object') {
    body.response_format = { type: 'json_object' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 56000);
  let res;
  try {
    res = await fetch(`${OPENAI}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = e && e.name === 'AbortError';
    return json(
      {
        error: aborted ? '분석이 60초를 넘겨 중단되었습니다. 다시 시도하세요.' : 'AI 서비스에 연결하지 못했습니다.',
        code: aborted ? 'timeout' : 'upstream',
      },
      504,
      request
    );
  } finally {
    clearTimeout(timer);
  }

  let payload = {};
  try { payload = await res.json(); } catch { payload = {}; }

  if (!res.ok) {
    return json(
      {
        error: `AI 서비스 오류 (${res.status})`,
        detail: safeMessage(payload?.error?.message || payload?.message || ''),
        code: 'llm_failed',
      },
      res.status === 401 ? 401 : 502,
      request
    );
  }

  return json(payload, 200, request);
}

export async function OPTIONS(request) {
  const allow = originOf(request);
  const headers = {
    allow: 'POST, OPTIONS',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, authorization',
    ...SEC,
  };
  if (allow) {
    headers['access-control-allow-origin'] = allow;
    headers.vary = 'Origin';
  }
  return new Response(null, { status: 204, headers });
}
