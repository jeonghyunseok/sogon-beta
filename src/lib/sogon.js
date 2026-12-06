/**
 * 참새 · 두더지 · 티라노 — 브랜드 캐릭터 3종
 * ------------------------------------------------------------------
 * 매트 클레이 질감의 인라인 SVG입니다. 광원은 왼쪽 위, 아래에는 부드러운
 * 그림자와 림라이트를 둡니다. CSS로 호흡·깜빡임·꼬리/날개 움직임·클릭
 * 스쿼시가 움직입니다. 이모지·비트맵 없이 미니앱·오프라인에서도 그려집니다.
 *
 * setCharacter('sparrow' | 'mole' | 'trex') 로 앱 전체의 캐릭터를 바꿉니다.
 * 예전 저장값(sogon/daon/mono)은 새 캐릭터로 자동 대응합니다.
 */

let CURRENT = 'sparrow';

const LEGACY = { sogon: 'sparrow', daon: 'mole', mono: 'trex' };

export const CHARACTERS = {
  sparrow: {
    id: 'sparrow',
    name: { ko: '참새', en: 'Sparrow' },
    role: { ko: '다정한 기본 파트너', en: 'The warm default partner' },
    desc: { ko: '갈색·크림 깃털 · 노란 부리', en: 'Brown and cream feathers · yellow beak' },
    light: '#E7B98C',
    base: '#B9784A',
    dark: '#7C4A2A',
    cream: '#F8E9CE',
    creamDark: '#E8CDA6',
    accent: '#FFB43A',
    accentDark: '#E07A1B',
    ink: '#2A1A12',
    lines: {
      ko: ['한 줄씩 같이 정리해요.', '오늘도 수고했어요.', '가릴 건 먼저 가릴게요.'],
      en: ['Let’s take it line by line.', 'You did well today.', 'I’ll redact first.'],
    },
  },
  mole: {
    id: 'mole',
    name: { ko: '두더지', en: 'Mole' },
    role: { ko: '꼼꼼한 탐색 파트너', en: 'The careful digger' },
    desc: { ko: '차콜 브라운 털 · 분홍 코 · 동근 앞발', en: 'Charcoal fur · pink nose · round paws' },
    light: '#8E7B70',
    base: '#5E4C42',
    dark: '#332823',
    cream: '#E9D7C8',
    creamDark: '#C9A98F',
    accent: '#FF9FB0',
    accentDark: '#D96A82',
    ink: '#1E1714',
    lines: {
      ko: ['조용히 파고들어 볼까요.', '작은 단서부터 찾아볼게요.', '천천히, 깊이 들어가요.'],
      en: ['Let’s dig in quietly.', 'Start with the small clues.', 'Slow and deep.'],
    },
  },
  trex: {
    id: 'trex',
    name: { ko: '티라노', en: 'T-Rex' },
    role: { ko: '당찬 돌파 파트너', en: 'The bold one' },
    desc: { ko: '세이지 그린 · 크림 배 · 둥근 등뼈', en: 'Sage green · cream belly · round spikes' },
    light: '#9CC6A8',
    base: '#5E9A76',
    dark: '#2F6A4E',
    cream: '#F2E9C9',
    creamDark: '#D9CB9C',
    accent: '#FFD166',
    accentDark: '#D99A22',
    ink: '#14261C',
    lines: {
      ko: ['쟁점부터 잡고 가죠.', '한 번에 하나씩!', '근거를 같이 확인해요.'],
      en: ['Let’s grab the issue first.', 'One thing at a time!', 'We’ll check the evidence.'],
    },
  },
};

export function setCharacter(id) {
  const key = LEGACY[id] || id;
  CURRENT = CHARACTERS[key] ? key : 'sparrow';
  return CURRENT;
}

export function currentCharacter() {
  return CHARACTERS[CURRENT] || CHARACTERS.sparrow;
}

function escapeHTML(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ── 그라데이션 ─────────────────────────────────────────── */

function defs(c) {
  return `<defs>
    <radialGradient id="sg-${c.id}-body" gradientUnits="userSpaceOnUse" cx="26" cy="16" r="52">
      <stop offset="0" stop-color="${c.light}"/>
      <stop offset="0.55" stop-color="${c.base}"/>
      <stop offset="1" stop-color="${c.dark}"/>
    </radialGradient>
    <radialGradient id="sg-${c.id}-cream" gradientUnits="userSpaceOnUse" cx="34" cy="34" r="30">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.55" stop-color="${c.cream}"/>
      <stop offset="1" stop-color="${c.creamDark}"/>
    </radialGradient>
    <linearGradient id="sg-${c.id}-beak" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${c.accent}"/>
      <stop offset="1" stop-color="${c.accentDark}"/>
    </linearGradient>
    <linearGradient id="sg-${c.id}-rim" x1="0.15" y1="1" x2="0.85" y2="0">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0.35"/>
    </linearGradient>
    <radialGradient id="sg-${c.id}-gloss" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

const shadow = () => `<ellipse class="sogon-shadow" cx="36" cy="65.5" rx="19" ry="4" fill="#1B1208" opacity="0.20"/>`;

/* ── 참새 ───────────────────────────────────────────────── */

function sparrow(c) {
  return `${shadow()}
    <g class="sogon-body">
      <path d="M22 47c-6 2-9.5 6-10.5 10.5 4.8 1 9-1.2 11.6-4.8z" fill="${c.base}"/>
      <ellipse cx="36" cy="35" rx="20" ry="23" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="36" cy="43" rx="12" ry="11.5" fill="url(#sg-${c.id}-cream)"/>
      <path class="sogon-wing wing-l" d="M19.6 32.8c-2 2.4-1.8 6.6.4 9.4 1.4 1.8 2.8 1 2.8-1.4 0-2.8-.6-5.8-3.2-8z" fill="${c.base}" opacity="0.85"/>
      <path class="sogon-wing wing-r" d="M52.4 32.8c2 2.4 1.8 6.6-.4 9.4-1.4 1.8-2.8 1-2.8-1.4 0-2.8.6-5.8 3.2-8z" fill="${c.base}" opacity="0.85"/>
      <path d="M53.6 23.4c4.6 1 7.4 2.4 7.4 3.6 0 1.3-2.8 2.7-7.4 3.7-1.6-2.4-1.6-5 0-7.3z" fill="url(#sg-${c.id}-beak)"/>
      <circle class="sogon-eye" cx="30.6" cy="27.6" r="2.8" fill="${c.ink}"/>
      <circle class="sogon-eye" cx="41.4" cy="27.6" r="2.8" fill="${c.ink}"/>
      <circle cx="29.7" cy="26.6" r="0.95" fill="#fff"/>
      <circle cx="40.5" cy="26.6" r="0.95" fill="#fff"/>
      <ellipse cx="26.6" cy="33" rx="2.6" ry="1.6" fill="#FF9AA2" opacity="0.4"/>
      <ellipse cx="45.4" cy="33" rx="2.6" ry="1.6" fill="#FF9AA2" opacity="0.4"/>
      <ellipse cx="27.6" cy="18.6" rx="6.4" ry="3.4" fill="url(#sg-${c.id}-gloss)"/>
      <path d="M32.6 57v4.2" stroke="${c.accentDark}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M39.4 57v4.2" stroke="${c.accentDark}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M30.4 61.6h4.4M37.2 61.6h4.4" stroke="${c.accentDark}" stroke-width="2" stroke-linecap="round"/>
    </g>`;
}

/* ── 두더지 ─────────────────────────────────────────────── */

function mole(c) {
  return `${shadow()}
    <g class="sogon-body">
      <circle cx="17" cy="27" r="5.6" fill="url(#sg-${c.id}-body)"/>
      <circle cx="55" cy="27" r="5.6" fill="url(#sg-${c.id}-body)"/>
      <circle cx="17" cy="27" r="2.2" fill="${c.creamDark}" opacity="0.45"/>
      <circle cx="55" cy="27" r="2.2" fill="${c.creamDark}" opacity="0.45"/>
      <ellipse cx="36" cy="39" rx="21.5" ry="20" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="36" cy="43.5" rx="13" ry="10.5" fill="url(#sg-${c.id}-cream)"/>
      <ellipse cx="30.5" cy="57.4" rx="6.6" ry="4" fill="${c.cream}"/>
      <ellipse cx="41.5" cy="57.4" rx="6.6" ry="4" fill="${c.cream}"/>
      <ellipse cx="36" cy="36.5" rx="3.8" ry="2.8" fill="${c.accent}"/>
      <ellipse cx="34.8" cy="35.7" rx="1" ry="0.7" fill="#fff" opacity="0.75"/>
      <circle class="sogon-eye eye-l" cx="28.6" cy="32.4" r="2" fill="${c.ink}"/>
      <circle class="sogon-eye eye-r" cx="43.4" cy="32.4" r="2" fill="${c.ink}"/>
      <circle cx="27.9" cy="31.7" r="0.65" fill="#fff"/>
      <circle cx="42.7" cy="31.7" r="0.65" fill="#fff"/>
      <path d="M33.6 43.4c1.5 1.2 3.3 1.2 4.8 0" stroke="${c.dark}" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.38"/>
      <ellipse cx="27" cy="20" rx="7.2" ry="3.4" fill="url(#sg-${c.id}-gloss)" opacity="0.7"/>
    </g>`;
}

/* ── 티라노 ─────────────────────────────────────────────── */

function trex(c) {
  return `${shadow()}
    <g class="sogon-body">
      <path class="sogon-tail" d="M22 48c-5.5.5-9 4-11 9.5 4.6 1.6 9.4-.6 12.6-4.6z" fill="url(#sg-${c.id}-body)"/>
      <circle cx="27" cy="33" r="3" fill="${c.creamDark}"/>
      <circle cx="33" cy="30" r="3.2" fill="${c.creamDark}"/>
      <circle cx="39" cy="28.4" r="3" fill="${c.creamDark}"/>
      <ellipse cx="30" cy="56" rx="6" ry="4.4" fill="${c.base}"/>
      <ellipse cx="41" cy="56" rx="5.8" ry="4.2" fill="${c.base}"/>
      <ellipse cx="35" cy="41" rx="17" ry="15" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="33" cy="45" rx="9.5" ry="8.5" fill="url(#sg-${c.id}-cream)"/>
      <ellipse cx="48" cy="25" rx="12" ry="10.6" fill="url(#sg-${c.id}-body)"/>
      <path d="M56 21.5c3.4 0 6.2 2.2 6.6 5.6.4 3.4-2 6.4-5.4 6.8l-3.2.4c-2.4-1.4-3.8-3.6-3.8-6.4 0-3.6 2.4-6.4 5.8-6.4z" fill="url(#sg-${c.id}-body)"/>
      <path d="M55.4 31.2c2.2 1.2 4.8.8 6.4-.8" stroke="${c.ink}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.45"/>
      <circle cx="59.6" cy="27.4" r="0.8" fill="${c.ink}" opacity="0.4"/>
      <circle class="sogon-eye" cx="51.6" cy="22.4" r="3.3" fill="#FFFFFF"/>
      <circle cx="52.3" cy="22.7" r="1.75" fill="${c.ink}"/>
      <circle cx="51.6" cy="21.9" r="0.62" fill="#fff"/>
      <path d="M41.6 42.6c2.6.4 4.2 2 4 4-1.5 1.2-3.2.5-4.2-1.5z" fill="${c.base}"/>
      <ellipse cx="27" cy="24" rx="7.4" ry="3.6" fill="url(#sg-${c.id}-gloss)"/>
    </g>`;
}

/**
 * 캐릭터 본체.
 * @param {number} size px
 * @param {string} tone 'blue' | 'ink' (마크용 단색 — 지금은 그라데이션 사용)
 * @param {string} cls 추가 클래스
 * @param {string} idOverride 특정 캐릭터를 강제로 그릴 때
 */
export function sogon(size = 56, tone = 'blue', cls = '', idOverride = '') {
  const c = CHARACTERS[LEGACY[idOverride]] || CHARACTERS[idOverride] || currentCharacter();
  const body = c.id === 'sparrow' ? sparrow(c) : c.id === 'mole' ? mole(c) : trex(c);
  return `<span class="sogon sogon-${c.id} ${cls}" style="--sogon-size:${size}px" aria-hidden="true" data-character="${c.id}">
    <svg viewBox="0 0 72 72" fill="none" focusable="false">
      ${defs(c)}
      ${body}
    </svg>
  </span>`;
}

/** 상단 브랜드 마크 — 앱 아이콘과 같은 사운드 웨이브(작은 자리에서도 선명) */
export function sogonMark(size = 26) {
  return `<span class="sogon sogon-mark" style="--sogon-size:${size}px" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" focusable="false">
      <defs>
        <linearGradient id="sg-mark-bg" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stop-color="#1D4ED8"/>
          <stop offset="0.6" stop-color="#2563EB"/>
          <stop offset="1" stop-color="#60A5FA"/>
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="7" fill="url(#sg-mark-bg)"/>
      <rect x="6.2" y="8.6" width="2.7" height="7.2" rx="1.35" fill="#FFFFFF" opacity="0.85"/>
      <rect x="10.65" y="5.9" width="2.7" height="12.2" rx="1.35" fill="#FFFFFF"/>
      <rect x="15.1" y="7.9" width="2.7" height="8.6" rx="1.35" fill="#FFFFFF" opacity="0.92"/>
    </svg>
  </span>`;
}

/**
 * 캐릭터 + 말풍선 한 줄. 클릭하면 다음 대사로 바뀝니다(앱 이벤트에서 처리).
 */
export function sogonSays({ name, text, size = 60, tone = 'blue' }) {
  const c = currentCharacter();
  return `<div class="says" data-say-lines="${escapeHTML((c.lines.ko || []).join('|'))}" data-say-lines-en="${escapeHTML((c.lines.en || []).join('|'))}">
    ${sogon(size, tone)}
    <div class="says-b">
      <span class="says-name">${escapeHTML(name || c.name.ko)}</span>
      <p>${escapeHTML(text)}</p>
    </div>
  </div>`;
}

/** 작은 대화 아바타 (기법 제안 스레드) */
export function sogonAvatar(size = 30) {
  return `<span class="msg-avatar">${sogonMark(size)}</span>`;
}
