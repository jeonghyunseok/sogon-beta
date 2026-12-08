/**
 * 토리 · 모아 · 도담 — 브랜드 캐릭터 3종 (손그림 스케치 일러스트)
 *   내부 키(sparrow/mole/trex)는 저장값 호환을 위해 그대로 두고, 화면 이름만 고유 이름을 씁니다.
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
 * setCharacter('sparrow' | 'mole' | 'trex') 로 앱 전체의 캐릭터를 바꿉니다(표시 이름: 토리 · 모아 · 도담).
 * 예전 저장값(sogon/daon/mono)은 새 캐릭터로 자동 대응합니다.
 */
import { CHAR_ART } from './art-characters.js';
import { MARK_D } from './brand-path.js';

let CURRENT = 'sparrow';

const LEGACY = { sogon: 'sparrow', daon: 'mole', mono: 'trex' };

export const CHARACTERS = {
  sparrow: {
    id: 'sparrow',
    name: { ko: '토리', en: 'Tori' },
    role: { ko: '다정한 기본 파트너', en: 'The warm default partner' },
    desc: {
      ko: '먼저 곁에 앉아 주는 다정한 파트너. 말이 많지 않아도 괜찮다고, 한 줄씩 같이 보자고 조용히 말해 줍니다.',
      en: 'The warm one who sits beside you first. She quietly reminds you that you need not say much — one line at a time.',
    },
    accent: '#E4833C',
    ink: '#2A1F18',
    lines: {
      ko: [
        '오늘도 여기 앉아 있을게요.',
        '한 줄씩 천천히 같이 볼까요?',
        '말이 많지 않아도 괜찮아요.',
        '방금 그 말, 마음에 남네요.',
        '숨 한 번 고르고 시작해요.',
        '가릴 건 제가 먼저 가릴게요.',
        '잘한 건 꼭 챙겨 적어 둘게요.',
        '힘들었던 부분부터 짚어 봐요.',
        '끝나면 따뜻한 차 한 잔 어때요?',
        '오늘 수고한 나를 칭찬해요.',
      ],
      en: [
        'I’ll be right here today too.',
        'Shall we look at one line at a time?',
        'You don’t have to say much.',
        'That last sentence stayed with me.',
        'Take a breath, then we start.',
        'I’ll hide the names first.',
        'I’ll make sure the good parts get written down.',
        'Let’s start with the hard part.',
        'Tea when we’re done?',
        'Be kind to yourself today.',
      ],
    },
  },
  mole: {
    id: 'mole',
    name: { ko: '모아', en: 'Moa' },
    role: { ko: '꼼꼼한 탐색 파트너', en: 'The careful digger' },
    desc: {
      ko: '작은 단서를 놓치지 않는 관찰자. 조용히 파고들어 회기의 맥락을 한 겹씩 모아 줍니다.',
      en: 'A quiet observer who never misses a small clue. Digs in and gathers the context of the session, one layer at a time.',
    },
    accent: '#E08E93',
    ink: '#241D1B',
    lines: {
      ko: [
        '조용히 파고들어 볼게요.',
        '작은 단서부터 모아 둘게요.',
        '말과 말 사이가 더 중요할 때가 있어요.',
        '세 번째 발화, 다시 볼까요?',
        '반복되는 단어를 표시해 뒀어요.',
        '서두르지 않아도 다 보여요.',
        '빈 곳이 어디인지 같이 찾아봐요.',
        '기록은 정직하게 남길게요.',
        '오늘은 한 겹만 더 들어가 볼까요.',
        '조용한 회기일수록 이야기가 많아요.',
      ],
      en: [
        'I’ll dig in quietly.',
        'I’ll gather the small clues first.',
        'The space between sentences matters.',
        'Shall we reread the third turn?',
        'I marked the words that repeat.',
        'No rush — I see all of it.',
        'Let’s find where the gap is.',
        'I’ll keep the record honest.',
        'One layer deeper today?',
        'Quiet sessions hold the most.',
      ],
    },
  },
  trex: {
    id: 'trex',
    name: { ko: '도담', en: 'Dodam' },
    role: { ko: '당찬 돌파 파트너', en: 'The bold one' },
    desc: {
      ko: '망설이면 먼저 문을 열어 주는 돌파형. 쟁점부터 잡고 근거를 함께 확인하며 끝까지 갑니다.',
      en: 'The bold one who opens the door when you hesitate. Grabs the issue first, checks the evidence with you, and finishes.',
    },
    accent: '#7E9B4A',
    ink: '#1E2A18',
    lines: {
      ko: [
        '쟁점부터 잡고 갑시다.',
        '한 번에 하나씩, 확실하게!',
        '망설이면 제가 먼저 열게요.',
        '근거, 같이 확인해요.',
        '여기서 멈추면 아까워요.',
        '오늘 할 일 세 개만 골라요.',
        '안 되는 건 안 된다고 적어요.',
        '다음 회기 계획부터 세워요.',
        '끝까지 해 봅시다, 제가 옆에 있어요.',
        '잘하고 있어요. 진짜로요.',
      ],
      en: [
        'Let’s grab the issue first.',
        'One thing at a time — done right.',
        'If you hesitate, I’ll open the door.',
        'Let’s check the evidence together.',
        'Stopping here would be a waste.',
        'Pick just three things today.',
        'If it doesn’t work, we say so.',
        'Let’s plan the next session now.',
        'We finish this — I’m right here.',
        'You’re doing well. Truly.',
      ],
    },
  },
};

/** 지금 캐릭터의 대사 목록(언어별). */
export function linePool(id, lang) {
  const c = CHARACTERS[LEGACY[id]] || CHARACTERS[id] || currentCharacter();
  return (lang === 'en' ? c.lines.en : c.lines.ko) || [];
}

const LAST_LINE = {};

/**
 * 직전 대사와 겹치지 않는 다음 한마디.
 * 캐릭터·언어별로 마지막 대사를 기억해, 연달아 눌러도 같은 말이 반복되지 않습니다.
 */
export function nextLine(id, lang, prevText) {
  const key = `${(CHARACTERS[id] ? id : CURRENT)}|${lang}`;
  const pool = linePool(id, lang);
  if (!pool.length) return '';
  const avoid = prevText || LAST_LINE[key] || '';
  const options = pool.filter((line) => line !== avoid);
  const pick = options[Math.floor(Math.random() * options.length)] || pool[0];
  LAST_LINE[key] = pick;
  return pick;
}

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
