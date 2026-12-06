/**
 * POST /api/audio/transcriptions — 음성 → 전사 (Vercel 서버리스)
 *
 * 2단 엔진:
 *   engine=deepgram   → Deepgram Nova-3 (화자분리 축어록)   [DEEPGRAM_API_KEY]
 *   engine=cloudflare → Cloudflare whisper-large-v3-turbo (빠른 정리, 화자 없음)
 *   engine=openai     → 기존 OpenAI 화자분리 모델 (2027-02-26 종료 예정)
 *   engine=auto       → 서버에 있는 키를 안전하게 고름 (deepgram > cloudflare > openai)
 *
 * 무보관: 업로드를 디스크에 쓰지 않고 메모리에서 바로 전달한 뒤 응답만 돌려줍니다.
 * - 본문 크기·확장자/MIME·모델·언어 화이트리스트
 * - 내부 오류 원문을 그대로 노출하지 않음
 * - CORS 는 ALLOWED_ORIGIN 을 설정했을 때만 그 출처를 허용(기본 same-origin)
 */

const OPENAI = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const DEEPGRAM = 'https://api.deepgram.com/v1/listen';
const CF_MODEL = '@cf/openai/whisper-large-v3-turbo';
const BODY_LIMIT = 4.5 * 1024 * 1024;

const STT_MODELS = new Set(
  String(process.env.ALLOWED_STT_MODELS || 'gpt-4o-transcribe-diarize,gpt-4o-transcribe,gpt-4o-mini-transcribe,whisper-1')
    .split(',').map((m) => m.trim()).filter(Boolean)
);
const EXTS = new Set(['mp3', 'm4a', 'wav', 'webm', 'ogg', 'oga', 'mp4', 'mpeg', 'mpga', 'flac']);
const LANGS = new Set(['ko', 'en']);
const ENGINES = new Set(['auto', 'openai', 'deepgram', 'cloudflare']);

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

function env(key) {
  return String((process.env && process.env[key]) || '').trim();
}

/** 서버에 있는 키로 엔진을 고릅니다. */
export function pickEngine(requested) {
  const wanted = ENGINES.has(String(requested || '')) ? String(requested) : 'auto';
  const ready = {
    deepgram: !!env('DEEPGRAM_API_KEY'),
    cloudflare: !!env('CLOUDFLARE_ACCOUNT_ID') && !!env('CLOUDFLARE_API_TOKEN'),
    openai: !!env('OPENAI_API_KEY'),
  };
  if (wanted !== 'auto') return { engine: wanted, ready };
  if (ready.deepgram) return { engine: 'deepgram', ready };
  if (ready.cloudflare) return { engine: 'cloudflare', ready };
  return { engine: 'openai', ready };
}

function tooLarge(request) {
  return json(
    {
      error: '파일이 4.5MB를 넘어 이 배포로는 받을 수 없습니다. 앱이 10분 구간으로 나눠 보내야 합니다.',
      code: 'too_large',
    },
    413,
    request
  );
}

async function upstreamError(res, code, request) {
  let detail = '';
  try {
    const body = await res.json();
    const first = body && body.errors && body.errors[0];
    detail = (first && first.message) || (body && (body.err_msg || body.message)) || '';
  } catch { /* keep */ }
  const status = res.status === 401 || res.status === 403 ? 401 : 502;
  return json({ error: `AI 서비스 오류 (${res.status})${detail ? `: ${detail.slice(0, 120)}` : ''}`, code }, status, request);
}

/** OpenAI 화자분리 응답 → k/c/x */
function fromOpenAI(payload) {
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
      speaker: label === first ? 'k' : ['C', 'D', 'other'].includes(label) ? 'x' : 'c',
      text,
    });
  }
  const duration = Number(payload.duration || (turns.length ? turns[turns.length - 1].end : 0));
  return { segments: turns, durationSec: duration, diarized: true };
}

/** Deepgram 응답 → 숫자 화자 라벨(청크 병합 단계에서 k/c/x 로 이어붙임) */
function fromDeepgram(payload) {
  const results = (payload && payload.results) || {};
  const utterances = Array.isArray(results.utterances) ? results.utterances : [];
  let segments = [];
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
    if (alt.transcript) {
      segments = [{ start: 0, end: Number(results.duration || 0), speaker: '0', text: String(alt.transcript).trim() }];
    }
  }
  const duration = Number(results.duration || (segments.length ? segments[segments.length - 1].end : 0));
  return { segments, durationSec: duration, diarized: true };
}

/** Cloudflare Whisper 응답 → 화자 미분리('u') */
function fromCloudflare(payload) {
  const result = (payload && payload.result) || payload || {};
  let segments = (Array.isArray(result.segments) ? result.segments : [])
    .map((s) => ({ start: Number(s.start || 0), end: Number(s.end || 0), speaker: 'u', text: String(s.text || '').trim() }))
    .filter((s) => s.text);
  if (!segments.length && result.text) {
    segments = [{ start: 0, end: 0, speaker: 'u', text: String(result.text).trim() }];
  }
  const duration = segments.length ? segments[segments.length - 1].end : 0;
  return { segments, durationSec: duration, diarized: false };
}

export async function POST(request) {
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared && declared > BODY_LIMIT) return tooLarge(request);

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

  const rawName = String(file.name || 'session.wav');
  const ext = (rawName.split('.').pop() || '').toLowerCase();
  const mime = String(file.type || '');
  if (!EXTS.has(ext) || (mime && !/^audio\//.test(mime))) {
    return json({ error: '지원하지 않는 파일 형식입니다.', code: 'bad_type' }, 415, request);
  }

  const language = String(form.get('language') || 'ko');
  if (!LANGS.has(language)) {
    return json({ error: '허용되지 않은 언어입니다.', code: 'bad_language' }, 400, request);
  }

  const model = String(form.get('model') || env('STT_MODEL') || 'gpt-4o-transcribe-diarize');
  if (!STT_MODELS.has(model)) {
    return json({ error: '허용되지 않은 전사 모델입니다.', code: 'model_not_allowed' }, 400, request);
  }

  const { engine } = pickEngine(form.get('engine'));
  const buf = await file.arrayBuffer();
  if (buf.byteLength > BODY_LIMIT) return tooLarge(request);
  const name = rawName.replace(/[^\w.\-가-힣]/g, '_').slice(0, 80) || 'session.wav';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 56000);

  try {
    if (engine === 'deepgram') {
      const key = env('DEEPGRAM_API_KEY');
      if (!key) {
        return json({ error: '서버에 DEEPGRAM_API_KEY가 없습니다. Vercel 환경변수에 키를 넣거나 앱에서 내 키(BYOK)로 전환하세요.', code: 'no_key' }, 503, request);
      }
      const q = new URLSearchParams({
        model: 'nova-3',
        language: language === 'ko' ? 'ko' : 'en',
        diarize: 'true',
        utterances: 'true',
        smart_format: 'true',
        punctuate: 'true',
        filler_words: 'false',
      });
      let res;
      try {
        res = await fetch(`${DEEPGRAM}?${q.toString()}`, {
          method: 'POST',
          headers: { Authorization: `Token ${key}`, 'Content-Type': mime || 'audio/wav' },
          body: buf,
          signal: controller.signal,
        });
      } catch (e) {
        const aborted = e && e.name === 'AbortError';
        return json({ error: aborted ? '전사가 60초를 넘겨 중단되었습니다. 앱이 더 짧게 나눠 보내야 합니다.' : 'AI 서비스에 연결하지 못했습니다.', code: aborted ? 'timeout' : 'upstream' }, aborted ? 504 : 502, request);
      }
      if (!res.ok) return upstreamError(res, 'stt_failed', request);
      const payload = await res.json();
      const out = fromDeepgram(payload);
      return json({ ...out, retention: 'zero', meta: { engine, model: 'nova-3', language, diarized: true, name } }, 200, request);
    }

    if (engine === 'cloudflare') {
      const account = env('CLOUDFLARE_ACCOUNT_ID');
      const token = env('CLOUDFLARE_API_TOKEN');
      if (!account || !token) {
        return json({ error: '서버에 CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN이 없습니다.', code: 'no_key' }, 503, request);
      }
      let res;
      try {
        res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/${CF_MODEL}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': mime || 'audio/wav' },
          body: buf,
          signal: controller.signal,
        });
      } catch (e) {
        const aborted = e && e.name === 'AbortError';
        return json({ error: aborted ? '전사가 60초를 넘겨 중단되었습니다.' : 'AI 서비스에 연결하지 못했습니다.', code: aborted ? 'timeout' : 'upstream' }, aborted ? 504 : 502, request);
      }
      if (!res.ok) return upstreamError(res, 'stt_failed', request);
      const payload = await res.json();
      const out = fromCloudflare(payload);
      return json({ ...out, retention: 'zero', meta: { engine, model: CF_MODEL, language, diarized: false, name } }, 200, request);
    }

    const key = env('OPENAI_API_KEY');
    if (!key) {
      return json({ error: '서버에 OPENAI_API_KEY가 없습니다. Vercel 환경변수에 키를 넣거나, 앱에서 BYOK로 전환하세요.', code: 'no_key' }, 503, request);
    }
    const diarize = model.includes('diarize');
    const outForm = new FormData();
    outForm.append('file', new Blob([buf], { type: mime || 'audio/m4a' }), name);
    outForm.append('model', model);
    outForm.append('language', language);
    if (diarize) {
      outForm.append('response_format', 'diarized_json');
      outForm.append('chunking_strategy', 'auto');
    } else {
      outForm.append('response_format', 'verbose_json');
      outForm.append('timestamp_granularities[]', 'segment');
    }
    let res;
    try {
      res = await fetch(`${OPENAI}/audio/transcriptions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: outForm,
        signal: controller.signal,
      });
    } catch (e) {
      const aborted = e && e.name === 'AbortError';
      return json({ error: aborted ? '전사가 60초를 넘겨 중단되었습니다. 파일을 나누거나 BYOK로 실행하세요.' : 'AI 서비스에 연결하지 못했습니다.', code: aborted ? 'timeout' : 'upstream' }, 504, request);
    }
    if (!res.ok) return upstreamError(res, 'stt_failed', request);
    const payload = await res.json();
    const out = fromOpenAI(payload);
    return json({ ...out, retention: 'zero', meta: { engine: 'openai', model, language, diarized: diarize, name } }, 200, request);
  } finally {
    clearTimeout(timer);
    // 원본 버퍼는 여기서 끝 — 디스크에 쓰지 않았고, 참조도 남기지 않습니다.
  }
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
