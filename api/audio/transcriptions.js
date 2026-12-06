/**
 * POST /api/audio/transcriptions — 음성 → 화자분리 전사 (Vercel 서버리스)
 *
 * 무보관: 업로드를 디스크에 쓰지 않고 메모리에서 OpenAI로 전달한 뒤 응답만 돌려줍니다.
 * 함수가 끝나면 남는 것이 없습니다.
 *
 * 플랜 한도(Vercel Hobby): 요청 본문 4.5MB, 실행 60초.
 * 50분 회기는 보통 이보다 큽니다. 그때는 앱에서 BYOK(브라우저 → OpenAI 직접)로 바꾸세요.
 */

const OPENAI = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const BODY_LIMIT = 4.5 * 1024 * 1024;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

export const config = { maxDuration: 60 };

function upstreamError(payload, status) {
  const message =
    (payload && payload.error && (payload.error.message || payload.error)) ||
    (payload && payload.message) ||
    `OpenAI 오류 (${status})`;
  return String(message);
}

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

  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > BODY_LIMIT) {
    return json(
      {
        error:
          '파일이 4.5MB를 넘어 이 배포로는 받을 수 없습니다. 연결 설정에서 BYOK(내 키로 직접)로 바꾸거나 파일을 나눠 주세요.',
        code: 'too_large',
      },
      413
    );
  }

  let form;
  try {
    form = await request.formData();
  } catch {
    return json({ error: '업로드 형식을 읽지 못했습니다(multipart/form-data).', code: 'bad_form' }, 400);
  }

  const file = form.get('file');
  if (!file || typeof file === 'string') {
    return json({ error: '음성 파일이 없습니다.', code: 'no_file' }, 400);
  }

  const model = String(form.get('model') || process.env.STT_MODEL || 'gpt-4o-transcribe-diarize');
  const language = String(form.get('language') || 'ko');
  const diarize = model.includes('diarize');
  const name = (file.name && String(file.name)) || 'session.m4a';

  const out = new FormData();
  const buf = await file.arrayBuffer();
  if (buf.byteLength > BODY_LIMIT) {
    return json(
      {
        error: '파일이 4.5MB를 넘어 이 배포로는 받을 수 없습니다. BYOK로 바꾸거나 파일을 나눠 주세요.',
        code: 'too_large',
      },
      413
    );
  }
  out.append('file', new Blob([buf], { type: file.type || 'audio/m4a' }), name);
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
          : `OpenAI 연결 실패: ${e && e.message ? e.message : e}`,
        code: aborted ? 'timeout' : 'upstream',
      },
      504
    );
  } finally {
    clearTimeout(timer);
    // 원본 버퍼는 여기서 끝 — 디스크에 쓰지 않았고, 참조도 남기지 않습니다.
  }

  let payload = {};
  try { payload = await res.json(); } catch { payload = {}; }

  if (!res.ok) {
    return json({ error: upstreamError(payload, res.status), code: 'stt_failed' }, res.status === 401 ? 401 : 502);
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
      speaker: label === first ? 'k' : 'c',   // 첫 화자를 상담자로 가정 — 화면에서 뒤집을 수 있음
      text,
    });
  }

  const duration = Number(payload.duration || (turns.length ? turns[turns.length - 1].end : 0));
  return json({
    segments: turns,
    durationSec: duration,
    retention: 'zero',
    meta: { model, language, diarized: diarize },
  });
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
