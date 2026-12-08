/**
 * 소곤(Sogon) 심볼 — 눈 두 개를 가진, 통통한 말풍선
 * ------------------------------------------------------------------
 * v0.9.9 — v0.9.8의 "말풍선 + 점눈" 방향은 그대로 두고, 훨씬 더 귀엽게
 * 다듬었습니다.
 *   · 통통한 말풍선 — 위아래로 살짝 눌린 원(쿠션감)과 아래로 흐르는
 *     부드러운 꼬리 하나. 상담에서 오가는 말, 그리고 그 말을 남기는 기록
 *   · 동그란 눈 두 개 — 살짝 아래에, 적당히 벌려서. 아기 얼굴처럼 읽힙니다
 *   · 눈 속 작은 하이라이트 — 512px 아이콘에서 눈이 젖은 듯 반짝입니다
 *   · 은은한 홍조 두 점과 작은 미소 — 아주 옅어서 작은 크기에서는 사라지고,
 *     큰 아이콘에서만 표정으로 남습니다
 * 징그러운 구멍·동심원·호는 쓰지 않습니다. 눈은 채운 점 두 개뿐입니다.
 * 24px에서도 두 점이 또렷하고, 512px에서도 곡선이 정교합니다.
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

/** 말풍선 실루엣 — 100 그리드. 둥근 몸통 + 아래로 흐르는 꼬리 하나. */
const BUBBLE =
  'M50 13C67.1 13 81 26.9 81 44C81 57 72.9 68.7 60.6 73.1C58 77.8 53.2 82 47.8 83.9C45.2 84.8 42.9 84.2 43.2 81.9C42.6 78.5 41 75.6 39.4 73.1C27.2 68.6 19 57 19 44C19 26.9 32.9 13 50 13Z';

/**
 * 눈 — 100 그리드 기준. 몸통 중심(50, 44)보다 살짝 아래에 나란히.
 * 동그랗고 적당히 벌려서 작은 크기에서도 두 점으로 또렷합니다.
 * (icon.svg·앱 아이콘·로고 시트의 scripts/app-icons.py 와 같은 좌표여야 합니다.)
 */
export const EYES = { cx: [43, 57], cy: 46.9, r: 6.1 };

/** 눈 속 하이라이트 — 큰 아이콘에서만 보이는 작은 흰 점(왼쪽 위). */
const GLINT = { dx: -1.83, dy: -2.2, r: 1.7 };

/** 홍조 — 아주 옅은 두 점. 작은 크기에서는 자연히 사라집니다. */
const BLUSH = { cx: [34.6, 65.4], cy: 55.3, rx: 3.7, ry: 2, opacity: 0.13 };

/** 미소 — 작은 입꼬리 하나(두 개의 둥근 곡선). */
const SMILE = 'M45.4 56.6c1.47 2.76 3.13 2.76 4.6 0c1.47 2.76 3.13 2.76 4.6 0';

/** 채운 원 하나를 path 로 (circle 요소는 쓰지 않습니다 — 구멍처럼 보임). */
const dot = (cx, cy, r, fill, extra = '') =>
  `<path ${extra}d="M${(cx - r).toFixed(2)} ${(cy - r).toFixed(2)}a${r} ${r} 0 1 0 ${(r * 2).toFixed(2)} 0a${r} ${r} 0 1 0 ${(-r * 2).toFixed(2)} 0z" fill="${fill}"/>`;

/** 타원 하나를 path 로. */
const oval = (cx, cy, rx, ry, fill, extra = '') =>
  `<path ${extra}d="M${(cx - rx).toFixed(2)} ${(cy - ry).toFixed(2)}a${rx} ${ry} 0 1 0 ${(rx * 2).toFixed(2)} 0a${rx} ${ry} 0 1 0 ${(-rx * 2).toFixed(2)} 0z" fill="${fill}"/>`;

/**
 * 얼굴 — 눈 두 개(+하이라이트), 홍조, 미소.
 * @param {boolean} mono 한 색으로 그릴 때는 하이라이트를 빼고 currentColor 를 씁니다.
 */
function faceSVG(mono) {
  const ink = mono ? 'currentColor' : BRAND_COLORS.indigo;
  const eyes = EYES.cx
    .map(
      (cx, i) =>
        dot(cx, EYES.cy, EYES.r, ink, `data-eye="${i}" `) +
        (mono ? '' : dot(cx + GLINT.dx, EYES.cy + GLINT.dy, GLINT.r, BRAND_COLORS.white))
    )
    .join('');
  const blush = BLUSH.cx
    .map((cx) => oval(cx, BLUSH.cy, BLUSH.rx, BLUSH.ry, ink, `opacity="${BLUSH.opacity}" `))
    .join('');
  const smile = `<path d="${SMILE}" fill="none" stroke="${ink}" stroke-width="2.3" stroke-linecap="round"/>`;
  return eyes + blush + smile;
}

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
    ? `<path d="${BUBBLE}" fill="none" stroke="currentColor" stroke-width="7" stroke-linejoin="round"/>${faceSVG(true)}`
    : `<path d="${BUBBLE}" fill="${BRAND_COLORS.white}"/>${faceSVG(false)}`;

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
