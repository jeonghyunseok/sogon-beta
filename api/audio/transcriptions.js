/**
 * POST /api/audio/transcriptions — 음성 → 화자분리 전사 (Vercel 서버리스)
 *
 * 무보관: 업로드를 디스크에 쓰지 않고 메모리에서 OpenAI로 전달한 뒤 응답만 돌려줍니다.
 * - 본문 크기·확장자/MIME·모델·언어 화이트리스트
 * - 내부 오류 원문을 그대로 노출하지 않음
 * - CORS 는 ALLOWED_ORIGIN 을 설정했을 때만 그 출처를 허용(기본 same-origin)
 */

const OPENAI = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const BODY_LIMIT = 4.5 * 1024 * 1024;

const STT_MODELS = new Set(
  String(process.env.ALLOWED_STT_MODELS || 'gpt-4o-transcribe-diarize,gpt-4o-transcribe,gpt-4o-mini-transcribe,whisper-1')
    .split(',').map((m) => m.trim()).filter(Boolean)
);
const EXTS = new Set(['mp3', 'm4a', 'wav', 'webm', 'ogg', 'oga', 'mp4', 'mpeg', 'mpga', 'flac']);
const LANGS = new Set(['ko', 'en']);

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

export const config = { maxDuration: 60 };

export async function POST(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > BODY_LIMIT) {
    return json(
      {
        error:
          '파일이 4.5MB를 넘어 이 배포로는 받을 수 없습니다. 연결 설정에서 BYOK(내 키로 직접)로 바꾸거나 파일을 나눠 주세요.',
        code: 'too_large',
      },
      413,
      request
    );
  }

  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return json(
      {
        error: '서버에 OPENAI_API_KEY가 없습니다. Vercel 환경변수에 키를 넣거나, 앱에서 BYOK로 전환하세요.',
        code: 'no_key',
      },
      503,
      request
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: '업로드 형식을 읽지 못했습니다(multipart/form-data).', code: 'bad_form' }, 400, request);
  }

  const file = form.get('file');
  if (!file || typeof file === 'string') {
    return json({ error: '음성 파일이 없습니다.', code: 'no_file' }, 400, request);
  }

  const rawName = String(file.name || 'session.m4a');
  const ext = (rawName.split('.').pop() || '').toLowerCase();
  const mime = String(file.type || '');
  if (!EXTS.has(ext) || (mime && !/^audio\//.test(mime))) {
    return json({ error: '지원하지 않는 파일 형식입니다.', code: 'bad_type' }, 415, request);
  }

  const model = String(form.get('model') || process.env.STT_MODEL || 'gpt-4o-transcribe-diarize');
  if (!STT_MODELS.has(model)) {
    return json({ error: '허용되지 않은 전사 모델입니다.', code: 'model_not_allowed' }, 400, request);
  }
  const language = String(form.get('language') || 'ko');
  if (!LANGS.has(language)) {
    return json({ error: '허용되지 않은 언어입니다.', code: 'bad_language' }, 400, request);
  }

  const diarize = model.includes('diarize');
  const name = rawName.replace(/[^\w.\-가-힣]/g, '_').slice(0, 80) || 'session.m4a';

  const out = new FormData();
  const buf = await file.arrayBuffer();
  if (buf.byteLength > BODY_LIMIT) {
    return json(
      {
        error: '파일이 4.5MB를 넘어 이 배포로는 받을 수 없습니다. BYOK로 바꾸거나 파일을 나눠 주세요.',
        code: 'too_large',
      },
      413,
      request
    );
  }
  out.append('file', new Blob([buf], { type: mime || 'audio/m4a' }), name);
  out.append('model', model);
  out.append('language', language);
  if (diarize) {
    out.append('response_format', 'diarized_json');
    out.append('chunking_strategy', 'auto');
  } else {
    out.append('response_format', 'verbose_json');
    out.append('timestamp_granularities[]', 'segment');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 56000);
  let res;
  try {
    res = await fetch(`${OPENAI}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}` },
      body: out,
      signal: controller.signal,
    });
  } catch (e) {
    const aborted = e && e.name === 'AbortError';
    return json(
      {
        error: aborted
          ? '전사가 60초를 넘겨 중단되었습니다. 파일을 나누거나 BYOK로 실행하세요.'
          : 'AI 서비스에 연결하지 못했습니다.',
        code: aborted ? 'timeout' : 'upstream',
      },
      504,
      request
    );
  } finally {
    clearTimeout(timer);
    // 원본 버퍼는 여기서 끝 — 디스크에 쓰지 않았고, 참조도 남기지 않습니다.
  }

  let payload = {};
  try { payload = await res.json(); } catch { payload = {}; }

  if (!res.ok) {
    return json({ error: `AI 서비스 오류 (${res.status})`, code: 'stt_failed' }, res.status === 401 ? 401 : 502, request);
  }

  const segments = Array.isArray(payload.segments) ? payload.segments : [];
  let first = null;
  const turns = [];
  for (const seg of segments) {
    const label = String(seg.speaker || 'A');
    if (first === null) first = label;
    const text = String(seg.text || '').trim();
    if (!text) continue;
    turns.push({
      start: Number(seg.start || 0),
      end: Number(seg.end || 0),
      // 첫 화자를 기록자로 가정하고, 세 번째 이후 화자는 '그 밖의 등장인물'(x)로 둡니다.
      speaker: label === first ? 'k' : ['C', 'D', 'other'].includes(label) ? 'x' : 'c',
      text,
    });
  }

  const duration = Number(payload.duration || (turns.length ? turns[turns.length - 1].end : 0));
  return json(
    {
      segments: turns,
      durationSec: duration,
      retention: 'zero',
      meta: { model, language, diarized: diarize },
    },
    200,
    request
  );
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
