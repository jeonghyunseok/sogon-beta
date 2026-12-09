/**
 * 소곤(Sogon) 심볼 — '말풍선 인형' 캐릭터 · v0.9.13
 * ------------------------------------------------------------------
 * v0.9.11 의 하프톤 말풍선을 버리고, 앱 아이콘(3D 클레이 일러스트)과
 * 같은 캐릭터를 벡터로 옮겼습니다. 어두운 바탕에 흰 얼굴을 띄우던
 * '가면처럼 보이던' 인상과 웃는 입을 없앴습니다.
 *
 *   · 밝은 크림 타일 위, 따뜻한 살구색 말풍선 인형
 *   · 크림색 얼굴 + 큰 순한 눈 두 개 + 볼터치 — **입은 그리지 않습니다**
 *   · 왼쪽 아래 짧은 꼬리 하나로 '소곤소곤' 말풍선임을 남깁니다
 *   · 1000 그리드 좌표는 scripts/mark-vector-v0912.py · icon.svg 와 같습니다
 *     (아이콘 PNG 는 같은 캐릭터의 3D 일러스트를 그대로 씁니다)
 */

export const BRAND_COLORS = {
  creamTop: '#FFF8EE',
  creamBot: '#FFE8CB',
  peachLight: '#FFC58E',
  peach: '#FFAE73',
  peachDeep: '#F79457',
  faceLight: '#FFFDF6',
  faceDark: '#FFEFD9',
  ink: '#4A3020',
  inkDeep: '#39241A',
  blush: '#FFA98F',
  white: '#FFFFFF',
};

/** 몸통 — 둥근 사각 말풍선 (x0, y0, x1, y1, r) */
const BODY = { x: 156, y: 136, w: 688, h: 648, r: 306 };
/** 꼬리 — 둥근 캡슐을 몸통과 같은 그라디언트로 겹칩니다 */
const TAIL = { x1: 356, y1: 636, x2: 248, y2: 744, w: 96 };
/** 얼굴 */
const FACE = { cx: 522, cy: 448, rx: 188, ry: 162 };
const EYES = [432, 618];
const EYE_Y = 468;
const EYE_RX = 46;
const EYE_RY = 61;
const SCALE = 0.92;
/** 캐릭터가 타일 아래쪽에 붙어 보이지 않게 광학 중심을 살짝 내립니다 */
const OFFSET_Y = 22;

let seq = 0;

function defs(id) {
  return '<defs>'
    + '<linearGradient id="t' + id + '" x1="0" y1="0" x2="0" y2="1000" gradientUnits="userSpaceOnUse">'
    + '<stop offset="0" stop-color="' + BRAND_COLORS.creamTop + '"/>'
    + '<stop offset="1" stop-color="' + BRAND_COLORS.creamBot + '"/></linearGradient>'
    + '<linearGradient id="b' + id + '" x1="300" y1="180" x2="760" y2="800" gradientUnits="userSpaceOnUse">'
    + '<stop offset="0" stop-color="' + BRAND_COLORS.peachLight + '"/>'
    + '<stop offset="0.55" stop-color="' + BRAND_COLORS.peach + '"/>'
    + '<stop offset="1" stop-color="' + BRAND_COLORS.peachDeep + '"/></linearGradient>'
    + '<linearGradient id="f' + id + '" x1="520" y1="286" x2="520" y2="610" gradientUnits="userSpaceOnUse">'
    + '<stop offset="0" stop-color="' + BRAND_COLORS.faceLight + '"/>'
    + '<stop offset="1" stop-color="' + BRAND_COLORS.faceDark + '"/></linearGradient>'
    + '<radialGradient id="g' + id + '" cx="0.5" cy="0.42" r="0.5">'
    + '<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.7"/>'
    + '<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
    + '</defs>';
}

function bodySVG(id) {
  return '<path d="M' + TAIL.x1 + ' ' + TAIL.y1 + 'L' + TAIL.x2 + ' ' + TAIL.y2 + '" '
    + 'stroke="url(#b' + id + ')" stroke-width="' + TAIL.w + '" stroke-linecap="round" fill="none"/>'
    + '<rect x="' + BODY.x + '" y="' + BODY.y + '" width="' + BODY.w + '" height="' + BODY.h
    + '" rx="' + BODY.r + '" fill="url(#b' + id + ')"/>'
    + '<ellipse cx="420" cy="262" rx="230" ry="132" fill="#FFFFFF" opacity="0.10" transform="rotate(-18 420 262)"/>'
    + '<ellipse cx="' + FACE.cx + '" cy="' + FACE.cy + '" rx="' + FACE.rx + '" ry="' + FACE.ry
    + '" fill="url(#f' + id + ')"/>'
    + '<ellipse cx="372" cy="550" rx="52" ry="32" fill="' + BRAND_COLORS.blush + '" opacity="0.5"/>'
    + '<ellipse cx="676" cy="546" rx="52" ry="32" fill="' + BRAND_COLORS.blush + '" opacity="0.5"/>';
}

function eyesSVG(ink) {
  let out = '';
  for (const cx of EYES) {
    out += '<ellipse cx="' + cx + '" cy="' + EYE_Y + '" rx="' + EYE_RX + '" ry="' + EYE_RY + '" fill="' + ink + '"/>';
  }
  return out;
}

function sparkleEyesSVG() {
  let out = '';
  for (const cx of EYES) {
    out += '<ellipse cx="' + (cx - 14) + '" cy="' + (EYE_Y - 21) + '" rx="15" ry="18" fill="#FFFFFF" opacity="0.95"/>';
    out += '<ellipse cx="' + (cx + 10) + '" cy="' + (EYE_Y + 22) + '" rx="20" ry="22" fill="' + BRAND_COLORS.inkDeep + '" opacity="0.4"/>';
  }
  return out;
}

/**
 * 심볼 SVG.
 * @param {number} size px
 * @param {object} opt
 *   tile=false 이면 타일 없이 캐릭터만(밝은 배경 자리)
 *   mono=true 이면 한 색 윤곽선(아이콘 자리에서 글자색을 따름)
 */
export function markSVG(size = 24, opt = {}) {
  const { tile = true, mono = false, radius = 0.23 } = opt;
  const id = 'sg' + (++seq);
  const vb = 'viewBox="0 0 1000 1000" width="' + size + '" height="' + size + '"';

  if (mono) {
    const inner = '<g transform="translate(500 500) scale(' + SCALE + ') translate(-500 -500)">'
      + '<path d="M' + TAIL.x1 + ' ' + TAIL.y1 + 'L' + TAIL.x2 + ' ' + TAIL.y2 + '" stroke="currentColor" '
      + 'stroke-width="' + TAIL.w + '" stroke-linecap="round" fill="none"/>'
      + '<rect x="' + BODY.x + '" y="' + BODY.y + '" width="' + BODY.w + '" height="' + BODY.h + '" rx="' + BODY.r
      + '" fill="none" stroke="currentColor" stroke-width="46"/>'
      + eyesSVG('currentColor')
      + '</g>';
    return '<svg ' + vb + ' fill="none" aria-hidden="true" focusable="false">' + inner + '</svg>';
  }

  const tileSVG = tile
    ? defs(id)
      + '<rect width="1000" height="1000" rx="' + Math.round(radius * 1000) + '" fill="url(#t' + id + ')"/>'
      + '<ellipse cx="500" cy="430" rx="470" ry="380" fill="url(#g' + id + ')"/>'
      + '<ellipse cx="524" cy="806" rx="238" ry="30" fill="#E8A467" opacity="0.2"/>'
    : defs(id);

  return '<svg ' + vb + ' fill="none" aria-hidden="true" focusable="false">'
    + tileSVG
    + '<g transform="translate(0 ' + OFFSET_Y + ')">'
    + '<g transform="translate(500 500) scale(' + SCALE + ') translate(-500 -500)">'
    + bodySVG(id)
    + eyesSVG(BRAND_COLORS.ink)
    + sparkleEyesSVG()
    + '</g></g></svg>';
}

/** 파비콘·단색 자리용 — 타일 없이 윤곽선, 현재 색. */
export function markGlyph(size = 24) {
  return markSVG(size, { tile: false, mono: true });
}
