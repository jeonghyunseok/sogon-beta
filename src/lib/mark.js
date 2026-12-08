/**
 * 소곤(Sogon) 심볼 — 감싸 안는 말풍선
 * ------------------------------------------------------------------
 * v0.9.6에서 목소리 막대 세 개를 걷어냈습니다. 남은 것은 두 가지입니다.
 *   · 말풍선 실루엣 — 상담에서 오가는 말, 그리고 그 말을 남기는 기록
 *   · 안쪽의 호와 점 — 목소리를 감싸 안는 손길과, 그 안의 작은 목소리
 * 24px에서는 말풍선과 점만 남아도 형태가 살아 있고, 512px에서는 호의 곡선이
 * 정교하게 읽힙니다. 색은 딥 세이지 포레스트 한 계열로만 씁니다.
 * 이 파일 하나가 헤더·푸터·아이콘·OG 카드의 원본입니다.
 */

export const BRAND_COLORS = {
  forest: '#1E5E4B',
  forestDeep: '#123A2E',
  forestLight: '#2C7A5F',
  ivory: '#FBFBF7',
};

let seq = 0;

/** 말풍선 실루엣 — 100 그리드. 꼬리는 왼쪽 아래로. */
const BUBBLE = 'M50 17.5c18.2 0 32 12.9 32 28.4S68.2 74.3 50 74.3h-3.4L31.4 85.2V70.8C24.6 66.9 18 58 18 45.9 18 30.4 31.8 17.5 50 17.5z';
/** 말을 감싸 안는 호 — 오른쪽이 열린 둥근 획. */
const ARC = 'M61 35.6c-12.4-4.1-24 2.7-24 11.9 0 9.1 11.6 16 24 11.9';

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

  // 단색 자리에서는 말풍선을 선으로 그립니다 — 안쪽 호와 겹치지 않게.
  const inner = mono
    ? `<path d="${BUBBLE}" fill="none" stroke="currentColor" stroke-width="7.4" stroke-linejoin="round"/>
       <path d="${ARC}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>
       <circle cx="49.5" cy="47.6" r="5.3" fill="currentColor"/>`
    : `<path d="${BUBBLE}" fill="${BRAND_COLORS.ivory}"/>
       <path d="${ARC}" fill="none" stroke="${BRAND_COLORS.forest}" stroke-width="6.2" stroke-linecap="round"/>
       <circle cx="49.5" cy="47.6" r="5.3" fill="${BRAND_COLORS.forest}"/>`;

  const tileSVG = tile && !mono
    ? `<defs>
        <linearGradient id="${id}" x1="12" y1="4" x2="88" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${BRAND_COLORS.forestLight}"/>
          <stop offset="0.55" stop-color="${BRAND_COLORS.forest}"/>
          <stop offset="1" stop-color="${BRAND_COLORS.forestDeep}"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="${radius}" fill="url(#${id})"/>
      <rect x="0.6" y="0.6" width="98.8" height="98.8" rx="${radius - 0.6}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1.2"/>`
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
