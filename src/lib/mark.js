/**
 * 소곤(Sogon) 심볼 — 말풍선 하나
 * ------------------------------------------------------------------
 * v0.9.7에서 안쪽 장식(호·점)을 모두 걷어냈습니다. 남은 것은 실루엣 하나입니다.
 *   · 부드러운 말풍선 — 상담에서 오가는 말, 그리고 그 말을 남기는 기록
 *   · 아래로 흐르는 꼬리 — 목소리가 가라앉듯 부드럽게 빠집니다
 * 24px에서도 형태가 남고, 512px에서도 곡선이 정교합니다.
 * 색은 모던 인디고-바이올렛 한 계열로만 씁니다.
 * 이 파일 하나가 헤더·푸터·아이콘·OG 카드의 원본입니다.
 */

export const BRAND_COLORS = {
  indigo: '#5B4BFF',
  indigoDeep: '#3B2DC4',
  indigoLight: '#7B68FF',
  white: '#FFFFFF',
};

let seq = 0;

/** 말풍선 실루엣 — 100 그리드. 꼬리는 왼쪽 아래로 부드럽게. */
const BUBBLE =
  'M50 17c18.8 0 33 13.6 33 30.8 0 10.5-5.4 19.6-14.2 25-1.1 6.2.5 11.6 4.9 16.2-7.4-.3-13.3-2.6-17.6-6.9-1.9.3-3.9.4-6.1.4-18.8 0-33-13.6-33-30.8S31.2 17 50 17z';

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 글리프만 그립니다(밝은 배경·단색 자리).
 *   mono=true 이면 한 색(잉크)으로 그립니다.
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 27 } = opt;
  const id = `sg${++seq}`;

  const inner = mono
    ? `<path d="${BUBBLE}" fill="none" stroke="currentColor" stroke-width="7.2" stroke-linejoin="round"/>`
    : `<path d="${BUBBLE}" fill="${BRAND_COLORS.white}"/>`;

  const tileSVG = tile && !mono
    ? `<defs>
        <linearGradient id="${id}" x1="14" y1="6" x2="86" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${BRAND_COLORS.indigoLight}"/>
          <stop offset="0.6" stop-color="${BRAND_COLORS.indigo}"/>
          <stop offset="1" stop-color="${BRAND_COLORS.indigoDeep}"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="${radius}" fill="url(#${id})"/>`
    : tile && mono
      ? `<rect width="100" height="100" rx="${radius}" fill="currentColor" opacity="0.08"/>`
      : '';

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false">
    ${tileSVG}${inner}
  </svg>`;
}

/** 파비콘용 — 타일 없이 글리프만, 현재 색을 따릅니다. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
