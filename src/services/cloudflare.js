/**
 * Cloudflare Workers AI — 빠른 정리 엔진
 * ------------------------------------------------------------------
 * whisper-large-v3-turbo 는 50분 회기 원가가 40원 안팎으로, **화자분리가 필요 없는**
 * 상담일지·사례개념화에 씁니다. 이 엔진의 결과는 화자 라벨이 없으므로 'u'(화자 미분리)로
 * 표시하고, 화면·내보내기·프롬프트가 그 사실을 정직하게 적습니다.
 *
 *   · BYOK: 계정 ID + API 토큰(Workers AI 권한) — 브라우저 금고에만 저장
 *   · 프록시: 서버의 CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN
 */

export const CF_MODEL = '@cf/openai/whisper-large-v3-turbo';

export function cloudflareReady(settings) {
  return !!(String((settings && settings.cfAccountId) || '').trim() && String((settings && settings.cfToken) || '').trim());
}

export function cloudflareUrl(accountId) {
  return `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(String(accountId).trim())}/ai/run/${CF_MODEL}`;
}

/** Cloudflare 응답 → 표준 세그먼트 (화자 라벨 없음 → 'u') */
export function normalizeCloudflare(payload) {
  const result = (payload && payload.result) || payload || {};
  const rawSegments = Array.isArray(result.segments) ? result.segments : [];
  let segments = rawSegments
    .map((s) => ({
      start: Number(s.start || 0),
      end: Number(s.end || 0),
      speaker: 'u',
      text: String(s.text || '').trim(),
    }))
    .filter((s) => s.text);

  if (!segments.length && Array.isArray(result.words) && result.words.length) {
    const first = result.words[0] || {};
    const last = result.words[result.words.length - 1] || {};
    const text = String(result.text || '').trim();
    if (text) {
      segments = [{ start: Number(first.start || 0), end: Number(last.end || 0), speaker: 'u', text }];
    }
  }
  if (!segments.length && result.text) {
    segments = [{ start: 0, end: 0, speaker: 'u', text: String(result.text).trim() }];
  }
  const durationSec = segments.length ? segments[segments.length - 1].end : 0;
  return { segments, durationSec, unlabeled: true };
}

export async function transcribeCloudflare({ blob, accountId, token, signal }) {
  if (!accountId || !token) throw new Error('Cloudflare credentials missing');
  const res = await fetch(cloudflareUrl(accountId), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': blob.type || 'audio/wav',
    },
    body: blob,
    signal,
  });
  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      const first = body && body.errors && body.errors[0];
      message = (first && first.message) || message;
    } catch { /* keep */ }
    const err = new Error(message);
    err.status = res.status;
    err.code = res.status === 401 || res.status === 403 ? 'auth' : 'stt_failed';
    throw err;
  }
  const payload = await res.json();
  return { ...normalizeCloudflare(payload), engine: 'cloudflare', model: CF_MODEL };
}
