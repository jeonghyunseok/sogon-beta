/**
 * 실제 API 파이프라인
 * ------------------------------------------------------------------
 * 두 가지 연결 방식을 같은 인터페이스로 다룹니다.
 *   byok  : 브라우저 → api.openai.com  (키는 이 브라우저 밖으로 나가지 않음)
 *   proxy : 브라우저 → 내 서버(server/app.py) → OpenAI (키는 서버 환경변수)
 *
 * 음성은 ① 전사 단계에서만 외부로 나가고, ② 텍스트 분석에는 마스킹된 발화만 보냅니다.
 */

const OPENAI = 'https://api.openai.com/v1';

import { systemPrompt as modeSystemPrompt, probesPrompt, modeConfig, speakerTag } from './modes.js';
import { parseJSON } from './safe.js';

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
  if (settings.transport === 'puter') return true;   // 무료 AI — 키 없이 동작(첫 사용 시 로그인 1회)
  if (settings.transport === 'proxy') return true; // 서버에 키가 있는지는 health로 확인
  return !!(settings.apiKey && settings.apiKey.trim());
}

/** 연결 확인 */
export async function testConnection(settings) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    if (settings.transport === 'puter') {
      const p = await puterPreload();
      let signedIn = false;
      try { signedIn = await puterSignedIn(); } catch { signedIn = false; }
      return { ok: true, engine: 'puter', signedIn, models: PUTER_MODELS, hasKey: Boolean(p) };
    }
    if (settings.transport === 'proxy') {
      const res = await fetch(`${baseOf(settings)}/health`, { signal: ctl.signal });
      if (!res.ok) throw await readError(res);
      const data = await res.json();
      if (data.hasKey === false) throw new ApiError('proxy has no key', 'auth');
      return { ok: true, models: data.models || {} };
    }
    const res = await fetch(`${OPENAI}/models`, { headers: headersOf(settings), signal: ctl.signal });
    if (!res.ok) throw await readError(res);
    return { ok: true };
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError('timeout', 'timeout');
    if (e instanceof ApiError) throw e;
    throw networkError(e);
  } finally {
    clearTimeout(timer);
  }
}

/* ── 전사 ─────────────────────────────────────────────────── */

/** 음성 → 화자분리 세그먼트 */
export async function transcribe({ blob, filename, settings, lang, signal, onStage }) {
  if (settings.transport === 'puter') {
    try {
      return await puterTranscribe({ blob, filename, lang, onStage });
    } catch (e) {
      throw e instanceof PuterError ? new ApiError(e.message, e.code) : e;
    }
  }

  const fd = new FormData();
  const name = filename || (lang === 'ko' ? 'session.m4a' : 'session.m4a');
  fd.append('file', blob, name);
  const model = settings.sttModel || 'gpt-4o-transcribe-diarize';
  fd.append('model', model);
  fd.append('language', lang === 'ko' ? 'ko' : 'en');
  if (settings.transport === 'proxy') {
    fd.append('session_no', '1');
  } else {
    fd.append('response_format', model.includes('diarize') ? 'diarized_json' : 'verbose_json');
    if (!model.includes('diarize')) fd.append('timestamp_granularities[]', 'segment');
  }
  if (onStage) onStage('transcribe');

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

  // 두 응답 형태(diarized_json / proxy 정규화)를 모두 받습니다.
  const segments = data.segments || data.turns || [];
  const out = segments
    .map((s) => ({
      start: Number(s.start || 0),
      end: Number(s.end || 0),
      speaker: s.speaker === 'counselor' || s.speaker === 'A' ? 'k' : s.speaker === 'client' || s.speaker === 'B' ? 'c' : s.speaker === 'C' || s.speaker === 'D' || s.speaker === 'other' ? 'x' : s.speaker === 'k' || s.speaker === 'c' || s.speaker === 'x' ? s.speaker : 'c',
      text: String(s.text || '').trim(),
    }))
    .filter((s) => s.text);

  if (!out.length) throw new ApiError(lang === 'ko' ? '전사된 발화가 없습니다.' : 'No speech was transcribed.', 'empty');
  if (onStage) onStage('transcribed', out.length);
  return { segments: out, durationSec: Number(data.durationSec || data.duration || out[out.length - 1].end || 0) };
}

/* ── 분석 ─────────────────────────────────────────────────── */

function parseModelJson(content, lang) {
  const parsed = parseJSON(content || '{}', null);
  if (!parsed || typeof parsed !== 'object') {
    throw new ApiError(lang === 'ko' ? '모델 응답을 JSON으로 읽지 못했습니다.' : 'The model response was not valid JSON.', 'parse');
  }
  return parsed;
}

export async function analyze({ mode = 'counseling', turns, session, settings, lang, format, signal, onStage, maskText }) {
  const M = maskText || ((x) => x);
  const m = modeConfig(mode);
  const who = (sp) => speakerTag(mode, lang, sp, session);
  const lines = turns.map((t, i) => `[${i}] ${t.t} ${who(t.sp)}: ${M(t.text)}`);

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
  const M = maskText || ((x) => x);
  const L = lang === 'ko' ? 'ko' : 'en';
  const lines = turns.map((t, i) => `[${i}] ${t.t} ${t.sp === 'k' ? (L === 'ko' ? '상담자' : 'Clinician') : L === 'ko' ? '내담자' : 'Client'}: ${M(t.text)}`);
  const used = [...new Set(turns.filter((t) => t.tech).map((t) => `${t.t} ${t.tech}`))];
  const userContent = [
    (L === 'ko' ? '회기: ' : 'Session: ') + JSON.stringify({ no: session.sessionNo, date: session.date, duration: session.durationLabel, format: session.lang }),
    (L === 'ko' ? '이미 쓴 기법: ' : 'Techniques already used: ') + (used.join(' · ') || (L === 'ko' ? '없음' : 'none')),
    (L === 'ko' ? '축어록(비식별화됨):' : 'Transcript (de-identified):'),
    lines.join('\n'),
  ].join('\n');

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
