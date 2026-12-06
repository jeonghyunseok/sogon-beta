/**
 * POST /api/chat/completions — 비식별화된 발화 → 일지·개념화·기법 제안 (Vercel 서버리스)
 *
 * 받은 본문을 OpenAI로 그대로 전달하고 응답만 돌려줍니다. 저장하지 않습니다.
 * ALLOWED_MODELS 를 설정하면 그 모델만 통과시킵니다(공개 베타에서 남용 방지).
 */

const OPENAI = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const DEFAULT_MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const MAX_BODY = 1.5 * 1024 * 1024;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

export const config = { maxDuration: 60 };

export async function POST(request) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return json(
      {
        error: '서버에 OPENAI_API_KEY가 없습니다. Vercel 환경변수에 키를 넣거나, 앱에서 BYOK로 전환하세요.',
        code: 'no_key',
      },
      503
    );
  }

  const raw = await request.text();
  if (raw.length > MAX_BODY) {
    return json({ error: '요청 본문이 너무 큽니다(1.5MB). 회기를 나눠 주세요.', code: 'too_large' }, 413);
  }

  let body;
  try {
    body = JSON.parse(raw || '{}');
  } catch {
    return json({ error: 'JSON 본문을 읽지 못했습니다.', code: 'bad_json' }, 400);
  }

  if (!Array.isArray(body.messages) || !body.messages.length) {
    return json({ error: 'messages 가 필요합니다.', code: 'bad_request' }, 400);
  }

  const allowed = String(process.env.ALLOWED_MODELS || '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
  if (allowed.length && !allowed.includes(body.model)) {
    return json({ error: `허용되지 않은 모델입니다: ${body.model}`, code: 'model_not_allowed' }, 400);
  }
  body.model = body.model || DEFAULT_MODEL;

  // 응답 길이를 제한해 비용 폭주를 막습니다(필요하면 환경변수로 조정).
  if (!body.max_tokens && !body.max_completion_tokens) {
    body.max_tokens = Number(process.env.MAX_OUTPUT_TOKENS || 4000);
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
        error: aborted ? '분석이 60초를 넘겨 중단되었습니다. 다시 시도하세요.' : `OpenAI 연결 실패: ${e && e.message ? e.message : e}`,
        code: aborted ? 'timeout' : 'upstream',
      },
      504
    );
  } finally {
    clearTimeout(timer);
  }

  let payload = {};
  try { payload = await res.json(); } catch { payload = {}; }

  if (!res.ok) {
    const message =
      (payload && payload.error && (payload.error.message || payload.error)) ||
      `OpenAI 오류 (${res.status})`;
    return json({ error: String(message), code: 'llm_failed' }, res.status === 401 ? 401 : 502);
  }

  return json(payload);
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      allow: 'POST, OPTIONS',
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type, authorization',
    },
  });
}
