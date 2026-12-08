/**
 * 소곤(Sogon) 심볼 — 웃는 말풍선 한 개와 작은 말풍선 하나
 * ------------------------------------------------------------------
 * v0.9.10 — v0.9.9 의 "얼굴 달린 말풍선"이 징그럽게 보인다는 지적을 받고
 * 처음부터 다시 그렸습니다. 달라진 점:
 *   · 유령처럼 보이던 두 눈 + 눈 속 하이라이트 + 홍조 + 물결 입을 전부 뺐습니다.
 *     이제 얼굴은 아주 작은 점 두 개와 짧은 미소 하나뿐입니다.
 *   · 말풍선은 위아래로 통통하고 꼬리는 왼쪽 아래로 짧게 — '대화'로 읽힙니다.
 *   · 오른쪽 위에 작은 살구색 말풍선 하나. 상담에서 오가는 두 사람의 말,
 *     그리고 그 말을 조용히 남기는 기록을 뜻합니다.
 *   · 바탕은 깊은 인디고 그라데이션, 얼굴은 크림색. 흰색·검은색 얼굴을 쓰지 않아
 *     '유령' 느낌이 사라지고 따뜻해졌습니다.
 * 24px 에서도 점 두 개와 미소가 남고, 512px 에서도 곡선이 정교합니다.
 * 이 파일 하나가 헤더·푸터·아이콘·OG 카드의 원본입니다.
 * (icon.svg·앱 아이콘을 만드는 scripts/app-icons.py 와 같은 좌표여야 합니다.)
 */

export const BRAND_COLORS = {
  indigo: '#5B4BFF',
  indigoDeep: '#3B2DC4',
  indigoLight: '#7B68FF',
  cream: '#FFF7EC',
  peach: '#FFD2BC',
  white: '#FFFFFF',
};

let seq = 0;

/** 말풍선 실루엣 — 100 그리드. 통통한 몸통 + 왼쪽 아래 짧은 꼬리. */
const BUBBLE =
  'M34 26H60A23 23 0 0 1 83 49V51A23 23 0 0 1 60 74H45L36.5 83.2C34.6 85.2 31.6 84.2 31.9 81.6L33 74H34A23 23 0 0 1 11 51V49A23 23 0 0 1 34 26Z';

/** 작은 말풍선 — 오른쪽 위. 같은 대화의 두 번째 목소리. */
const SMALL = { cx: 78, cy: 22, r: 9.6 };

/** 눈 — 작은 점 두 개. 하이라이트 없음(징그러움의 원인이었습니다). */
export const EYES = { cx: [39, 55], cy: 46, r: 3.7 };

/** 미소 — 짧고 얕은 입꼬리 하나. */
const SMILE = 'M42.9 56.6c1.5 3.3 6.7 3.3 8.2 0';

/** 채운 원 하나를 path 로 (circle 요소는 쓰지 않습니다 — 구멍처럼 보임). */
const dot = (cx, cy, r, fill, extra = '') =>
  `<path ${extra}d="M${(cx - r).toFixed(2)} ${(cy - r).toFixed(2)}a${r} ${r} 0 1 0 ${(r * 2).toFixed(2)} 0a${r} ${r} 0 1 0 ${(-r * 2).toFixed(2)} 0z" fill="${fill}"/>`;

/**
 * 얼굴 — 점 두 개 + 미소.
 * @param {boolean} mono 한 색으로 그릴 때는 테두리 없이 currentColor.
 */
function faceSVG(mono) {
  const ink = mono ? 'currentColor' : BRAND_COLORS.indigoDeep;
  const eyes = EYES.cx.map((cx, i) => dot(cx, EYES.cy, EYES.r, ink, `data-eye="${i}" `)).join('');
  const smile = `<path d="${SMILE}" fill="none" stroke="${ink}" stroke-width="3.1" stroke-linecap="round"/>`;
  return eyes + smile;
}

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 글리프만 그립니다(밝은 배경·단색 자리).
 *   mono=true 이면 한 색(잉크)으로 그립니다 — 말풍선은 테두리, 점은 채움.
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 26 } = opt;
  const id = `sg${++seq}`;

  const inner = mono
    ? `<path d="${BUBBLE}" fill="none" stroke="currentColor" stroke-width="6.6" stroke-linejoin="round"/>` +
      dot(SMALL.cx, SMALL.cy, SMALL.r, 'none', 'stroke="currentColor" stroke-width="4" ') +
      faceSVG(true)
    : `<path d="M${SMALL.cx} ${SMALL.cy - SMALL.r}A${SMALL.r} ${SMALL.r} 0 1 1 ${SMALL.cx} ${SMALL.cy + SMALL.r}A${SMALL.r} ${SMALL.r} 0 1 1 ${SMALL.cx} ${SMALL.cy - SMALL.r}Z" fill="${BRAND_COLORS.peach}"/>` +
      `<path d="${BUBBLE}" fill="${BRAND_COLORS.cream}"/>${faceSVG(false)}`;

  const tileSVG =
    tile && !mono
      ? `<defs>
        <linearGradient id="${id}" x1="12" y1="4" x2="86" y2="98" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="${BRAND_COLORS.indigoLight}"/>
          <stop offset="0.55" stop-color="${BRAND_COLORS.indigo}"/>
          <stop offset="1" stop-color="${BRAND_COLORS.indigoDeep}"/>
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="${radius}" fill="url(#${id})"/>`
      : tile && mono
        ? `<rect width="100" height="100" rx="${radius}" fill="currentColor" opacity="0.08"/>`
        : '';

  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" aria-hidden="true" focusable="false" data-eyes="${EYES.cx.length}">
    ${tileSVG}<g transform="translate(3 3) scale(0.94)">${inner}</g>
  </svg>`;
}

/** 파비콘용 — 타일 없이 글리프만, 현재 색을 따릅니다. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
