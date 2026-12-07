/**
 * 실제 API 파이프라인
 * ------------------------------------------------------------------
 * 네 가지 연결 방식을 같은 인터페이스로 다룹니다.
 *   instant : 로그인·키 없이 — 음성은 이 브라우저에서, 분석은 Pollinations(실패 시 로컬)
 *   byok    : 브라우저 → api.openai.com  (키는 이 브라우저 밖으로 나가지 않음)
 *   proxy   : 브라우저 → 내 서버(server/app.py) → OpenAI (키는 서버 환경변수)
 *   puter   : 원하는 사용자만 고르는 무료 AI(Puter 로그인 1회)
 *
 * 음성은 ① 전사 단계에서만 외부로 나가고, ② 텍스트 분석에는 마스킹된 발화만 보냅니다.
 * 즉시 모드의 로컬 전사·로컬 분석은 어디로도 나가지 않습니다.
 */

const OPENAI = 'https://api.openai.com/v1';

import { systemPrompt as modeSystemPrompt, probesPrompt, modeConfig, speakerTag } from './modes.js';
import { parseJSON } from './safe.js';
import { prepareChunks, mergeChunkResults, CHUNK_LIMITS, decoderAvailable } from './audio-chunker.js';
import { localAnalyze, localProbesFrom } from './instant-analysis.js';
import { suggest as suggestLocal } from './coach.js';
import { transcribeWhisper, SttError } from './stt-local.js';
import { chatInstant, probeInstant, extractJson, InstantError } from '../services/instant.js';
import { transcribeDeepgram, deepgramReady, deepgramUrl } from '../services/deepgram.js';
import { transcribeCloudflare, cloudflareReady, cloudflareUrl } from '../services/cloudflare.js';

import {
  transcribe as puterTranscribe,
  chat as puterChat,
  preload as puterPreload,
  isSignedIn as puterSignedIn,
  models as PUTER_MODELS,
  PuterError,
} from '../services/puter.js';

class ApiError extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code || 'api';
    this.status = status || 0;
  }
}

function baseOf(settings) {
  if (settings.transport === 'proxy') return String(settings.proxyBase || '/api').replace(/\/$/, '');
  return OPENAI;
}

/**
 * 정적 호스팅(GitHub Pages 등)에서는 상대 경로 /api 로 POST 할 수 없습니다(405).
 * 사용자가 절대 URL(자기 서버)을 넣었다면 그 서버로 보내는 것이므로 허용합니다.
 */
export function isStaticHostname(host) {
  const h = String(host || '').toLowerCase();
  return /(^|\.)github\.io$/.test(h)
    || /(^|\.)githubusercontent\.com$/.test(h)
    || /(^|\.)gitlab\.io$/.test(h)
    || /(^|\.)netlify\.app$/.test(h)
    || /(^|\.)surge\.sh$/.test(h)
    || /(^|\.)neocities\.org$/.test(h);
}

export function proxyBlocked(settings) {
  if (!settings || settings.transport !== 'proxy') return false;
  const base = String(settings.proxyBase || '/api');
  if (/^https?:\/\//i.test(base)) return false;      // 내 서버 주소는 그대로 허용
  if (globalThis.__SG_STATIC_HOST__ === true) return true;   // 정적 호스팅 검증용 표시
  const host = globalThis.location && globalThis.location.hostname;
  return isStaticHostname(host);
}

function assertProxyUsable(settings) {
  if (proxyBlocked(settings)) {
    throw new ApiError(
      '이 주소는 정적 호스팅(GitHub Pages 등)이라 서버 프록시(/api)를 쓸 수 없습니다. 무료 AI나 내 키(BYOK)로 실행하거나 Vercel에 배포하세요.',
      'proxy_unavailable'
    );
  }
}

function headersOf(settings) {
  const h = {};
  if (settings.transport !== 'proxy') h.Authorization = `Bearer ${settings.apiKey || ''}`;
  return h;
}

async function readError(res) {
  let msg = `HTTP ${res.status}`;
  try {
    const body = await res.json();
    msg = body?.error?.message || body?.error || body?.message || msg;
  } catch { /* keep */ }
  return new ApiError(msg, res.status === 401 ? 'auth' : 'api', res.status);
}

function networkError(e) {
  const msg = String(e && e.message ? e.message : e);
  if (/Failed to fetch|NetworkError|Load failed|not allowed|CORS/i.test(msg)) {
    return new ApiError(msg, 'network');
  }
  return new ApiError(msg, 'api');
}

export function hasCredentials(settings) {
  if (!settings) return false;
  if (settings.transport === 'instant') return true; // 로그인·키 0번
  if (settings.transport === 'puter') return true;   // 무료 AI — 키 없이 동작(첫 사용 시 로그인 1회)
  if (settings.transport === 'proxy') return true; // 서버에 키가 있는지는 health로 확인
  if (String(settings.apiKey || '').trim()) return true;
  if (deepgramReady(settings)) return true;
  if (cloudflareReady(settings)) return true;
  return false;
}

/**
 * 설정 → 전사 엔진 계획.
 *   축어록(화자분리) = deepgram · 빠른 정리 = cloudflare · 기존 호환 = openai · 무료 체험 = puter
 * 'auto' 는 있는 키를 안전하게 고릅니다(클라이언트 평문 노출 없음 — 키는 금고/서버에만).
 */
export function enginePlan(settings) {
  const s = settings || {};
  const pref = ['deepgram', 'cloudflare', 'openai'].includes(s.sttEngine) ? s.sttEngine : 'auto';
  // 무로그인 즉시 모드 — 음성은 브라우저 안에서만 처리합니다.
  if (s.transport === 'instant' || !s.transport) return { engine: 'instant', chunk: 'instant', transport: 'instant' };
  if (s.transport === 'puter') return { engine: 'puter', chunk: 'puter', transport: 'puter' };
  if (s.transport === 'proxy') {
    // 정적 호스팅에서 상대 /api 는 405 — 자동으로 로컬(즉시) 전사로 내려앉습니다.
    if (proxyBlocked(s)) return { engine: 'instant', chunk: 'instant', transport: 'instant', fallbackFrom: 'proxy' };
    return { engine: pref === 'auto' ? 'auto' : pref, chunk: pref === 'auto' ? 'proxy' : pref, transport: 'proxy' };
  }
  if (pref === 'deepgram' && deepgramReady(s)) return { engine: 'deepgram', chunk: 'deepgram', transport: 'byok' };
  if (pref === 'cloudflare' && cloudflareReady(s)) return { engine: 'cloudflare', chunk: 'cloudflare', transport: 'byok' };
  if (pref === 'openai' && String(s.apiKey || '').trim()) return { engine: 'openai', chunk: 'openai', transport: 'byok' };
  if (pref === 'auto') {
    if (deepgramReady(s)) return { engine: 'deepgram', chunk: 'deepgram', transport: 'byok' };
    if (cloudflareReady(s)) return { engine: 'cloudflare', chunk: 'cloudflare', transport: 'byok' };
  }
  return { engine: 'openai', chunk: 'openai', transport: 'byok' };
}

function chunkLimits(plan) {
  return CHUNK_LIMITS[plan.chunk] || CHUNK_LIMITS.openai;
}

/** 연결 확인 */
export async function testConnection(settings) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    if (settings.transport === 'instant') {
      try {
        const r = await probeInstant(9000);
        return { ok: true, engine: 'instant', models: r.models, local: true };
      } catch (e) {
        // 분석 서버가 막혀 있어도 이 기기의 로컬 엔진으로 끝까지 동작합니다.
        return { ok: true, engine: 'instant', models: [], local: true, offline: true, note: e.message };
      }
    }
    if (settings.transport === 'puter') {
      const p = await puterPreload();
      let signedIn = false;
      try { signedIn = await puterSignedIn(); } catch { signedIn = false; }
      return { ok: true, engine: 'puter', signedIn, models: PUTER_MODELS, hasKey: Boolean(p) };
    }
    if (settings.transport === 'proxy') {
      assertProxyUsable(settings);
      const res = await fetch(`${baseOf(settings)}/health`, { signal: ctl.signal });
      if (!res.ok) throw await readError(res);
      const data = await res.json();
      if (data.hasKey === false && data.engines && !Object.values(data.engines).some(Boolean)) throw new ApiError('proxy has no key', 'auth');
      return { ok: true, models: data.models || {}, engines: data.engines || {} };
    }
    const plan = enginePlan(settings);
    if (plan.engine === 'deepgram') {
      if (!deepgramReady(settings)) throw new ApiError('Deepgram key missing', 'auth');
      const res = await fetch('https://api.deepgram.com/v1/projects', {
        headers: { Authorization: `Token ${String(settings.deepgramKey).trim()}` },
        signal: ctl.signal,
      });
      if (!res.ok) throw new ApiError(`Deepgram ${res.status}`, res.status === 401 || res.status === 403 ? 'auth' : 'api', res.status);
      return { ok: true, engine: 'deepgram', model: 'nova-3' };
    }
    if (plan.engine === 'cloudflare') {
      if (!cloudflareReady(settings)) throw new ApiError('Cloudflare credentials missing', 'auth');
      const res = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        headers: { Authorization: `Bearer ${String(settings.cfToken).trim()}` },
        signal: ctl.signal,
      });
      if (!res.ok) throw new ApiError(`Cloudflare ${res.status}`, res.status === 401 || res.status === 403 ? 'auth' : 'api', res.status);
      return { ok: true, engine: 'cloudflare', model: 'whisper-large-v3-turbo' };
    }
    const res = await fetch(`${OPENAI}/models`, { headers: headersOf(settings), signal: ctl.signal });
    if (!res.ok) throw await readError(res);
    return { ok: true, engine: 'openai' };
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('timeout', 'timeout');
    if (e instanceof ApiError) throw e;
    throw networkError(e);
  } finally {
    clearTimeout(timer);
  }
}

/* ── 전사 ─────────────────────────────────────────────────── */

/** 한 청크를 선택된 엔진으로 전사합니다. */
async function transcribeChunk({ chunk, settings, plan, lang, signal, onStage }) {
  if (plan.engine === 'puter') {
    try {
      return await puterTranscribe({ blob: chunk.blob, filename: chunk.filename, lang });
    } catch (e) {
      throw e instanceof PuterError ? new ApiError(e.message, e.code) : e;
    }
  }

  if (plan.engine === 'deepgram') {
    if (!deepgramReady(settings)) throw new ApiError('Deepgram key is missing', 'no_key');
    try {
      return await transcribeDeepgram({ blob: chunk.blob, lang, key: String(settings.deepgramKey).trim(), signal });
    } catch (e) {
      if (e && e.name === 'AbortError') throw new ApiError('aborted', 'abort');
      if (e && e.code) throw new ApiError(e.message, e.code, e.status);
      throw networkError(e);
    }
  }

  if (plan.engine === 'cloudflare') {
    if (!cloudflareReady(settings)) throw new ApiError('Cloudflare credentials are missing', 'no_key');
    try {
      return await transcribeCloudflare({ blob: chunk.blob, accountId: settings.cfAccountId, token: settings.cfToken, signal });
    } catch (e) {
      if (e && e.name === 'AbortError') throw new ApiError('aborted', 'abort');
      if (e && e.code) throw new ApiError(e.message, e.code, e.status);
      throw networkError(e);
    }
  }

  // OpenAI(기존 호환) 또는 프록시 — 프록시에는 engine 을 함께 보내 서버가 고릅니다.
  const fd = new FormData();
  fd.append('file', chunk.blob, chunk.filename || 'session.wav');
  const model = settings.sttModel || 'gpt-4o-transcribe-diarize';
  fd.append('language', lang === 'ko' ? 'ko' : 'en');
  if (plan.transport === 'proxy') {
    fd.append('engine', plan.engine === 'auto' ? 'auto' : plan.engine);
    fd.append('session_no', '1');
    if (!plan.engine || plan.engine === 'auto') fd.append('model', model);
  } else {
    fd.append('model', model);
    fd.append('response_format', model.includes('diarize') ? 'diarized_json' : 'verbose_json');
    if (!model.includes('diarize')) fd.append('timestamp_granularities[]', 'segment');
  }

  let res;
  try {
    res = await fetch(`${baseOf(settings)}/audio/transcriptions`, {
      method: 'POST',
      headers: headersOf(settings),
      body: fd,
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('aborted', 'abort');
    throw networkError(e);
  }
  if (!res.ok) throw await readError(res);
  const data = await res.json();
  const segments = data.segments || data.turns || [];
  return {
    segments,
    durationSec: Number(data.durationSec || data.duration || 0),
    engine: data.meta && data.meta.engine ? data.meta.engine : plan.engine,
  };
}

/**
 * 음성 → 화자분리 세그먼트 (10분/용량 단위 분할 · 오프셋 병합 · 청크 재시도)
 * resumeState 를 넘기면 실패한 청크부터 이어서 전사합니다(이미 끝난 청크는 메모리에 유지).
 */
export async function transcribe({ blob, filename, settings, lang, signal, onStage, resumeState, liveSegments }) {
  assertProxyUsable(settings);
  const plan = enginePlan(settings);

  /* ── 무로그인 즉시 모드 ──────────────────────────────────
   * ① 마이크 녹음 중 브라우저가 받아쓴 발화가 있으면 그대로 씑니다(전송 0).
   * ② 파일은 브라우저 안 Whisper 로 전사합니다(업로드 0).
   */
  if (plan.engine === 'instant') {
    if (Array.isArray(liveSegments) && liveSegments.length) {
      const segments = liveSegments
        .filter((s) => s && String(s.text || '').trim())
        .map((s) => ({ start: Number(s.start) || 0, end: Number(s.end) || Number(s.start) || 0, speaker: s.speaker || 'u', text: String(s.text).trim() }));
      if (segments.length) {
        if (onStage) onStage('transcribed', segments.length);
        const last = segments[segments.length - 1];
        return {
          segments,
          durationSec: Math.max(last.end || 0, last.start || 0),
          engine: 'browser-speech',
          chunkCount: 1,
          unlabeled: segments.every((s) => s.speaker === 'u'),
          resumed: false,
          live: true,
        };
      }
    }
    if (!blob) throw new ApiError('음성이 없습니다.', 'empty');
    if (onStage) onStage('local_stt');
    try {
      const out = await transcribeWhisper({
        blob,
        lang,
        size: settings.localSttSize,
        signal,
        onProgress: (p) => { if (onStage) onStage('local_progress', p); },
      });
      if (onStage) onStage('transcribed', out.segments.length);
      return { ...out, chunkCount: 1, resumed: false };
    } catch (e) {
      if (e instanceof SttError) throw new ApiError(e.message, e.code);
      if (e && e.name === 'AbortError') throw new ApiError('aborted', 'abort');
      throw new ApiError(String(e && e.message ? e.message : e), 'local_stt');
    }
  }

  const limits = chunkLimits(plan);
  if (!blob) throw new ApiError('음성이 없습니다.', 'empty');

  let chunks;
  let results;
  let startAt;
  let durationSec = 0;
  if (resumeState && Array.isArray(resumeState.chunks)) {
    chunks = resumeState.chunks;
    results = Array.isArray(resumeState.results) ? resumeState.results.slice() : [];
    startAt = Number(resumeState.index) || results.length;
    durationSec = Number(resumeState.durationSec) || 0;
    if (resumeState.plan) Object.assign(plan, resumeState.plan);
  } else {
    const prepared = await prepareChunks(blob, limits, {
      filename: filename || (lang === 'ko' ? 'session.m4a' : 'session.m4a'),
      onProgress: (p) => { if (onStage) onStage('chunk_plan', p); },
    });
    chunks = prepared.chunks;
    results = [];
    startAt = 0;
    durationSec = prepared.durationSec || 0;
    if (prepared.fallback && blob.size > limits.maxBytes) {
      throw new ApiError(
        decoderAvailable()
          ? '이 녹음을 나누지 못했습니다(파일 형식 확인). Deepgram 축어록 엔진이나 내 키(OpenAI)로 다시 시도해 주세요.'
          : '이 화면에서는 녹음을 나누는 오디오 기능이 없습니다. 브라우저에서 열거나 다른 엔진을 선택해 주세요.',
        'decode'
      );
    }
  }

  if (onStage) onStage('transcribe');

  for (let i = startAt; i < chunks.length; i += 1) {
    if (signal && signal.aborted) throw new ApiError('aborted', 'abort');
    if (onStage) onStage('chunk', { index: i, done: i, total: chunks.length, offsetSec: chunks[i].offsetSec });
    let lastErr = null;
    const attempts = chunks.length > 1 ? 2 : 1;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        lastErr = null;
        results[i] = await transcribeChunk({ chunk: chunks[i], settings, plan, lang, signal, onStage });
        break;
      } catch (e) {
        lastErr = e;
        if (e && ['abort', 'auth', 'no_key', 'unavailable'].includes(e.code)) break;
        if (attempt + 1 < attempts) await new Promise((r) => setTimeout(r, 700));
      }
    }
    if (lastErr) {
      const err = lastErr instanceof ApiError ? lastErr : new ApiError(String(lastErr.message || lastErr), 'stt_failed');
      const done = results.filter(Boolean).length;
      // 한 덩어리뿐이거나 아직 끝난 구간이 없으면, 이어서 전사할 것이 없으므로 원래 오류를 그대로 보여줍니다.
      if (chunks.length === 1 || done === 0) throw err;
      if (!['auth', 'abort', 'no_key'].includes(err.code)) err.code = 'partial';
      err.partial = {
        done,
        total: chunks.length,
        index: i,
        state: { chunks, results, index: i, durationSec, plan },
      };
      throw err;
    }
    if (onStage) onStage('chunk_done', { index: i, done: i + 1, total: chunks.length, offsetSec: chunks[i].offsetSec });
  }

  const parts = chunks.map((c, i) => ({ segments: (results[i] && results[i].segments) || [], offsetSec: c.offsetSec }));
  const segments = mergeChunkResults(parts);
  if (!segments.length) {
    throw new ApiError(lang === 'ko' ? '전사된 발화가 없습니다.' : 'No speech was transcribed.', 'empty');
  }
  const engineDuration = Math.max(0, ...results.map((r) => (r && r.durationSec) || 0));
  const totalSec = durationSec || Math.max(engineDuration, segments[segments.length - 1].end || 0);
  if (onStage) onStage('transcribed', segments.length);
  return {
    segments,
    durationSec: totalSec,
    engine: plan.engine,
    chunkCount: chunks.length,
    unlabeled: segments.every((s) => s.speaker === 'u'),
    resumed: startAt > 0,
  };
}

/* ── 분석 ─────────────────────────────────────────────────── */

function parseModelJson(content, lang) {
  const parsed = parseJSON(content || '{}', null);
  if (!parsed || typeof parsed !== 'object') {
    throw new ApiError(lang === 'ko' ? '모델 응답을 JSON으로 읽지 못했습니다.' : 'The model response was not valid JSON.', 'parse');
  }
  return parsed;
}

/** 한 줄을 자르되 발화 인덱스는 유지합니다. */
function clipLine(line, cap) {
  const s = String(line || '');
  const m = s.match(/^(\[\d+\][^:]{0,40}:\s*)([\s\S]*)$/);
  if (!m) return s.length > cap ? `${s.slice(0, cap)}…` : s;
  const body = m[2];
  return body.length > cap ? `${m[1]}${body.slice(0, cap)}…` : s;
}

/**
 * Pollinations 용 축어록 본문 — 16,000자 제한 안에서 발화 인덱스를 보존하며 압축합니다.
 * 가운데를 덜어내도 [i] 는 원래 번호를 유지하므로 모델이 인용 위치를 맞힐 수 있습니다.
 */
function instantTranscript({ mode, turns, session, lang, lines }) {
  const m = modeConfig(mode);
  const meta = {
    mode,
    unit: m.unit[lang],
    sessionNo: session.sessionNo,
    date: session.date,
    duration: session.durationLabel,
    setting: session.setting,
    lang,
  };
  const hint = mode === 'research'
    ? (lang === 'ko'
      ? `참여자 코드는 ${session.client?.code || 'P01'}이다. coding 의 i 와 themes[].quotes[].i 는 0~${turns.length - 1} 범위만 쓴다.`
      : `The participant code is ${session.client?.code || 'P01'}. Use only indices 0-${turns.length - 1} in coding and quotes.`)
    : mode === 'counseling'
      ? (lang === 'ko'
        ? `발화 수는 ${turns.length}개다. techniques 의 i 는 0~${turns.length - 1} 범위만 쓴다.`
        : `There are ${turns.length} turns. Use only indices 0-${turns.length - 1} in techniques.`)
      : (lang === 'ko'
        ? `발화 수는 ${turns.length}개다. timeline 의 time 은 발화에 나온 시각·날짜만 쓰고, 없으면 "확인 필요"로 둔다.`
        : `There are ${turns.length} turns. In the timeline, use only times or dates spoken in the transcript; otherwise write "needs verification".`);

  const head = (lang === 'ko' ? `${m.name.ko} 정보: ` : `${m.name.en}: `) + JSON.stringify(meta)
    + '\n\n' + (lang === 'ko' ? '축어록(비식별화됨):' : 'Transcript (de-identified):') + '\n';
  const build = (arr, cap) => head + arr.map((l) => clipLine(l, cap)).join('\n') + '\n\n' + hint;

  const BUDGET = 12500;
  let out = build(lines, 200);
  if (out.length > BUDGET) out = build(lines, 110);
  if (out.length > BUDGET) out = build(lines, 60);
  if (out.length > BUDGET) {
    // 그래도 길면 가운데 발화를 덜어냅니다(인덱스는 그대로).
    const keepHead = Math.max(4, Math.ceil(lines.length * 0.45));
    const keepTail = Math.max(4, Math.ceil(lines.length * 0.25));
    const kept = [...lines.slice(0, keepHead), `[… ${lines.length - keepHead - keepTail}개 발화 생략 — 인덱스는 원문 기준 …]`, ...lines.slice(-keepTail)];
    out = build(kept, 60);
  }
  return out.slice(0, 15200);
}

/** 즉시 모드 분석 — Pollinations 성공 시 그 초안, 실패 시 이 기기의 구조화 엔진. */
const nonEmptyText = (v) => typeof v === 'string' && v.trim().length > 0;
const hasItems = (v) => Array.isArray(v) && v.some((x) => (typeof x === 'string' ? x.trim() : x && (nonEmptyText(x.text) || nonEmptyText(x.title))));

/**
 * 모델이 JSON 은 냈지만 알맹이가 비었는지 확인합니다.
 * 빈 일지·빈 개념화를 그대로 보여 주는 대신, 이 기기 초안으로 넘어가기 위한 검사입니다.
 */
export function thinModelOutput(mode, p) {
  if (!p || typeof p !== 'object') return true;
  if (p.error || p.code) return true;
  if (mode === 'counseling') {
    const n = p.note || {};
    const noteHas = nonEmptyText(n.headline) || nonEmptyText(n.chief) || nonEmptyText(n.focus)
      || ['s', 'o', 'a', 'p', 'response', 'next'].some((k) => hasItems(n[k]))
      || (Array.isArray(n.emotions) && n.emotions.length > 0)
      || (Array.isArray(n.interventions) && n.interventions.length > 0);
    const c = p.concept || {};
    const conceptHas = nonEmptyText(c.headline) || (Array.isArray(c.sections) && c.sections.some((s) => s && (nonEmptyText(s.title) || hasItems(s.items))))
      || hasItems(c.questions);
    // 기법 태그만 있고 일지·개념화가 비면 쓸 수 없는 초안입니다(빈 화면 대신 기기 초안으로).
    return !(noteHas || conceptHas);
  }
  if (mode === 'research') {
    return !(nonEmptyText(p.summary) || (Array.isArray(p.themes) && p.themes.some((t) => t && (nonEmptyText(t.title) || hasItems(t.quotes))))
      || (Array.isArray(p.coding) && p.coding.some((c) => c && hasItems(c.codes))));
  }
  return !(nonEmptyText(p.headline) || nonEmptyText(p.summary) || nonEmptyText(p.letter)
    || hasItems(p.issues) || hasItems(p.timeline) || hasItems(p.checklist) || hasItems(p.curriculum) || hasItems(p.questions));
}

async function analyzeInstantMode({ system, mode, turns, session, lang, format, signal, onStage, lines }) {
  const content = instantTranscript({ mode, turns, session, lang, lines });
  try {
    const raw = await chatInstant({
      messages: [
        { role: 'system', content: system },
        { role: 'user', content },
      ],
      temperature: mode === 'research' || mode !== 'counseling' ? 0.25 : 0.3,
      json: true,
      signal,
      models: ['openai', 'openai-fast', 'mistral'],
    });
    const parsed = extractJson(raw);
    if (!parsed) throw new InstantError('model did not return JSON', 'parse');
    if (thinModelOutput(mode, parsed)) throw new InstantError('model returned an empty draft', 'thin');
    parsed.__engine = 'pollinations';
    if (onStage) onStage('analyzed');
    return parsed;
  } catch (e) {
    if (e && e.code === 'abort') throw new ApiError('aborted', 'abort');
    const data = localAnalyze({ mode, turns, session, lang, format });
    data.__engine = 'local';
    data.__reason = (e && e.code) || 'error';
    data.__reasonMessage = String((e && e.message) || e).slice(0, 160);
    if (e && (e.code === 'payment' || e.code === 'rate_limited')) {
      data.__retryAfter = Number(e.retryAfter) || 45;
    }
    if (onStage) onStage('analyzed');
    return data;
  }
}

export async function analyze({ mode = 'counseling', turns, session, settings, lang, format, signal, onStage, maskText }) {
  assertProxyUsable(settings);
  const M = maskText || ((x) => x);
  const m = modeConfig(mode);
  const who = (sp) => (sp === 'u' ? '' : speakerTag(mode, lang, sp, session));
  const lines = turns.map((t, i) => `[${i}] ${t.t}${who(t.sp) ? ` ${who(t.sp)}` : ''}: ${M(t.text)}`);

  const meta = {
    mode,
    unit: m.unit[lang],
    sessionNo: session.sessionNo,
    date: session.date,
    duration: session.durationLabel,
    setting: session.setting,
    lang,
  };
  const hint = mode === 'research'
    ? (lang === 'ko'
      ? `참여자 코드는 ${session.client?.code || 'P01'}이다. coding 의 i 와 themes[].quotes[].i 는 0~${turns.length - 1} 범위만 쓴다.`
      : `The participant code is ${session.client?.code || 'P01'}. Use only indices 0-${turns.length - 1} in coding and quotes.`)
    : mode === 'counseling'
      ? (lang === 'ko'
        ? `발화 수는 ${turns.length}개다. techniques 의 i 는 0~${turns.length - 1} 범위만 쓴다.`
        : `There are ${turns.length} turns. Use only indices 0-${turns.length - 1} in techniques.`)
      : (lang === 'ko'
        ? `발화 수는 ${turns.length}개다. timeline 의 time 은 발화에 나온 시각·날짜만 쓰고, 없으면 "확인 필요"로 둔다.`
        : `There are ${turns.length} turns. In the timeline, use only times or dates spoken in the transcript; otherwise write "needs verification".`);

  const userContent =
    (lang === 'ko' ? `${m.name.ko} 정보: ` : `${m.name.en}: `) +
    JSON.stringify(meta) +
    '\n\n' +
    (lang === 'ko' ? '축어록(비식별화됨):' : 'Transcript (de-identified):') +
    '\n' +
    lines.join('\n') +
    '\n\n' +
    hint;

  if (onStage) onStage('analyze');

  const system = modeSystemPrompt(mode, lang, format);

  // 무로그인 즉시 모드 — Pollinations(비식별화 텍스트만) → 실패하면 로컬 엔진.
  if (settings.transport === 'instant' || !settings.transport) {
    return analyzeInstantMode({ system, userContent, mode, turns, session, lang, format, signal, onStage, lines, who });
  }

  // 1순위 — 무료 AI (Puter). 키도 서버도 없이 바로.
  if (settings.transport === 'puter') {
    let content;
    try {
      content = await puterChat({
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userContent },
        ],
        model: settings.llmModel || PUTER_MODELS.chat,
        temperature: mode === 'research' || mode !== 'counseling' ? 0.25 : 0.3,
        json: true,
      });
    } catch (e) {
      throw e instanceof PuterError ? new ApiError(e.message, e.code) : e;
    }
    const parsed = parseModelJson(content, lang);
    if (onStage) onStage('analyzed');
    return parsed;
  }

  let res;
  try {
    res = await fetch(`${baseOf(settings)}/chat/completions`, {
      method: 'POST',
      headers: { ...headersOf(settings), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.llmModel || 'gpt-4o-mini',
        temperature: mode === 'research' ? 0.25 : 0.3,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: userContent },
        ],
      }),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('aborted', 'abort');
    throw networkError(e);
  }
  if (!res.ok) throw await readError(res);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '{}';
  const parsed = parseModelJson(content, lang);
  if (onStage) onStage('analyzed');
  return parsed;
}

/* ── 연구 모드: 탐침 질문 다시 만들기 ─────────────────────── */

export async function probeSuggest({ turns, session, settings, lang, focus, themes, signal, maskText }) {
  assertProxyUsable(settings);
  const M = maskText || ((x) => x);
  const lines = turns.map((t, i) => `[${i}] ${t.t} ${speakerTag('research', lang, t.sp, session)}: ${M(t.text)}`);
  const themeLines = (themes || []).map((th, i) => `${i + 1}. ${th.title} — ${th.definition || ''} (${(th.codes || []).join(', ')})`);
  const userContent = [
    (lang === 'ko' ? '이미 뽑은 테마:' : 'Themes already drawn:'),
    themeLines.join('\n') || (lang === 'ko' ? '없음' : 'none'),
    '',
    (lang === 'ko' ? '축어록(비식별화됨):' : 'Transcript (de-identified):'),
    lines.join('\n'),
  ].join('\n');
  const system = probesPrompt(lang, focus);

  // 무로그인 즉시 모드 — 실패하면 테마에서 로컬로 만듭니다.
  if (settings.transport === 'instant' || !settings.transport) {
    try {
      const raw = await chatInstant({
        messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }],
        temperature: 0.4,
        json: true,
        signal,
      });
      const parsed = extractJson(raw);
      if (!parsed) throw new InstantError('no JSON', 'parse');
      parsed.__engine = 'pollinations';
      return parsed;
    } catch (e) {
      if (e && e.code === 'abort') throw new ApiError('aborted', 'abort');
      const out = localProbesFrom(themes, lang, focus);
      out.__engine = 'local';
      return out;
    }
  }

  if (settings.transport === 'puter') {
    let content;
    try {
      content = await puterChat({
        messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }],
        model: settings.llmModel || PUTER_MODELS.chat,
        temperature: 0.4,
        json: true,
      });
    } catch (e) {
      throw e instanceof PuterError ? new ApiError(e.message, e.code) : e;
    }
    return parseModelJson(content, lang);
  }

  let res;
  try {
    res = await fetch(`${baseOf(settings)}/chat/completions`, {
      method: 'POST',
      headers: { ...headersOf(settings), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.llmModel || 'gpt-4o-mini',
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }],
      }),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('aborted', 'abort');
    throw networkError(e);
  }
  if (!res.ok) throw await readError(res);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '{}';
  return parseModelJson(content, lang);
}

/* ── 상담 기법 코치 ─────────────────────────────────────────── */

const COACH_SCHEMA = {
  cards: [
    {
      name: 'skill name (e.g. empathic reflection, immediacy, exception question, cognitive restructuring, holding silence)',
      tag: 'two or three characters: reflection / process / question / cognitive / regulation / safety / task',
      why: '2-3 sentences citing what in THIS transcript calls for it (quote the client, name the count), never generic advice',
      examples: [{ sp: 'c or k', text: 'an actual line the clinician could say in the next session, in the client’s language' }],
      plan: 'one concrete item to add to the next-session plan, with dose/frequency',
    },
  ],
};

function coachPrompt(lang, angle, note) {
  const angleText = angle || (lang === 'ko' ? '다음 회기에 바로 쓸 수 있는 것' : 'what to use in the next session');
  if (lang === 'ko') {
    return [
      '너는 한국 상담 수퍼비전을 돕는 임상 코치다. 수련생의 회기 축어록(비식별화됨)을 읽고 다음 회기에 쓸 기법을 제안한다.',
      `이번 요청의 초점: ${angleText}.`,
      note ? `수련생이 덧붙인 상황: ${note}` : '',
      '규칙: 진단하지 않는다. 내담자를 평가하지 않는다. 각 카드는 반드시 이 축어록의 구체적 장면(인용·횟수)을 근거로 삼는다.',
      '예시 대사는 상담자가 실제로 말할 수 있는 한국어 문장으로, 2~3줄. 과장된 공감 표현(“정말 힘드셨겠어요”만 반복)은 피한다.',
      '카드는 2~3개. 아래 JSON 스키마로만 답한다:',
      JSON.stringify(COACH_SCHEMA),
    ].filter(Boolean).join('\n');
  }
  return [
    'You are a clinical coach supporting supervision. Read the (de-identified) transcript and propose techniques for the next session.',
    `Focus of this request: ${angleText}.`,
    note ? `The trainee adds: ${note}` : '',
    'Rules: do not diagnose, do not judge the client. Every card must cite something concrete in this transcript (a quote or a count).',
    'Example lines must be sentences the clinician could actually say, 2-3 lines. Avoid generic sympathy loops.',
    'Return 2-3 cards. Answer only with JSON matching this schema:',
    JSON.stringify(COACH_SCHEMA),
  ].filter(Boolean).join('\n');
}

function toCoachCards(parsed, L) {
  const cards = ((parsed && parsed.cards) || []).filter((c) => c && c.name).slice(0, 3).map((c, i) => ({
    id: `llm-${Date.now().toString(36)}-${i}`,
    name: String(c.name || ''),
    tag: String(c.tag || (L === 'ko' ? '제안' : 'Suggestion')),
    why: String(c.why || ''),
    examples: (Array.isArray(c.examples) ? c.examples : []).slice(0, 3).map((e) => ({ sp: e && e.sp === 'c' ? 'c' : 'k', text: String((e && e.text) || '') })),
    plan: String(c.plan || ''),
    score: 99 - i,
    source: 'llm',
  }));
  if (!cards.length) throw new ApiError('no coach cards', 'empty');
  return { cards };
}

export async function coach({ turns, session, settings, lang, angle, note, signal, maskText }) {
  assertProxyUsable(settings);
  const M = maskText || ((x) => x);
  const L = lang === 'ko' ? 'ko' : 'en';
  const lines = turns.map((t, i) => `[${i}] ${t.t}${t.sp === 'u' ? '' : ` ${speakerTag('counseling', L, t.sp, session)}`}: ${M(t.text)}`);
  const used = [...new Set(turns.filter((t) => t.tech).map((t) => `${t.t} ${t.tech}`))];
  const userContent = [
    (L === 'ko' ? '회기: ' : 'Session: ') + JSON.stringify({ no: session.sessionNo, date: session.date, duration: session.durationLabel, format: session.lang }),
    (L === 'ko' ? '이미 쓴 기법: ' : 'Techniques already used: ') + (used.join(' · ') || (L === 'ko' ? '없음' : 'none')),
    (L === 'ko' ? '축어록(비식별화됨):' : 'Transcript (de-identified):'),
    lines.join('\n'),
  ].join('\n');

  if (settings.transport === 'instant' || !settings.transport) {
    try {
      const raw = await chatInstant({
        messages: [
          { role: 'system', content: coachPrompt(L, angle, note) },
          { role: 'user', content: userContent },
        ],
        temperature: 0.4,
        json: true,
        signal,
      });
      const parsed = extractJson(raw);
      if (!parsed) throw new InstantError('no JSON', 'parse');
      const out = toCoachCards(parsed, L);
      out.__engine = 'pollinations';
      return out;
    } catch (e) {
      if (e && e.code === 'abort') throw new ApiError('aborted', 'abort');
      const res = suggestLocal({ ...session, turns }, L, { limit: 3 });
      return { cards: res.cards, __engine: 'local' };
    }
  }

  if (settings.transport === 'puter') {
    let content;
    try {
      content = await puterChat({
        messages: [
          { role: 'system', content: coachPrompt(L, angle, note) },
          { role: 'user', content: userContent },
        ],
        model: settings.llmModel || PUTER_MODELS.chat,
        temperature: 0.4,
        json: true,
      });
    } catch (e) {
      throw e instanceof PuterError ? new ApiError(e.message, e.code) : e;
    }
    return toCoachCards(parseModelJson(content, L), L);
  }

  let res;
  try {
    res = await fetch(`${baseOf(settings)}/chat/completions`, {
      method: 'POST',
      headers: { ...headersOf(settings), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: settings.llmModel || 'gpt-4o-mini',
        temperature: 0.4,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: coachPrompt(L, angle, note) },
          { role: 'user', content: userContent },
        ],
      }),
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('aborted', 'abort');
    throw networkError(e);
  }
  if (!res.ok) throw await readError(res);
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content || '{}';
  return toCoachCards(parseModelJson(content, L), L);
}

export { ApiError };
