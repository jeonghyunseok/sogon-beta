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
    desc: { ko: '차콜 브라운 털 · 분홍 코 · 동글 안경', en: 'Charcoal fur · pink nose · round glasses' },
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
      <path d="M23 47c-7 1-12 5-15 10 5 2 11 1 15-3z" fill="${c.dark}"/>
      <path d="M24 50c-5 1-9 4-11 7.5" stroke="${c.light}" stroke-width="1.2" stroke-linecap="round" opacity="0.4" fill="none"/>
      <ellipse cx="36" cy="44" rx="20" ry="17.5" fill="url(#sg-${c.id}-body)"/>
      <circle cx="36" cy="28" r="14.6" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="36" cy="48" rx="12.5" ry="11.5" fill="url(#sg-${c.id}-cream)"/>
      <path class="sogon-wing wing-l" d="M20 35.5c-4.6 2-7 7-6.3 12.3 2.7 3.2 8 2.4 10.5-.7 2.4-3 1.7-8.4-4.2-11.6z" fill="${c.dark}" opacity="0.94"/>
      <path class="sogon-wing wing-r" d="M52 35.5c4.6 2 7 7 6.3 12.3-2.7 3.2-8 2.4-10.5-.7-2.4-3-1.7-8.4 4.2-11.6z" fill="${c.dark}" opacity="0.94"/>
      <path d="M20 41c2 3.4 4.3 5.6 7.2 6.8M52 41c-2 3.4-4.3 5.6-7.2 6.8" stroke="${c.light}" stroke-width="1.1" stroke-linecap="round" opacity="0.45" fill="none"/>
      <path d="M33 59.5v4.2M33 63.7l-2.2 1.8M33 63.7l2.2 1.8M39.5 59.5v4.2M39.5 63.7l-2.2 1.8M39.5 63.7l2.2 1.8" stroke="${c.accentDark}" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M48.5 28.4 57.8 31.8 48.5 35.2z" fill="url(#sg-${c.id}-beak)"/>
      <path d="M48.5 31.9 55 32l-6.5 3.2z" fill="${c.accentDark}" opacity="0.6"/>
      <ellipse cx="25" cy="33.5" rx="2.7" ry="1.9" fill="#FF9AA2" opacity="0.5"/>
      <ellipse cx="47" cy="33.5" rx="2.7" ry="1.9" fill="#FF9AA2" opacity="0.5"/>
      <circle class="sogon-eye" cx="30.5" cy="27.5" r="2.9" fill="${c.ink}"/>
      <circle class="sogon-eye" cx="41" cy="27.5" r="2.9" fill="${c.ink}"/>
      <circle cx="29.5" cy="26.3" r="1.05" fill="#fff"/>
      <circle cx="40" cy="26.3" r="1.05" fill="#fff"/>
      <path d="M33 14.8c-.7-1.8.2-3.2 1.6-4M38.5 14.4c1-1.5 2.3-2.1 3.5-1.9" stroke="${c.dark}" stroke-width="1.4" stroke-linecap="round" opacity="0.55" fill="none"/>
      <ellipse cx="27.5" cy="20.5" rx="6.5" ry="3.8" fill="url(#sg-${c.id}-gloss)"/>
      <ellipse cx="36" cy="60" rx="12" ry="2" fill="#FFFFFF" opacity="0.28"/>
    </g>`;
}

/* ── 두더지 ─────────────────────────────────────────────── */

function mole(c) {
  return `${shadow()}
    <g class="sogon-body">
      <circle cx="17.5" cy="31" r="5.2" fill="url(#sg-${c.id}-body)"/>
      <circle cx="54.5" cy="31" r="5.2" fill="url(#sg-${c.id}-body)"/>
      <circle cx="17.5" cy="31" r="2.6" fill="${c.creamDark}" opacity="0.55"/>
      <circle cx="54.5" cy="31" r="2.6" fill="${c.creamDark}" opacity="0.55"/>
      <ellipse cx="36" cy="43" rx="23" ry="19" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="36" cy="48" rx="13.5" ry="10.5" fill="url(#sg-${c.id}-cream)"/>
      <ellipse cx="26" cy="59" rx="6.2" ry="4" fill="${c.cream}" opacity="0.92"/>
      <ellipse cx="46" cy="59" rx="6.2" ry="4" fill="${c.cream}" opacity="0.92"/>
      <path d="M22.5 59.5 21 62M26 60l-1 2.6M46 60l1 2.6M49.5 59.5 51 62" stroke="${c.dark}" stroke-width="1" stroke-linecap="round" opacity="0.55"/>
      <circle cx="36" cy="41" r="3.7" fill="${c.accent}"/>
      <circle cx="35" cy="40" r="1.1" fill="#fff" opacity="0.7"/>
      <circle cx="28" cy="35.5" r="6.2" fill="none" stroke="${c.cream}" stroke-width="1.7" opacity="0.95"/>
      <circle cx="44" cy="35.5" r="6.2" fill="none" stroke="${c.cream}" stroke-width="1.7" opacity="0.95"/>
      <path d="M34.2 35.5h3.6" stroke="${c.cream}" stroke-width="1.5"/>
      <circle class="sogon-eye eye-l" cx="28" cy="35.5" r="2" fill="${c.ink}"/>
      <circle class="sogon-eye eye-r" cx="44" cy="35.5" r="2" fill="${c.ink}"/>
      <circle cx="27.3" cy="34.8" r="0.7" fill="#fff"/>
      <circle cx="43.3" cy="34.8" r="0.7" fill="#fff"/>
      <path d="M32.5 48c2 1.6 5 1.6 7 0" stroke="${c.dark}" stroke-width="1.4" stroke-linecap="round" fill="none" opacity="0.7"/>
      <path d="M22 25c2-2 4-3 6-3M50 25c-2-2-4-3-6-3" stroke="${c.light}" stroke-width="1.2" stroke-linecap="round" opacity="0.45" fill="none"/>
      <ellipse cx="27" cy="24" rx="8" ry="4" fill="url(#sg-${c.id}-gloss)" opacity="0.75"/>
    </g>`;
}

/* ── 티라노 ─────────────────────────────────────────────── */

function trex(c) {
  return `${shadow()}
    <g class="sogon-body">
      <path class="sogon-tail" d="M25 46c-8 0-14 3-19 8 4 4 10 5 15 2 4-2.5 5-6.5 4-10z" fill="url(#sg-${c.id}-body)"/>
      <path d="M9 52c3-.5 6 0 8 1.5" stroke="${c.dark}" stroke-width="1.3" stroke-linecap="round" opacity="0.45" fill="none"/>
      <path d="M41 51c4 0 6 3 6 7l3.5 4.5h-8c-3 0-5-2-5-5z" fill="${c.dark}"/>
      <ellipse cx="36" cy="43" rx="17" ry="14.5" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="37" cy="47.5" rx="10.5" ry="9" fill="url(#sg-${c.id}-cream)"/>
      <path d="M29 51c4 0 6 3 6 6l3.2 4.5h-7.6c-3 0-5-2-5-5z" fill="${c.base}"/>
      <path d="M30.5 62.5h6M42.5 62.5h5.5" stroke="${c.ink}" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/>
      <path d="M23 28c-.8-4 1-7 4.5-7.5-.8 3 .2 5.6 2.5 7.5zM30.5 24.5c0-4 2.4-6.6 6-6.4-1.6 2.7-1 5.4 1 7.4zM39 23.5c.6-3.6 3-5.6 6.2-5-1.6 2.3-1.4 4.8.2 6.6z" fill="${c.creamDark}" opacity="0.95"/>
      <path d="M26 42c-3.2 0-5.5 2-6.6 5.2 2.4 1.2 4.8.3 6-2.1z" fill="${c.base}"/>
      <path d="M43.5 43c3.2 0 5.5 2 6.6 5.2-2.4 1.2-4.8.3-6-2.1z" fill="${c.base}"/>
      <path d="M24.5 45.5 22 48M49 46.5 51 49" stroke="${c.ink}" stroke-width="1.2" stroke-linecap="round" opacity="0.4"/>
      <circle cx="49" cy="28.5" r="12" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="57" cy="33.5" rx="8.6" ry="6.2" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="57.5" cy="35.8" rx="6" ry="3.4" fill="${c.cream}" opacity="0.95"/>
      <path d="M52 34.2c2.2 2.4 6.5 2.3 9.2-.2" stroke="${c.ink}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.7"/>
      <path d="M58 35.2 59.6 38l1.2-1.7z" fill="#FFFFFF"/>
      <circle cx="61.5" cy="30.2" r="1" fill="${c.ink}" opacity="0.55"/>
      <path d="M43.5 21.8c2-1.5 5-1.7 7.2-.4" stroke="${c.ink}" stroke-width="1.7" stroke-linecap="round" opacity="0.5" fill="none"/>
      <circle class="sogon-eye" cx="51.5" cy="26" r="3.4" fill="#FFFFFF"/>
      <circle cx="52.3" cy="26.3" r="1.9" fill="${c.ink}"/>
      <circle cx="51.6" cy="25.5" r="0.65" fill="#fff"/>
      <ellipse cx="54" cy="37.8" rx="2.6" ry="1.7" fill="#FF9AA2" opacity="0.45"/>
      <ellipse cx="30" cy="26" rx="8" ry="4.4" fill="url(#sg-${c.id}-gloss)"/>
      <ellipse cx="36" cy="59" rx="11" ry="2" fill="#FFFFFF" opacity="0.25"/>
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

/** 상단 24px 브랜드 마크 — 앱 아이콘과 같은 스퀴클(작은 자리에서도 선명) */
export function sogonMark(size = 22) {
  return `<span class="sogon sogon-mark" style="--sogon-size:${size}px" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" focusable="false">
      <defs>
        <linearGradient id="sg-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#132A6B"/>
          <stop offset="0.6" stop-color="#1E4FB8"/>
          <stop offset="1" stop-color="#3182F6"/>
        </linearGradient>
      </defs>
      <rect width="24" height="24" rx="7" fill="url(#sg-mark-bg)"/>
      <rect x="0.7" y="0.7" width="22.6" height="22.6" rx="6.4" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="0.7"/>
      <circle cx="10.6" cy="11.2" r="5.4" fill="#F8E9CE"/>
      <path d="M15.2 9.4 20.2 11.2 15.2 13z" fill="#FFB43A"/>
      <circle cx="9" cy="10.2" r="1.05" fill="#1B2433"/>
      <circle cx="12.8" cy="10" r="1.05" fill="#1B2433"/>
      <circle cx="8.7" cy="9.85" r="0.34" fill="#fff"/>
      <circle cx="12.5" cy="9.65" r="0.34" fill="#fff"/>
      <path d="M9.7 14.2c0.9 0.7 2.3 0.7 3.2 0" stroke="#B9784A" stroke-width="0.7" stroke-linecap="round"/>
      <ellipse cx="7.8" cy="12.4" rx="1" ry="0.7" fill="#FF9AA2" opacity="0.5"/>
      <ellipse cx="13.8" cy="12.3" rx="1" ry="0.7" fill="#FF9AA2" opacity="0.5"/>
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
