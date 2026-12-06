/**
 * 긴 녹음 → 16kHz 모노 WAV 청크
 * ------------------------------------------------------------------
 * 50분 회기(m4a 25~50MB)는 어느 경로로도 한 번에 들어가지 않습니다.
 *   · 무료 AI(Puter) 25MB · Vercel 프록시 4.5MB/60초 · OpenAI 전사 25MB
 *   · OpenAI 화자분리 모델은 출력 2,000토큰 상한이라 50분을 한 번에 못 담습니다.
 *
 * 그래서 브라우저 안에서(음성은 서버로 보내지 않습니다):
 *   1) WebAudio 로 디코딩하며 16kHz 모노로 다운샘플 (50분 ≈ 96MB PCM → 청크로 나눠 전송)
 *   2) 10분 또는 바이트 한도(3.5MB 등)마다 자르되, 경계는 **무음 지점**을 우선 고릅니다.
 *   3) 청크별 전사 결과의 start/end 에 청크 오프셋을 더해 하나의 축어록으로 병합합니다.
 *
 * 브라우저가 디코딩하지 못하는 형식이면 안전하게 원본 1개 청크로 되돌립니다(fallback).
 * 그때는 부르는 쪽이 크기 한도를 확인해 안내합니다.
 */

export const TARGET_RATE = 16000;
export const BYTES_PER_SEC = TARGET_RATE * 2; // 16-bit mono
const HEADER_BYTES = 44;

/** 엔진별 청크 한도 — 초와 바이트 중 작은 쪽으로 자릅니다. */
export const CHUNK_LIMITS = {
  openai: { maxSeconds: 600, maxBytes: 20 * 1024 * 1024 },      // 10분 · 25MB 한도
  puter: { maxSeconds: 600, maxBytes: 20 * 1024 * 1024 },       // 10분 · 25MiB 한도
  proxy: { maxSeconds: 600, maxBytes: 3.5 * 1024 * 1024 },      // Vercel 4.5MB 본문
  deepgram: { maxSeconds: 1200, maxBytes: 90 * 1024 * 1024 },   // 2GB 한도, 20분씩
  cloudflare: { maxSeconds: 600, maxBytes: 20 * 1024 * 1024 },
};

export class DecodeError extends Error {
  constructor(message = 'decode') {
    super(message);
    this.name = 'DecodeError';
    this.code = 'decode';
  }
}

export function decoderAvailable() {
  const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  return typeof C === 'function';
}

/** 바이트 → 초 (WAV PCM16 모노 기준) */
export function secondsForBytes(bytes) {
  return Math.max(1, Math.floor((bytes - HEADER_BYTES) / BYTES_PER_SEC));
}

/**
 * 오디오 Blob → { samples: Float32Array(16k mono), durationSec }
 * OfflineAudioContext 를 16kHz 로 만들면 decodeAudioData 가 그 레이트로 리샘플합니다.
 */
export async function decodeMono16k(blob) {
  const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
  if (typeof C !== 'function') throw new DecodeError('no-audio-context');
  let bytes;
  try {
    bytes = await blob.arrayBuffer();
  } catch {
    throw new DecodeError('read-failed');
  }
  let decoded;
  try {
    const ctx = new C(1, 1, TARGET_RATE);
    decoded = await ctx.decodeAudioData(bytes);
  } catch {
    throw new DecodeError('unsupported-audio');
  }
  if (!decoded || !decoded.length) throw new DecodeError('empty-audio');

  const length = decoded.length;
  const channels = Math.max(1, decoded.numberOfChannels || 1);
  let mono = new Float32Array(length);
  for (let ch = 0; ch < channels; ch += 1) {
    const data = decoded.getChannelData(ch);
    for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
  }

  const rate = Number(decoded.sampleRate) || TARGET_RATE;
  if (Math.abs(rate - TARGET_RATE) > 1) {
    // 일부 브라우저가 리샘플하지 않는 경우를 위한 선형 보간(짧은 파일 위주).
    const ratio = rate / TARGET_RATE;
    const n = Math.max(1, Math.floor(length / ratio));
    const small = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const pos = i * ratio;
      const i0 = pos | 0;
      const f = pos - i0;
      const a = mono[i0] || 0;
      const b = mono[i0 + 1] == null ? a : mono[i0 + 1];
      small[i] = a * (1 - f) + b * f;
    }
    mono = small;
  }
  return { samples: mono, durationSec: mono.length / TARGET_RATE };
}

/** 한 청크의 최대 샘플 수 (초·바이트 한도 중 작은 쪽) */
export function chunkSamples(limits = {}) {
  const maxSeconds = Math.max(5, Number(limits.maxSeconds) || 600);
  const maxBytes = Math.max(64 * 1024, Number(limits.maxBytes) || 20 * 1024 * 1024);
  return Math.min(maxSeconds * TARGET_RATE, secondsForBytes(maxBytes) * TARGET_RATE);
}

/** 무음에 가까운 지점 — 이상적 경계 ±12초 안에서 에너지가 가장 낮은 창 */
export function findQuietCut(samples, from, ideal, maxCut) {
  const window = Math.floor(TARGET_RATE * 0.25);
  const lo = Math.max(from + TARGET_RATE, ideal - TARGET_RATE * 12);
  const hi = Math.min(maxCut, ideal + TARGET_RATE * 12);
  if (hi - lo < window * 2) return Math.min(ideal, maxCut);
  let best = ideal;
  let bestEnergy = Infinity;
  for (let p = lo; p + window <= hi; p += window) {
    let energy = 0;
    for (let i = p; i < p + window; i += 16) energy += samples[i] * samples[i];
    if (energy < bestEnergy) { bestEnergy = energy; best = p; }
  }
  return best;
}

/** 샘플 배열 → [{start,end}] (end 배타) */
export function planChunks(samples, limits = {}) {
  return planChunksFor(samples, limits);
}

/** 같은 일을 샘플을 인자로 받는 형태로도 제공(테스트·명시성). */
export function planChunksFor(samples, limits = {}) {
  const cap = chunkSamples(limits);
  const length = samples ? samples.length : 0;
  if (!length || length <= cap) return [{ start: 0, end: length }];
  const out = [];
  let cursor = 0;
  while (cursor < length) {
    const remaining = length - cursor;
    if (remaining <= cap) { out.push({ start: cursor, end: length }); break; }
    const ideal = cursor + cap;
    const end = findQuietCut(samples, cursor, ideal, length);
    out.push({ start: cursor, end: end > cursor + TARGET_RATE ? end : ideal });
    cursor = out[out.length - 1].end;
  }
  return out;
}

/** Float32 샘플 구간 → WAV(PCM16 mono 16k) Blob */
export function encodeWav(samples, start = 0, end = samples.length) {
  const n = Math.max(0, end - start);
  const buffer = new ArrayBuffer(HEADER_BYTES + n * 2);
  const view = new DataView(buffer);
  const str = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  str(0, 'RIFF');
  view.setUint32(4, 36 + n * 2, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);            // PCM
  view.setUint16(22, 1, true);            // mono
  view.setUint32(24, TARGET_RATE, true);
  view.setUint32(28, TARGET_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  str(36, 'data');
  view.setUint32(40, n * 2, true);
  let offset = HEADER_BYTES;
  for (let i = 0; i < n; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[start + i] || 0));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * 녹음 → 청크 배열.
 * @returns {{fallback:boolean, durationSec:number, chunks:{blob:Blob,offsetSec:number,durationSec:number,index:number,total:number,filename:string}[]}}
 */
export async function prepareChunks(blob, limits = {}, { filename = 'session.wav', onProgress } = {}) {
  let decoded;
  try {
    decoded = await decodeMono16k(blob);
  } catch (e) {
    return {
      fallback: true,
      durationSec: 0,
      reason: e && e.code ? e.code : 'decode',
      chunks: [{ blob, offsetSec: 0, durationSec: 0, index: 0, total: 1, filename }],
    };
  }
  const { samples, durationSec } = decoded;
  const ranges = planChunksFor(samples, limits);
  const base = String(filename || 'session.wav').replace(/\.[^.]+$/, '') || 'session';
  const chunks = ranges.map((range, i) => {
    const chunk = {
      blob: encodeWav(samples, range.start, range.end),
      offsetSec: range.start / TARGET_RATE,
      durationSec: (range.end - range.start) / TARGET_RATE,
      index: i,
      total: ranges.length,
      filename: ranges.length > 1 ? `${base}-p${i + 1}.wav` : `${base}.wav`,
    };
    if (onProgress) onProgress({ index: i, total: ranges.length, offsetSec: chunk.offsetSec });
    return chunk;
  });
  return { fallback: false, durationSec, chunks };
}

/**
 * 청크별 전사 결과 병합.
 * 각 청크의 화자 번호는 요청마다 다시 매겨지므로, 같은 번호는 이전 청크의 역할을 이어받습니다.
 * (2인 회기에서 안정적. 3인 이상의 자동 클러스터링은 다음 단계 — 수동 병합 전까지의 휴리스틱.)
 */
export function mergeChunkResults(parts) {
  const out = [];
  let mapping = {};
  // 제공자 라벨 → 역할 (의미가 정해진 라벨은 그대로, 숫자 라벨은 청크별로 이어받음)
  const canonical = (raw) => {
    const v = String(raw);
    if (v === 'A' || v === 'k' || v === 'counselor') return 'k';
    if (v === 'B' || v === 'c' || v === 'client') return 'c';
    if (v === 'C' || v === 'D' || v === 'x' || v === 'other') return 'x';
    if (v === 'u' || v === '') return 'u';
    return null;
  };
  parts.forEach((part) => {
    const segments = Array.isArray(part && part.segments) ? part.segments : [];
    const labels = [];
    segments.forEach((seg) => {
      const raw = seg && seg.speaker != null ? String(seg.speaker) : 'u';
      if (!labels.includes(raw)) labels.push(raw);
    });
    const next = {};
    labels.forEach((raw) => {
      const fixed = canonical(raw);
      if (fixed) next[raw] = fixed;
      else if (mapping[raw]) next[raw] = mapping[raw];
    });
    const used = new Set(Object.values(next));
    const free = ['k', 'c', 'x'].filter((role) => !used.has(role));
    let extra = 3;
    labels.forEach((raw) => {
      if (next[raw]) return;
      if (raw === 'u') { next[raw] = 'u'; return; }
      const role = free.shift() || `s${++extra}`;
      next[raw] = role;
    });
    mapping = next;
    const offset = Number(part && part.offsetSec) || 0;
    segments.forEach((seg) => {
      const raw = seg && seg.speaker != null ? String(seg.speaker) : 'u';
      const text = String((seg && seg.text) || '').trim();
      if (!text) return;
      out.push({
        start: Number(seg.start || 0) + offset,
        end: Number(seg.end || 0) + offset,
        speaker: next[raw] || 'u',
        text,
      });
    });
  });
  out.sort((a, b) => a.start - b.start);
  return out;
}
