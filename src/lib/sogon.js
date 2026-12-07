/**
 * 참새 · 두더지 · 티라노 — 브랜드 캐릭터 3종 (손그림 스케치 일러스트)
 * ------------------------------------------------------------------
 * 코드로 도형을 조합하지 않고, 잉크 펜 + 수채 터치로 그린 일러스트를
 * 투명 WebP(data URI)로 넣었습니다(src/lib/art-characters.js 자동 생성).
 * 표정과 감성은 그림이 맡고, 웹은 숨쉬기·살짝 흔들림·상태 반응만 얹습니다.
 *
 * 상태(data-state)
 *   idle    : 기본 (호흡 · 아주 느린 좌우 흔들림)
 *   listen  : 듣는 중 (몸이 살짝 앞으로, 양옆 소곤 링)
 *   think   : 정리 중 (살짝 기울고, 머리 위 연필 점 세 개)
 *   done    : 완료 (작게 튀어오르고 반짝임)
 *   wave    : 인사 (좌우로 두 번 흔들기)
 *
 * setCharacter('sparrow' | 'mole' | 'trex') 로 앱 전체의 캐릭터를 바꿉니다.
 * 예전 저장값(sogon/daon/mono)은 새 캐릭터로 자동 대응합니다.
 */
import { CHAR_ART } from './art-characters.js';
import { MARK_D } from './brand-path.js';

let CURRENT = 'sparrow';

const LEGACY = { sogon: 'sparrow', daon: 'mole', mono: 'trex' };

export const CHARACTERS = {
  sparrow: {
    id: 'sparrow',
    name: { ko: '참새', en: 'Sparrow' },
    role: { ko: '다정한 기본 파트너', en: 'The warm default partner' },
    desc: { ko: '붉은 갈색 머리 · 크림 배 · 주황 부리', en: 'Chestnut cap · cream belly · orange beak' },
    accent: '#E4833C',
    ink: '#2A1F18',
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
    accent: '#E08E93',
    ink: '#241D1B',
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
    accent: '#7E9B4A',
    ink: '#1E2A18',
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

/** 상태 장식 — 손으로 튀긴 듯한 연필 자국·반짝임 (그림 위에 얇게) */
function stateBits(c) {
  return `<svg class="sg-fx" viewBox="0 0 120 120" fill="none" aria-hidden="true" focusable="false">
    <g class="sg-rings" stroke="${c.accent}" stroke-linecap="round" opacity="0">
      <path d="M97 52c5.6 6.6 5.6 17.4 0 24" stroke-width="2.6"/>
      <path d="M23 52c-5.6 6.6-5.6 17.4 0 24" stroke-width="2.6"/>
    </g>
    <g class="sg-dots" fill="${c.ink}" opacity="0">
      <circle cx="50" cy="20" r="2.4"/><circle cx="60" cy="15.5" r="2.4"/><circle cx="70" cy="20" r="2.4"/>
    </g>
    <g class="sg-spark" stroke="${c.accent}" stroke-linecap="round" opacity="0">
      <path d="M96 30v9M91.5 34.5h9" stroke-width="2.2"/>
      <path d="M22 42v6M19 45h6" stroke-width="1.8"/>
    </g>
  </svg>`;
}

/**
 * 캐릭터 본체.
 * @param {number} size px
 * @param {string} tone 'blue' | 'ink' (호환용 — 그림 색은 일러스트가 정합니다)
 * @param {string} cls 추가 클래스
 * @param {string} idOverride 특정 캐릭터를 강제로 그릴 때
 * @param {string} state 'idle' | 'listen' | 'think' | 'done' | 'wave'
 */
export function sogon(size = 56, tone = 'blue', cls = '', idOverride = '', state = 'idle') {
  const c = CHARACTERS[LEGACY[idOverride]] || CHARACTERS[idOverride] || currentCharacter();
  return `<span class="sogon sogon-${c.id} ${cls}" style="--sogon-size:${size}px" aria-hidden="true" data-character="${c.id}" data-state="${state}">
    <span class="sg-art"><img class="sg-img" src="${CHAR_ART[c.id]}" alt="" decoding="async" draggable="false"></span>
    ${stateBits(c)}
  </span>`;
}

/** 브랜드 마크 — 손그림 말풍선 + 쉼표 (헤더·아바타·아이콘 공통) */
export function sogonMark(size = 26, opt = {}) {
  const tile = opt.tile !== false;
  return `<span class="sogon-mark" style="--smk:${size}px" aria-hidden="true">
    <svg viewBox="0 0 100 100" width="${size}" height="${size}" fill="none" focusable="false">
      ${tile ? '<rect width="100" height="100" rx="26" fill="#FBF3E4"/>' : ''}
      <path fill-rule="evenodd" fill="${opt.ink || '#26282F'}" d="${MARK_D}"/>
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
