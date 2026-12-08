/**
 * 소곤(Sogon) 심볼 — 모던 기하학 마크
 * ------------------------------------------------------------------
 * 손그림 말풍선·캐릭터를 걷어내고, 목소리의 결을 세 개의 둥근 바로 줄인
 * 단일 심볼로 정리했습니다. 20px에서는 파형으로, 512px에서는 정교한 타일로 읽힙니다.
 *   · 타일    : 부드러운 스퀘어(100 그리드 · rx 28) · 듀오톤 블루 그라디언트
 *   · 바      : 가운데가 긴 세 개의 라운드 막대 = 낮고 고른 목소리의 리듬
 * 이 파일 하나가 헤더·푸터·아이콘·OG 카드의 원본입니다.
 */

export const BRAND_COLORS = {
  blue: '#3182F6',
  blueDeep: '#1B64DA',
  blueLight: '#6FB0FF',
};

let seq = 0;

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 바만 그립니다(어두운 배경·단색 사용).
 *   tone='mono' 이면 단일 색(잉크)으로 그립니다.
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 28 } = opt;
  const id = `sg${++seq}`;
  const bars = mono
    ? `
      <g fill="currentColor">
        <rect x="27" y="37" width="11" height="26" rx="5.5" opacity="0.55"/>
        <rect x="44.5" y="25" width="11" height="50" rx="5.5"/>
        <rect x="62" y="37" width="11" height="26" rx="5.5" opacity="0.55"/>
      </g>`
    : `
      <g fill="#FFFFFF">
        <rect x="27" y="37" width="11" height="26" rx="5.5" opacity="0.72"/>
        <rect x="44.5" y="25" width="11" height="50" rx="5.5"/>
        <rect x="62" y="37" width="11" height="26" rx="5.5" opacity="0.72"/>
      </g>`;
  const tileSVG = tile && !mono
    ? `<defs>
        <linearGradient id="${id}" x1="14" y1="6" x2="88" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${BRAND_COLORS.blueLight}"/>
          <stop offset="0.55" stop-color="${BRAND_COLORS.blue}"/>
          <stop offset="1" stop-color="${BRAND_COLORS.blueDeep}"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="${radius}" fill="url(#${id})"/>
      <rect width="100" height="100" rx="${radius}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1.5"/>`
    : tile && mono
      ? `<rect width="100" height="100" rx="${radius}" fill="currentColor" opacity="0.08"/>`
      : '';
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false">
    ${tileSVG}${bars}
  </svg>`;
}

/** 파비콘용 — 타일 없이 바만, 현재 색을 따릅니다. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
