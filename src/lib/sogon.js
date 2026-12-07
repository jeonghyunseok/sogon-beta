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

/* ── 공통 재료 — 극도로 단순화(플랫 1~2톤 + 눈) ─────────── */

function defs(c) {
  const p = `sg-${c.id}`;
  return `<defs>
    <radialGradient id="${p}-shadow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#140D07" stop-opacity="0.26"/>
      <stop offset="0.6" stop-color="#140D07" stop-opacity="0.10"/>
      <stop offset="1" stop-color="#140D07" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${p}-gloss" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
}

const ground = (c) => `<ellipse class="sg-ground" cx="60" cy="107" rx="28" ry="5.6" fill="url(#sg-${c.id}-shadow)"/>`;

/** 눈 — 검은 동그라미 + 흰 점 하나. 깜빡임은 CSS. */
function eyes(c, xs = [50, 70], y = 62, r = 5) {
  const [a, b] = xs;
  const eye = (x) => `<g class="sg-eye-open sogon-eye" fill="${c.ink}">
        <circle cx="${x}" cy="${y}" r="${r}"/>
        <circle cx="${x - r * 0.3}" cy="${y - r * 0.34}" r="${r * 0.34}" fill="#fff"/>
      </g>`;
  return `<g class="sg-eyes">
      ${eye(a)}${eye(b)}
      <g class="sg-eye-happy" fill="none" stroke="${c.ink}" stroke-width="${(r * 0.7).toFixed(1)}" stroke-linecap="round">
        <path d="M${a - r * 0.8} ${y + r * 0.25}q${r * 0.8} ${-r * 1.1} ${r * 1.6} 0"/>
        <path d="M${b - r * 0.8} ${y + r * 0.25}q${r * 0.8} ${-r * 1.1} ${r * 1.6} 0"/>
      </g>
    </g>`;
}

/** 상태 장식 — 상태 클래스에서만 보입니다. */
function stateBits(c) {
  return `<g class="sg-rings" fill="none" stroke="${c.accent}" stroke-linecap="round" opacity="0">
      <path d="M96 44c7 8 7 24 0 32" stroke-width="3"/>
      <path d="M24 44c-7 8-7 24 0 32" stroke-width="3"/>
    </g>
    <g class="sg-dots" fill="${c.base}" opacity="0">
      <circle cx="46" cy="16" r="3"/>
      <circle cx="60" cy="12" r="3"/>
      <circle cx="74" cy="16" r="3"/>
    </g>
    <g class="sg-spark" fill="${c.accent}" opacity="0">
      <circle cx="100" cy="28" r="3.4"/>
      <circle cx="20" cy="42" r="2.6"/>
    </g>`;
}

/* ── 참새 — 동그란 몸 + 부리 + 꼬리 한 장 ─────────────────── */

function sparrow(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <path class="sg-tail" d="M38 84c-9 3-15 10-17 17 8 1 15-4 19-11z" fill="${c.base}"/>
      <ellipse cx="60" cy="62" rx="33" ry="32" fill="${c.base}"/>
      <ellipse cx="60" cy="66" rx="19" ry="16" fill="${c.cream}"/>
      <path d="M60 69c3.4 0 6.2 2.4 6.2 4.6 0 1.6-1.3 2.5-2.9 2.5h-6.6c-1.6 0-2.9-.9-2.9-2.5 0-2.2 2.8-4.6 6.2-4.6Z" fill="${c.accent}"/>
      ${eyes(c, [50, 70], 60, 4.8)}
      <ellipse cx="47" cy="39" rx="9" ry="3.6" fill="url(#sg-${c.id}-gloss)" opacity="0.4"/>
      ${stateBits(c)}
    </g>`;
}

/* ── 두더지 — 넓은 반원 몸 + 분홍 코 + 앞발 2개 ────────────── */

function mole(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <ellipse cx="60" cy="70" rx="33" ry="27" fill="${c.base}"/>
      <ellipse cx="60" cy="82" rx="18" ry="10" fill="${c.cream}"/>
      <path d="M60 68c4 0 7.2 2.4 7.2 5 0 1.6-1.4 2.7-3.2 2.7h-8c-1.8 0-3.2-1.1-3.2-2.7 0-2.6 3.2-5 7.2-5Z" fill="${c.accent}"/>
      ${eyes(c, [49, 71], 61, 3.6)}
      <ellipse cx="47" cy="48" rx="9" ry="3.4" fill="url(#sg-${c.id}-gloss)" opacity="0.35"/>
      <g fill="${c.cream}">
        <circle cx="40" cy="92" r="7"/>
        <circle cx="80" cy="92" r="7"/>
      </g>
      ${stateBits(c)}
    </g>`;
}

/* ── 티라노 — 큰 머리 + 둥근 등뼈 3개 + 꼬리 ──────────────── */

function trex(c) {
  return `${ground(c)}
    <g class="sg-body sogon-body">
      <g class="sg-tail">
        <path d="M78 82c11 0 20 5 26 13-11 3-22-1-28-9z" fill="${c.base}"/>
      </g>
      <g fill="${c.dark}">
        <circle cx="44" cy="38" r="6"/>
        <circle cx="60" cy="34" r="7"/>
        <circle cx="76" cy="38" r="6"/>
      </g>
      <ellipse cx="60" cy="66" rx="30" ry="30" fill="${c.base}"/>
      ${eyes(c, [50, 70], 52, 5.6)}
      <ellipse cx="47" cy="36" rx="10" ry="3.8" fill="url(#sg-${c.id}-gloss)" opacity="0.4"/>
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
