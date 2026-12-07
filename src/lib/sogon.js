/**
 * 참새 · 두더지 · 티라노 — 브랜드 캐릭터 3종
 * ------------------------------------------------------------------
 * 매트 클레이 질감의 인라인 SVG입니다. 광원은 왼쪽 위, 아래에는 부드러운
 * 그림자와 림라이트를 둡니다. CSS로 호흡·깜빡임·꼬리/날개 움직임·클릭
 * 스쿼시가 움직입니다. 이모지·비트맵 없이 미니앱·오프라인에서도 그려집니다.
 *
 * 상태(data-state)
 *   idle    : 기본 (호흡 · 가끔 깜빡임)
 *   listen  : 듣는 중 (눈이 커지고 머리 둘레에 소곤 링)
 *   think   : 정리 중 (눈동자가 위로, 머리 위 점 세 개)
 *   done    : 완료 (눈이 웃음꼴, 반짝임)
 *   wave    : 인사 (날개·꼬리 흔들기)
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
    desc: { ko: '갈색 깃 · 크림 배 · 주황 부리', en: 'Brown feathers · cream belly · orange beak' },
    light: '#E7B98C',
    base: '#B9784A',
    dark: '#7C4A2A',
    cream: '#FBEDD5',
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
    desc: { ko: '차콜 털 · 분홍 코 · 동근 앞발', en: 'Charcoal fur · pink nose · round paws' },
    light: '#9C8578',
    base: '#5E4C42',
    dark: '#332823',
    cream: '#F0DFCE',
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
    light: '#A6CFB1',
    base: '#5E9A76',
    dark: '#2F6A4E',
    cream: '#F4EBCB',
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

/* ── 공통 재료 ─────────────────────────────────────────── */

function defs(c) {
  const p = `sg-${c.id}`;
  return `<defs>
    <radialGradient id="${p}-body" cx="34%" cy="16%" r="86%">
      <stop offset="0" stop-color="${c.light}"/>
      <stop offset="0.52" stop-color="${c.base}"/>
      <stop offset="1" stop-color="${c.dark}"/>
    </radialGradient>
    <radialGradient id="${p}-cream" cx="38%" cy="24%" r="82%">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="0.45" stop-color="${c.cream}"/>
      <stop offset="1" stop-color="${c.creamDark}"/>
    </radialGradient>
    <linearGradient id="${p}-accent" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="${c.accent}"/>
      <stop offset="1" stop-color="${c.accentDark}"/>
    </linearGradient>
    <linearGradient id="${p}-rim" x1="0.5" y1="1" x2="0.5" y2="0.1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.34"/>
      <stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.05"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${p}-gloss" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.62"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${p}-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#140D07" stop-opacity="0.30"/>
      <stop offset="0.55" stop-color="#140D07" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#140D07" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

const ground = (c) => `<ellipse class="sg-ground" cx="60" cy="107" rx="30" ry="6.4" fill="url(#sg-${c.id}-shadow)"/>`;

/** 눈 — 열린 눈 / 웃는 눈 / 듣는 눈을 함께 두고 CSS로 바꿉니다. */
function eyes(c, xs = [50, 70], y = 62, r = 5) {
  const [a, b] = xs;
  const eye = (x) => `<g class="sg-eye-open sogon-eye" fill="${c.ink}">
        <ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.08}"/>
        <circle cx="${x - r * 0.34}" cy="${y - r * 0.4}" r="${r * 0.36}" fill="#fff"/>
        <circle cx="${x + r * 0.3}" cy="${y + r * 0.34}" r="${r * 0.17}" fill="#fff" opacity="0.7"/>
      </g>`;
  return `<g class="sg-eyes">
      ${eye(a)}${eye(b)}
      <g class="sg-eye-happy" fill="none" stroke="${c.ink}" stroke-width="${r * 0.78}" stroke-linecap="round">
        <path d="M${a - r * 0.85} ${y + r * 0.2}q${r * 0.85} ${-r * 1.05} ${r * 1.7} 0"/>
        <path d="M${b - r * 0.85} ${y + r * 0.2}q${r * 0.85} ${-r * 1.05} ${r * 1.7} 0"/>
      </g>
    </g>`;
}

/** 듣는 중 링 · 정리 중 점 — 상태 클래스에서만 보입니다. */
function stateBits(c) {
  return `<g class="sg-rings" fill="none" stroke="${c.accent}" stroke-linecap="round" opacity="0">
      <path d="M96 44c7 8 7 24 0 32" stroke-width="2.6" opacity="0.75"/>
      <path d="M103 37c11 12 11 34 0 46" stroke-width="2.4" opacity="0.42"/>
      <path d="M24 44c-7 8-7 24 0 32" stroke-width="2.6" opacity="0.75"/>
      <path d="M17 37c-11 12-11 34 0 46" stroke-width="2.4" opacity="0.42"/>
    </g>
    <g class="sg-dots" fill="${c.dark}" opacity="0">
      <circle cx="46" cy="16" r="2.6"/>
      <circle cx="60" cy="12" r="2.6" opacity="0.75"/>
      <circle cx="74" cy="16" r="2.6" opacity="0.5"/>
    </g>
    <g class="sg-spark" fill="${c.accent}" opacity="0">
      <path d="M100 26l1.8 4.6 4.6 1.8-4.6 1.8-1.8 4.6-1.8-4.6-4.6-1.8 4.6-1.8z"/>
      <path d="M20 40l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z" opacity="0.75"/>
    </g>`;
}

/* ── 참새 ───────────────────────────────────────────────── */

function sparrow(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <g class="sg-tail" fill="${c.dark}">
        <path d="M36 86c-7 3-12 9-14 16 7 1 13-2 18-7z"/>
        <path d="M40 90c-6 3-10 8-12 13 6 0 11-3 14-7z" opacity="0.9"/>
      </g>
      <ellipse cx="60" cy="64" rx="33" ry="32" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="60" cy="64" rx="33" ry="32" fill="url(#sg-${c.id}-rim)" opacity="0.5"/>
      <ellipse cx="60" cy="61" rx="19.5" ry="17.5" fill="url(#sg-${c.id}-cream)"/>
      <ellipse cx="60" cy="88" rx="15" ry="10.5" fill="url(#sg-${c.id}-cream)"/>
      <path d="M50.5 62.5c-4.4-1-9.4-2.6-13.4-5.2M69.5 62.5c4.4-1 9.4-2.6 13.4-5.2" stroke="${c.base}" stroke-width="3.4" stroke-linecap="round" fill="none" opacity="0.55"/>
      <g class="sg-tuft" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" fill="none">
        <path d="M56 25c-1-4 0-7 1-8.5"/>
        <path d="M60.5 23.5c0-4 1.5-7 3-8"/>
        <path d="M65 25c1-3.5 3-6 4.5-6.5" opacity="0.7"/>
      </g>
      ${eyes(c, [50, 70], 59, 5)}
      <g class="sg-beak">
        <path d="M60 67.4c4.2 0 7.6 2.6 7.6 5.2 0 1.8-1.5 2.9-3.4 2.9h-8.4c-1.9 0-3.4-1.1-3.4-2.9 0-2.6 3.4-5.2 7.6-5.2Z" fill="url(#sg-${c.id}-accent)"/>
        <path d="M60 68.4v7.1" stroke="${c.accentDark}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>
        <path d="M54.6 70.6c1.4 1.5 3.2 2.2 5 2.2" stroke="#fff" stroke-width="1.1" opacity="0.55" fill="none" stroke-linecap="round"/>
      </g>
      <ellipse cx="42" cy="69" rx="4.6" ry="2.8" fill="#FF8E9C" opacity="0.35"/>
      <ellipse cx="78" cy="69" rx="4.6" ry="2.8" fill="#FF8E9C" opacity="0.35"/>
      <ellipse cx="47" cy="37" rx="9" ry="4" fill="url(#sg-${c.id}-gloss)" opacity="0.5"/>
      <g class="sg-wing wing-l">
        <path d="M29 62c-4.4 5-5 15.2-1.6 23.2 1.4 3.4 5.8 3 7-.8 1.6-5.2 1.2-15.6-1.4-21z" fill="${c.base}"/>
        <path d="M31.4 74c-.8 3.6-.4 7.6.6 10.6" stroke="${c.dark}" stroke-width="1.2" opacity="0.35" stroke-linecap="round" fill="none"/>
        <path d="M34.6 78.4c-.6 2.4-.4 5 .4 6.8" stroke="${c.light}" stroke-width="1.1" opacity="0.5" stroke-linecap="round" fill="none"/>
      </g>
      <g class="sg-wing wing-r">
        <path d="M91 62c4.4 5 5 15.2 1.6 23.2-1.4 3.4-5.8 3-7-.8-1.6-5.2-1.2-15.6 1.4-21z" fill="${c.base}"/>
        <path d="M88.6 74c.8 3.6.4 7.6-.6 10.6" stroke="${c.dark}" stroke-width="1.2" opacity="0.35" stroke-linecap="round" fill="none"/>
        <path d="M85.4 78.4c.6 2.4.4 5-.4 6.8" stroke="${c.light}" stroke-width="1.1" opacity="0.5" stroke-linecap="round" fill="none"/>
      </g>
      <g class="sg-feet" stroke="${c.accentDark}" stroke-width="2.1" stroke-linecap="round" fill="none">
        <path d="M53 94.5v6.5"/><path d="M49.6 100.6l3.4-1.4M56.4 100.6l-3.4-1.4M53 101v0"/>
        <path d="M67 94.5v6.5"/><path d="M63.6 100.6l3.4-1.4M70.4 100.6l-3.4-1.4"/>
      </g>
      ${stateBits(c)}
    </g>`;
}

/* ── 두더지 ─────────────────────────────────────────────── */

function mole(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <circle cx="36" cy="58" r="4.4" fill="url(#sg-${c.id}-body)"/>
      <circle cx="84" cy="58" r="4.4" fill="url(#sg-${c.id}-body)"/>
      <circle cx="36" cy="58" r="1.8" fill="${c.creamDark}" opacity="0.28"/>
      <circle cx="84" cy="58" r="1.8" fill="${c.creamDark}" opacity="0.28"/>
      <ellipse cx="60" cy="72" rx="33" ry="26" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="60" cy="72" rx="33" ry="26" fill="url(#sg-${c.id}-rim)" opacity="0.45"/>
      <ellipse cx="60" cy="86" rx="17" ry="9" fill="${c.light}" opacity="0.16"/>
      <ellipse cx="60" cy="78" rx="18.5" ry="12.5" fill="url(#sg-${c.id}-cream)"/>
      <path d="M60 67c4.4 0 8 2.4 8 5.2 0 1.7-1.5 2.9-3.4 2.9h-9.2c-1.9 0-3.4-1.2-3.4-2.9 0-2.8 3.6-5.2 8-5.2Z" fill="url(#sg-${c.id}-accent)"/>
      <ellipse cx="57" cy="70.4" rx="2.4" ry="1.5" fill="#fff" opacity="0.85"/>
      <path d="M60 75v3.4M60 78.4c-1.8 1.9-4.1 1.9-5.7.3M60 78.4c1.8 1.9 4.1 1.9 5.7.3" stroke="${c.dark}" stroke-width="1.4" stroke-linecap="round" fill="none" opacity="0.6"/>
      <path d="M43 72l-6-1.6M43 76l-5.6 1.6M77 72l6-1.6M77 76l5.6 1.6" stroke="${c.dark}" stroke-width="1.1" stroke-linecap="round" opacity="0.28"/>
      ${eyes(c, [49, 71], 61, 3.5)}
      <path d="M52 44c-.6-3.4 0-6 1.2-7.4M60 42.5V35M68 44c.6-3.4 0-6-1.2-7.4" stroke="${c.light}" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.5"/>
      <ellipse cx="46" cy="47" rx="9" ry="3.6" fill="url(#sg-${c.id}-gloss)" opacity="0.45"/>
      <g class="sg-paws" fill="${c.cream}">
        <path d="M31 86c0-5 4.6-8.8 10.2-8.8S51.4 81 51.4 86v3.6c0 3.8-4.6 6.6-10.2 6.6S31 93.4 31 89.6z"/>
        <path d="M68.6 86c0-5 4.6-8.8 10.2-8.8S89 81 89 86v3.6c0 3.8-4.6 6.6-10.2 6.6S68.6 93.4 68.6 89.6z"/>
        <path d="M35.4 94.4l-1.8 4.8M40.6 95.4v5M45.8 94.4l1.8 4.8M73 94.4l-1.8 4.8M78.2 95.4v5M83.4 94.4l1.8 4.8"
          stroke="${c.creamDark}" stroke-width="1.8" stroke-linecap="round"/>
      </g>
      ${stateBits(c)}
    </g>`;
}

/* ── 티라노 ─────────────────────────────────────────────── */

function trex(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <g class="sg-tail">
        <path d="M78 80c11 0 20 5 26 13-11 3-22-1-28-9z" fill="${c.base}"/>
        <path d="M83 82c9 0 16 4 21 10-8 1-16-2-21-7z" fill="${c.dark}" opacity="0.4"/>
      </g>
      <g class="sg-spikes" fill="${c.dark}">
        <circle cx="41" cy="31" r="7"/>
        <circle cx="60" cy="25" r="8.2"/>
        <circle cx="79" cy="31" r="7"/>
      </g>
      <ellipse cx="58" cy="80" rx="24" ry="20" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="56" cy="86" rx="14" ry="11" fill="url(#sg-${c.id}-cream)" opacity="0.95"/>
      <ellipse cx="60" cy="46" rx="27" ry="22" fill="url(#sg-${c.id}-body)"/>
      <ellipse cx="60" cy="46" rx="27" ry="22" fill="url(#sg-${c.id}-rim)" opacity="0.5"/>
      <path d="M41 50c3 8 10 12 19 12s16-4 19-12c2 9-5 18-19 18s-21-9-19-18Z" fill="url(#sg-${c.id}-cream)"/>
      <path d="M60 46c3.6 0 6.4 2 6.4 4.5 0 1.5-1.2 2.4-2.6 2.4h-7.6c-1.4 0-2.6-.9-2.6-2.4 0-2.5 2.8-4.5 6.4-4.5Z" fill="${c.base}" opacity="0.55"/>
      <circle cx="54.6" cy="50.6" r="1.1" fill="${c.dark}" opacity="0.55"/>
      <circle cx="65.4" cy="50.6" r="1.1" fill="${c.dark}" opacity="0.55"/>
      <path d="M52.5 58.5c4.6 3.4 10.4 3.4 15 0" stroke="${c.dark}" stroke-width="1.8" stroke-linecap="round" fill="none" opacity="0.7"/>
      <path d="M57.4 59.4h2.2l-1.1 2.8z" fill="#fff" opacity="0.95"/>
      <path d="M66.6 59.4h2.2l-1.1 2.8z" fill="#fff" opacity="0.95"/>
      ${eyes(c, [49.5, 70.5], 41.5, 5.9)}
      <ellipse cx="39" cy="47" rx="4.4" ry="2.8" fill="#FF9FB0" opacity="0.25"/>
      <ellipse cx="81" cy="47" rx="4.4" ry="2.8" fill="#FF9FB0" opacity="0.25"/>
      <ellipse cx="48" cy="30" rx="10" ry="4.2" fill="url(#sg-${c.id}-gloss)" opacity="0.5"/>
      <g class="sg-arms" fill="${c.base}">
        <path d="M34 78c-4.4 1-7 5-5.6 8.2 1.4 3 4.8 3 6.6-.2 1.6-2.8 1.4-5.8-1-8z"/>
        <path d="M82 78c4.4 1 7 5 5.6 8.2-1.4 3-4.8 3-6.6-.2-1.6-2.8-1.4-5.8 1-8z"/>
      </g>
      <g class="sg-feet">
        <ellipse cx="48" cy="100" rx="8.6" ry="5.4" fill="${c.base}"/>
        <ellipse cx="72" cy="100" rx="8.6" ry="5.4" fill="${c.base}"/>
        <path d="M44 101.4v2.8M48 102.2v3M52 101.4v2.8M68 101.4v2.8M72 102.2v3M76 101.4v2.8"
          stroke="${c.dark}" stroke-width="1.2" stroke-linecap="round" opacity="0.4"/>
      </g>
      ${stateBits(c)}
    </g>`;
}

/**
 * 캐릭터 본체.
 * @param {number} size px
 * @param {string} tone 'blue' | 'ink' (지금은 컬러 일러스트)
 * @param {string} cls 추가 클래스
 * @param {string} idOverride 특정 캐릭터를 강제로 그릴 때
 * @param {string} state 'idle' | 'listen' | 'think' | 'done' | 'wave'
 */
export function sogon(size = 56, tone = 'blue', cls = '', idOverride = '', state = 'idle') {
  const c = CHARACTERS[LEGACY[idOverride]] || CHARACTERS[idOverride] || currentCharacter();
  const body = c.id === 'sparrow' ? sparrow(c) : c.id === 'mole' ? mole(c) : trex(c);
  return `<span class="sogon sogon-${c.id} ${cls}" style="--sogon-size:${size}px" aria-hidden="true" data-character="${c.id}" data-state="${state}">
    <svg viewBox="0 0 120 120" fill="none" focusable="false">
      ${defs(c)}
      ${body}
    </svg>
  </span>`;
}

/** 상단 브랜드 마크 — 앱 아이콘과 같은 심볼 */
export function sogonMark(size = 26) {
  return `<span class="sogon sogon-mark" style="--sogon-size:${size}px" aria-hidden="true">
    <svg viewBox="0 0 512 512" fill="none" focusable="false">
      <defs>
        <linearGradient id="sg-mark-bg" x1="0.12" y1="0" x2="0.88" y2="1">
          <stop offset="0" stop-color="#3A78F5"/>
          <stop offset="0.55" stop-color="#2160E8"/>
          <stop offset="1" stop-color="#1B4BCB"/>
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="118" fill="url(#sg-mark-bg)"/>
      <g transform="rotate(-6 256 256)">
        <path d="M178 138h206c36 0 65 29 65 65v92c0 36-29 65-65 65H246l-34 46c-6 8-19 6-21-4l-9-42c-30-11-52-40-52-72v-85c0-36 29-65 65-65Z" fill="#fff"/>
        <g fill="#2160E8">
          <rect x="204" y="222" width="26" height="64" rx="13"/>
          <rect x="248" y="200" width="26" height="108" rx="13"/>
          <rect x="292" y="218" width="26" height="72" rx="13"/>
          <circle cx="356" cy="256" r="12" opacity="0.5"/>
        </g>
      </g>
    </svg>
  </span>`;
}

/**
 * 캐릭터 + 말풍선 한 줄. 클릭하면 다음 대사로 바뀝니다(앱 이벤트에서 처리).
 */
export function sogonSays({ name, text, size = 60, tone = 'blue', state = 'idle', lang = 'ko' }) {
  const c = currentCharacter();
  return `<div class="says" data-say-lines="${escapeHTML((c.lines.ko || []).join('|'))}" data-say-lines-en="${escapeHTML((c.lines.en || []).join('|'))}" data-action="say">
    ${sogon(size, tone, '', '', state)}
    <div class="says-b">
      <span class="says-name">${escapeHTML(name || c.name[lang] || c.name.ko)}</span>
      <p>${escapeHTML(text)}</p>
    </div>
  </div>`;
}

/** 작은 대화 아바타 (기법 제안 스레드) */
export function sogonAvatar(size = 30) {
  return `<span class="msg-avatar">${sogonMark(size)}</span>`;
}
