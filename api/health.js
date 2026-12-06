/**
 * GET /api/health — 배포 상태 확인
 *
 * 브라우저의 "연결 확인"이 이 엔드포인트를 부릅니다.
 * 키가 없어도 200을 돌려주되 hasKey:false 로 알려, 화면이 샘플 모드로 남게 합니다.
 */

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });

export const config = { maxDuration: 10 };

export async function GET() {
  const hasKey = Boolean(process.env.OPENAI_API_KEY);
  return json({
    ok: true,
    hasKey,
    mode: hasKey ? 'live' : 'missing-key',
    models: {
      stt: process.env.STT_MODEL || 'gpt-4o-transcribe-diarize',
      llm: process.env.LLM_MODEL || 'gpt-4o-mini',
    },
    beta: {
      version: '0.9.0-beta.2',
      freeRuns: 3,
      price: 0,
      channel: 'open-beta',
    },
    retention: 'zero',
    limits: {
      maxUploadMB: 4.5,
      maxDurationSec: 60,
    },
    time: new Date().toISOString(),
  });
}

export async function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      allow: 'GET, OPTIONS',
      'access-control-allow-methods': 'GET, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
