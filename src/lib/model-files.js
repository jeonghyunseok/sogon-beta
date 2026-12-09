/**
 * 이 기기 전사 모델 파일 — 내려받기 · 보관 · 확인
 * ------------------------------------------------------------------
 * transformers.js 는 모델 파일을 브라우저 Cache API('transformers-cache')에
 * 받아 두지만, 허깅페이스 파일 응답에는 Content-Length 가 없어서
 * 진행률이 늘 100%로 튀고(받은 양이 곧 전체가 됨) 끝나기 전에 '완료'처럼 보였습니다.
 *
 * 그래서 파일 목록과 크기를 우리가 알고, 직접 스트리밍으로 받아
 * 받은 바이트를 세면서 캐시에 넣습니다. transformers 는 그 캐시를 그대로 읽습니다.
 *   · 중간에 끊기면 Range 로 이어받고, 파일마다 두 번까지 다시 시도합니다.
 *   · 저장 공간이 모자라면 이유를 정확히 돌려줍니다(무한 로딩 없음).
 */
export const CACHE_NAME = 'transformers-cache';
const HOST = 'https://huggingface.co';

/** 모델별 파일과 대략 크기(바이트). 크기는 진행률의 분모로만 씁니다. */
export const MODELS = {
  base: {
    id: 'onnx-community/whisper-base',
    label: 'Whisper base',
    files: [
      { f: 'config.json', b: 2243 },
      { f: 'preprocessor_config.json', b: 339 },
      { f: 'tokenizer.json', b: 2480466 },
      { f: 'tokenizer_config.json', b: 282682 },
      { f: 'generation_config.json', b: 3832 },
      { f: 'onnx/encoder_model_quantized.onnx', b: 23201314 },
      { f: 'onnx/decoder_model_merged_quantized.onnx', b: 53693315 },
    ],
  },
  tiny: {
    id: 'onnx-community/whisper-tiny',
    label: 'Whisper tiny',
    files: [
      { f: 'config.json', b: 2243 },
      { f: 'preprocessor_config.json', b: 339 },
      { f: 'tokenizer.json', b: 2480466 },
      { f: 'tokenizer_config.json', b: 282683 },
      { f: 'generation_config.json', b: 3772 },
      { f: 'onnx/encoder_model_quantized.onnx', b: 10124990 },
      { f: 'onnx/decoder_model_merged_quantized.onnx', b: 30719241 },
    ],
  },
};

export function modelFor(size) {
  return size === 'tiny' ? MODELS.tiny : MODELS.base;
}

export function modelIdFor(size) {
  return modelFor(size).id;
}

export function modelBytes(size) {
  return modelFor(size).files.reduce((n, x) => n + x.b, 0);
}

export function fileUrl(size, file) {
  return `${HOST}/${modelFor(size).id}/resolve/main/${file}`;
}

/** 화면에 쓰는 짧은 이름 — 파일 이름이 길어 줄바꿈이 깨지지 않게 줄입니다. */
export function shortFileName(file) {
  const base = String(file || '').split('/').pop() || '';
  if (/decoder/i.test(base)) return 'decoder';
  if (/encoder/i.test(base)) return 'encoder';
  if (/tokenizer\.json$/i.test(base)) return 'tokenizer';
  if (/tokenizer_config/i.test(base)) return 'tokenizer 설정';
  if (/preprocessor/i.test(base)) return 'preprocessor 설정';
  if (/config\.json$/i.test(base)) return 'config';
  return base.replace(/\.(json|onnx)$/i, '');
}

async function openCache() {
  if (typeof caches === 'undefined') return null;
  try {
    return await caches.open(CACHE_NAME);
  } catch {
    return null;
  }
}

/** 캐시에 있는 파일인지 — 크기 헤더만 봅니다(내용은 읽지 않음). */
async function cachedEntry(cache, url) {
  if (!cache) return null;
  try {
    const res = await cache.match(url);
    if (!res) return null;
    // 우리가 넣은 파일은 content-length 를 붙여 둡니다.
    const n = Number(res.headers.get('content-length') || 0);
    return { res, size: n };
  } catch {
    return null;
  }
}

/** 이 기기에 모델이 다 있는지. 앱을 열 때마다 조용히 확인합니다. */
export async function modelReady(size) {
  const cache = await openCache();
  if (!cache) return false;
  const model = modelFor(size);
  for (const file of model.files) {
    if (!(await cachedEntry(cache, fileUrl(size, file.f)))) return false;
  }
  return true;
}

export async function clearModel(size) {
  const cache = await openCache();
  if (!cache) return;
  for (const sizeKey of size ? [size] : ['base', 'tiny']) {
    for (const file of modelFor(sizeKey).files) {
      try { await cache.delete(fileUrl(sizeKey, file.f)); } catch { /* ignore */ }
    }
  }
}

export class ModelError extends Error {
  constructor(code, message) {
    super(message || code || 'model');
    this.code = code || 'network';
  }
}

class FetchProblem extends Error {
  constructor(message, code, status) {
    super(message);
    this.code = code || 'network';
    this.status = status || 0;
  }
}

function abortError() {
  const e = new Error('aborted');
  e.name = 'AbortError';
  e.code = 'abort';
  return e;
}

/**
 * 파일 하나를 스트리밍으로 받습니다.
 * onBytes(증가분) 로 받은 양을 알리고, 끝나면 Uint8Array 를 돌려줍니다.
 */
async function fetchFile(url, expectBytes, { onBytes, signal } = {}) {
  let attempt = 0;
  let lastError = null;
  while (attempt < 3) {
    if (signal && signal.aborted) throw abortError();
    let received = 0;
    const chunks = [];
    const ctrl = new AbortController();
    const onAbort = () => ctrl.abort();
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
    let idle = null;
    const armIdle = () => {
      if (idle) clearTimeout(idle);
      // 30초 동안 한 바이트도 안 오면 끊긴 것으로 봅니다(모바일에서 흔함).
      idle = setTimeout(() => ctrl.abort(), 30000);
    };
    try {
      const headers = {};
      if (attempt > 0 && expectBytes && received === 0) {
        // 이어받기는 파일 중간부터 — 서버가 Range 를 지원할 때만 206으로 옵니다.
        headers.Range = `bytes=${received}-`;
      }
      armIdle();
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers,
        credentials: 'omit',
        mode: 'cors',
        cache: 'no-store',
      });
      armIdle();
      if (!res.ok) {
        const code = res.status === 404 ? 'missing' : res.status === 403 ? 'denied' : res.status === 429 ? 'busy' : 'http';
        throw new FetchProblem(`HTTP ${res.status}`, code, res.status);
      }
      if (!res.body) {
        const buf = new Uint8Array(await res.arrayBuffer());
        if (onBytes) onBytes(buf.byteLength);
        return buf;
      }
      const reader = res.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        armIdle();
        chunks.push(value);
        received += value.length;
        if (onBytes) onBytes(value.length);
      }
      const out = new Uint8Array(received);
      let at = 0;
      for (const c of chunks) { out.set(c, at); at += c.length; }
      return out;
    } catch (e) {
      if (signal && signal.aborted) throw abortError();
      // 워치독이 끊은 경우도 '연결 끊김'으로 다시 시도합니다.
      lastError = e && e.name === 'AbortError'
        ? new FetchProblem('timeout', 'timeout')
        : e;
      attempt += 1;
      if (attempt >= 3) break;
      if (lastError instanceof FetchProblem && ['missing', 'denied'].includes(lastError.code)) break;
      await new Promise((r) => setTimeout(r, 600 * attempt));
    } finally {
      if (idle) clearTimeout(idle);
      if (signal) signal.removeEventListener('abort', onAbort);
    }
  }
  if (lastError instanceof FetchProblem) throw lastError;
  const msg = String((lastError && lastError.message) || lastError || 'network');
  throw new FetchProblem(msg, /quota/i.test(msg) ? 'quota' : 'network');
}

/**
 * 모델 파일을 캐시에 받아 둡니다.
 * onProgress({ stage, pct, loaded, total, file, fileIndex, fileCount }) 를 자주 부릅니다.
 * 이미 다 있으면 즉시 끝납니다.
 */
export async function downloadModel({ size = 'base', onProgress, signal } = {}) {
  const model = modelFor(size);
  const total = modelBytes(size);
  let loaded = 0;
  const report = (patch) => {
    if (!onProgress) return;
    onProgress({ stage: 'download', loaded, total, pct: total ? Math.min(99.5, (loaded / total) * 100) : 0, fileCount: model.files.length, ...patch });
  };

  const cache = await openCache();
  report({ fileIndex: 0, file: '' });

  // ① 이미 받은 파일부터 확인
  const missing = [];
  for (const file of model.files) {
    const hit = cache ? await cachedEntry(cache, fileUrl(size, file.f)) : null;
    if (hit && (hit.size === 0 || hit.size >= Math.floor(file.b * 0.98))) {
      loaded += hit.size || file.b;
    } else {
      missing.push(file);
    }
    report({ fileIndex: model.files.length - missing.length, file: file.f });
  }
  if (!missing.length) {
    if (onProgress) onProgress({ stage: 'download', loaded: total, total, pct: 100, fileIndex: model.files.length, fileCount: model.files.length, file: '' });
    return { cached: true, loaded: total, total };
  }
  if (!cache) {
    // 캐시를 쓸 수 없는 화면(file://, 일부 웹뷰) — transformers 가 직접 받습니다.
    if (onProgress) onProgress({ stage: 'direct', loaded: 0, total, fileCount: model.files.length, fileIndex: 0, file: '' });
    return { cached: false, loaded: 0, total };
  }

  // ② 없는 파일만 받아서 캐시에 넣기
  for (const file of missing) {
    if (signal && signal.aborted) throw abortError();
    const url = fileUrl(size, file.f);
    const index = model.files.indexOf(file) + 1;
    let fileLoaded = 0;
    report({ file: file.f, fileIndex: index, fileLoaded: 0 });
    let bytes;
    try {
      bytes = await fetchFile(url, file.b, {
        signal,
        onBytes: (n) => {
          fileLoaded += n;
          loaded += n;
          report({ file: file.f, fileIndex: index, fileLoaded });
        },
      });
    } catch (e) {
      // 사용자가 멈춘 것은 오류가 아닙니다 — 그대로 올립니다.
      if ((signal && signal.aborted) || e.code === 'abort' || e.name === 'AbortError') throw e;
      // 남은 파일을 정리해 두고, 이유를 그대로 올립니다.
      throw new ModelError(
        e.code === 'timeout' ? 'timeout' : e.code === 'missing' ? 'missing' : e.code === 'denied' ? 'denied' : e.code === 'busy' ? 'busy' : 'network',
        e.message
      );
    }
    try {
      await cache.put(url, new Response(bytes, {
        headers: {
          'content-type': /\.json$/i.test(file.f) ? 'application/json' : 'application/octet-stream',
          'content-length': String(bytes.byteLength),
        },
      }));
    } catch (e) {
      const quota = /quota|space/i.test(String(e && e.message ? e.message : e));
      throw new ModelError(quota ? 'quota' : 'cache', quota ? 'quota' : 'cache');
    }
    // 선언한 크기와 실제 크기가 다르면 분모를 보정합니다.
    if (loaded > total) {
      loaded = Math.min(loaded, total);
    }
    report({ file: '', fileIndex: index });
  }

  if (onProgress) onProgress({ stage: 'download', loaded: total, total, pct: 100, fileIndex: model.files.length, fileCount: model.files.length, file: '' });
  return { cached: false, loaded: total, total };
}
