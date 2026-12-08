/**
 * 소곤(Sogon) 심볼 — 눈 두 개를 가진 말풍선
 * ------------------------------------------------------------------
 * v0.9.8에서 실루엣 안에 점눈 두 개를 넣었습니다. 상담에서 오가는 말과
 * 그 말을 남기는 기록이, 이제 사람을 닮은 얼굴 하나로 읽힙니다.
 *   · 부드러운 말풍선 — 상담에서 오가는 말, 그리고 그 말을 남기는 기록
 *   · 아래로 흐르는 꼬리 — 목소리가 가라앉듯 부드럽게 빠집니다
 *   · 눈 두 개 — 흰 말풍선 안의 세로 타원. 24px에서도 점으로 남습니다
 * 징그러운 구멍·동심원·호는 쓰지 않습니다. 눈은 채운 점 두 개뿐입니다.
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

/** 말풍선 실루엣 — 100 그리드. 꼬리는 오른쪽 아래로 부드럽게. */
const BUBBLE =
  'M50 17c18.8 0 33 13.6 33 30.8 0 10.5-5.4 19.6-14.2 25-1.1 6.2.5 11.6 4.9 16.2-7.4-.3-13.3-2.6-17.6-6.9-1.9.3-3.9.4-6.1.4-18.8 0-33-13.6-33-30.8S31.2 17 50 17z';

/**
 * 눈 — 100 그리드 기준. 말풍선 중심(50, 47.8)보다 살짝 위에 나란히.
 * 세로 타원이라 작은 크기에서도 점으로 뭉개지지 않고 둥글게 남습니다.
 * (icon.svg·앱 아이콘·로고 시트의 scripts/app-icons.py 와 같은 좌표여야 합니다.)
 */
export const EYES = { cx: [44.25, 55.75], cy: 47, rx: 5.6, ry: 6.6 };

/** 눈 두 개 — 채운 타원 두 개를 각각의 path 로. circle 요소는 쓰지 않습니다(구멍처럼 보임). */
const eyesPath = (fill) =>
  EYES.cx
    .map(
      (cx, i) =>
        `<path data-eye="${i}" d="M${cx - EYES.rx} ${EYES.cy}a${EYES.rx} ${EYES.ry} 0 1 0 ${EYES.rx * 2} 0a${EYES.rx} ${EYES.ry} 0 1 0 ${-EYES.rx * 2} 0z" fill="${fill}"/>`
    )
    .join('');

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 글리프만 그립니다(밝은 배경·단색 자리).
 *   mono=true 이면 한 색(잉크)으로 그립니다 — 말풍선은 테두리, 눈은 채움.
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 27 } = opt;
  const id = `sg${++seq}`;

  const inner = mono
    ? `<path d="${BUBBLE}" fill="none" stroke="currentColor" stroke-width="7.2" stroke-linejoin="round"/>${eyesPath('currentColor')}`
    : `<path d="${BUBBLE}" fill="${BRAND_COLORS.white}"/>${eyesPath(BRAND_COLORS.indigo)}`;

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

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false" data-eyes="${EYES.cx.length}">
    ${tileSVG}${inner}
  </svg>`;
}

/** 파비콘용 — 타일 없이 글리프만, 현재 색을 따릅니다. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
