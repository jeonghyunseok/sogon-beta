/**
 * 무로그인 음성 인식 — 이 브라우저 안에서만
 * ------------------------------------------------------------------
 *  ① 실시간 녹음: MediaRecorder(원본 보관) + 브라우저 내장 SpeechRecognition
 *     (Chrome·Edge·Safari 일부). 녹음 중·종료 즉시 축어록이 만들어집니다.
 *  ② 파일 업로드: @huggingface/transformers 를 CDN에서 동적 import 해
 *     Whisper(onnx-community/whisper-tiny|base)로 로컬 전사합니다.
 *     오디오는 서버로 올라가지 않습니다.
 *
 * 둘 다 안 되는 환경(미니앱 웹뷰·오프라인·구형 브라우저)에서는 예외를 던지고,
 * 화면이 “텍스트 붙여넣기”로 안전하게 넘어갑니다.
 */

import { downloadModel, modelIdFor as modelIdOf, ModelError } from './model-files.js';

const CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5/+esm';
const WASM_PATH = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5/dist/';

export class SttError extends Error {
  constructor(message, code) {
    super(message || 'stt failed');
    this.code = code || 'stt';
  }
}

/* ── ① 실시간 음성 인식 ───────────────────────────────────── */

export function speechCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function speechAvailable() {
  return Boolean(speechCtor());
}

export function speechLang(lang) {
  return lang === 'en' ? 'en-US' : 'ko-KR';
}

/**
 * 실시간 인식기를 시작합니다. 브라우저가 지원하지 않으면 null.
 * handlers: { onInterim(text), onFinal(text, elapsedSec), onError(code), onEnd() }
 */
export function startSpeechRecognition(lang, handlers = {}) {
  const Ctor = speechCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = speechLang(lang);
  rec.continuous = true;
  rec.interimResults = true;
  rec.maxAlternatives = 1;

  const startedAt = Date.now();
  let stopped = false;
  let finalText = '';
  let restarting = false;

  rec.onresult = (event) => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = String((result[0] && result[0].transcript) || '').trim();
      if (!text) continue;
      if (result.isFinal) {
        finalText = `${finalText} ${text}`.trim();
        const elapsed = Math.max(0, (Date.now() - startedAt) / 1000);
        if (handlers.onFinal) handlers.onFinal(text, elapsed);
      } else {
        interim = `${interim} ${text}`.trim();
      }
    }
    if (handlers.onInterim) handlers.onInterim(interim);
  };

  rec.onerror = (event) => {
    const code = event && event.error ? event.error : 'speech';
    // 'no-speech'·'aborted' 는 정상적인 침묵/중단입니다.
    if (handlers.onError && !['no-speech', 'aborted'].includes(code)) handlers.onError(code);
  };

  rec.onend = () => {
    if (stopped) {
      if (handlers.onEnd) handlers.onEnd();
      return;
    }
    // Chrome 은 침묵이 길면 스스로 끝냅니다 — 녹음 중이면 다시 이어 붙입니다.
    if (restarting) return;
    restarting = true;
    setTimeout(() => {
      restarting = false;
      if (stopped) return;
      try { rec.start(); } catch { if (handlers.onEnd) handlers.onEnd(); }
    }, 250);
  };

  try {
    rec.start();
  } catch {
    return null;
  }

  return {
    stop() {
      stopped = true;
      try { rec.stop(); } catch { /* ignore */ }
    },
    abort() {
      stopped = true;
      try { rec.abort(); } catch { /* ignore */ }
    },
    get text() { return finalText; },
  };
}

/* ── ② 브라우저 로컬 Whisper ─────────────────────────────── */

let modPromise = null;
async function loadTransformers() {
  if (!modPromise) {
    modPromise = import(/* @vite-ignore */ CDN).then((mod) => {
      const env = mod.env;
      if (env) {
        env.allowLocalModels = false;
        env.useBrowserCache = true;
        if (env.backends && env.backends.onnx && env.backends.onnx.wasm) {
          env.backends.onnx.wasm.wasmPaths = WASM_PATH;
          // 전사는 별도 워커에서 돌려, 녹음 화면·타이머·버튼이 멈추지 않게 합니다.
          env.backends.onnx.wasm.proxy = true;
          env.backends.onnx.wasm.numThreads = 1;
        }
      }
      return mod;
    }).catch((e) => {
      modPromise = null;
      throw new SttError(String(e && e.message ? e.message : e), 'cdn');
    });
  }
  return modPromise;
}

const pipelines = new Map();

/** WebGPU 는 실제 어댑터가 잡힐 때만 사용합니다(헤드리스·구형 기기에서 실패). */
async function detectGpu() {
  if (typeof navigator === 'undefined' || !navigator.gpu || !navigator.gpu.requestAdapter) return false;
  try { return Boolean(await navigator.gpu.requestAdapter()); } catch { return false; }
}

function sizeFor(lang, size) {
  return size === 'base' || size === 'tiny' ? size : (lang === 'en' ? 'tiny' : 'base');
}

/** 같은 모델을 두 번 받지 않게 — 동시에 불려도 한 번만 내려받습니다. */
const prefetching = new Map();
function ensureModel(size, onProgress, signal) {
  const key = sizeFor('ko', size);
  if (!prefetching.has(key)) {
    prefetching.set(key, downloadModel({ size: key, onProgress, signal }).catch((e) => {
      prefetching.delete(key);
      throw e;
    }));
  } else if (onProgress) {
    // 이미 받는 중이면 진행률만 이어서 알려 줍니다(새로 시작하지 않음).
    prefetching.get(key).then((r) => onProgress({ stage: 'download', loaded: r.loaded, total: r.total, pct: 100 })).catch(() => {});
  }
  return prefetching.get(key);
}

async function getPipeline(lang, size, onProgress, signal) {
  const { pipeline } = await loadTransformers();
  const sizeKey = sizeFor(lang, size);
  const id = modelIdOf(sizeKey);
  if (pipelines.has(id)) return pipelines.get(id);

  const progress = (p) => {
    if (!onProgress || !p) return;
    // transformers 자체 진행률은 캐시를 읽는 속도라 의미가 없습니다 — 우리 계수만 씁니다.
    if (p.status === 'done') onProgress({ stage: 'warm' });
  };

  if (signal && signal.aborted) throw new SttError('aborted', 'abort');

  // 모델 파일은 우리가 직접 받아 캐시에 넣습니다(진행률을 정확히 세기 위해).
  try {
    await ensureModel(sizeKey, onProgress, signal);
  } catch (e) {
    if (e instanceof ModelError) throw new SttError(e.message, e.code);
    throw e;
  }
  if (signal && signal.aborted) throw new SttError('aborted', 'abort');
  if (onProgress) onProgress({ stage: 'warm' });

  // 기기 GPU(WebGPU)는 fp32 모델(약 300MB)을 따로 받아야 해서, 미리 받아 둔
  // q8 파일과 어긋납니다. 한 번 받은 파일로 언제나 돌아가도록 wasm q8 만 씁니다.
  const attempts = [{ device: 'wasm', dtype: 'q8' }];

  let lastErr = null;
  for (const opts of attempts) {
    try {
      const pipe = await pipeline('automatic-speech-recognition', id, { ...opts, progress_callback: progress });
      pipelines.set(id, pipe);
      return pipe;
    } catch (e) {
      lastErr = e;
    }
  }
  // 워커(프록시)를 못 쓰는 화면이면 이번만 메인 스레드로 다시 시도합니다.
  try {
    const mod = await loadTransformers();
    if (mod.env?.backends?.onnx?.wasm?.proxy) {
      mod.env.backends.onnx.wasm.proxy = false;
      for (const opts of attempts) {
        try {
          const pipe = await pipeline('automatic-speech-recognition', id, { ...opts, progress_callback: progress });
          pipelines.set(id, pipe);
          return pipe;
        } catch (e) {
          lastErr = e;
        }
      }
    }
  } catch { /* ignore */ }
  throw new SttError(String(lastErr && lastErr.message ? lastErr.message : lastErr), 'model');
}

/** 업로드 오디오 → 16kHz 모노 Float32 */
async function decodeAudio(blob) {
  let ctx = null;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new SttError('오디오 기능이 없는 화면입니다.', 'decode');
    const buf = await blob.arrayBuffer();
    ctx = new AC();
    const decoded = await ctx.decodeAudioData(buf.slice(0));
    const seconds = decoded.duration;
    const frames = Math.max(1, Math.ceil(seconds * 16000));
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Offline) throw new SttError('오디오 변환을 할 수 없는 화면입니다.', 'decode');
    const off = new Offline(1, frames, 16000);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start(0);
    const rendered = await off.startRendering();
    return { pcm: rendered.getChannelData(0), duration: seconds };
  } catch (e) {
    if (e instanceof SttError) throw e;
    throw new SttError('이 녹음 형식을 브라우저에서 읽지 못했습니다.', 'decode');
  } finally {
    if (ctx) { try { await ctx.close(); } catch { /* ignore */ } }
  }
}

function toSegments(result, lang) {
  const chunks = (result && result.chunks) || [];
  if (chunks.length) {
    return chunks
      .map((c) => {
        const ts = c.timestamp || [];
        const start = Number(ts[0]) || 0;
        const end = Number(ts[1]) || start;
        return { start, end, speaker: 'u', text: String(c.text || '').trim() };
      })
      .filter((s) => s.text);
  }
  const text = String((result && result.text) || '').trim();
  if (!text) return [];
  // 타임스탬프가 없으면 문장 단위로 나눠 순서만 유지합니다.
  const parts = text.split(/(?<=[.!?。？！])\s+/).filter(Boolean);
  const step = 4;
  return parts.map((t, i) => ({ start: i * step, end: (i + 1) * step, speaker: 'u', text: t.trim() }));
}

/**
 * 파일을 브라우저 안에서 전사합니다.
 * @param {{blob:Blob, lang:'ko'|'en', size?:'tiny'|'base', onProgress?:Function, signal?:AbortSignal}} p
 */
export async function transcribeWhisper({ blob, lang = 'ko', size, onProgress, signal } = {}) {
  if (!blob) throw new SttError('음성이 없습니다.', 'empty');
  if (signal && signal.aborted) throw new SttError('aborted', 'abort');

  if (onProgress) onProgress({ stage: 'decode' });
  const { pcm, duration } = await decodeAudio(blob);
  if (signal && signal.aborted) throw new SttError('aborted', 'abort');
  if (duration < 0.3) throw new SttError(lang === 'ko' ? '녹음이 너무 짧습니다.' : 'The recording is too short.', 'empty');
  if (duration > 7200) {
    throw new SttError(lang === 'ko'
      ? '2시간이 넘는 파일은 이 기기에서 나눠서 글로 바꿀 수 없습니다. 50분 단위로 나눠 올려 주세요.'
      : 'Files over two hours cannot be turned into text on this device. Split them into parts under 50 minutes.', 'long');
  }

  const pipe = await getPipeline(lang, size, onProgress, signal);
  if (onProgress) onProgress({ stage: 'transcribe', pct: 0, duration });

  // 긴 파일은 30초 창으로 나눠 전사하고 타임스탬프를 합칩니다.
  const chunkLength = 30;
  const stride = 5;
  const startedAt = Date.now();
  let ticker = null;
  if (onProgress) {
    ticker = setInterval(() => {
      const elapsed = (Date.now() - startedAt) / 1000;
      const pct = Math.max(1, Math.min(97, Math.round((elapsed / Math.max(8, duration / 6)) * 100)));
      onProgress({ stage: 'transcribe', pct, duration });
    }, 900);
  }

  let output;
  try {
    output = await pipe(pcm, {
      language: lang === 'en' ? 'english' : 'korean',
      task: 'transcribe',
      return_timestamps: true,
      chunk_length_s: chunkLength,
      stride_length_s: stride,
    });
  } catch (e) {
    throw new SttError(String(e && e.message ? e.message : e), 'model');
  } finally {
    if (ticker) clearInterval(ticker);
  }

  if (signal && signal.aborted) throw new SttError('aborted', 'abort');
  const segments = toSegments(output, lang);
  if (!segments.length) throw new SttError(lang === 'ko' ? '알아들은 말이 없습니다.' : 'No speech was found in the audio.', 'empty');

  if (onProgress) onProgress({ stage: 'done', pct: 100 });
  return { segments, durationSec: duration, engine: 'local-whisper', unlabeled: true };
}

/**
 * 모델만 미리 받아 둡니다(전사 없음). 앱이 처음 열릴 때 백그라운드로 부르는 용도.
 * 브라우저 캐시에 남으므로 다음 전사부터는 다시 받지 않습니다.
 */
export async function preloadWhisper({ lang = 'ko', size, onProgress, signal } = {}) {
  const pipe = await getPipeline(lang, size, onProgress, signal);
  if (onProgress) onProgress({ stage: 'ready' });
  return Boolean(pipe);
}

/** 캐시된 모델을 비웁니다(메모리 회수). */
export function releaseWhisper() {
  pipelines.clear();
}
