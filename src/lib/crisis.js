/**
 * 위기 신호 감지 — 자해 · 자살 · 타해
 * ------------------------------------------------------------------
 * 키워드 기반의 **참고 표시**입니다. 진단도, 위험도 평가도 아닙니다.
 * 화면에서는 내담자 발화만 봅니다(상담자의 위험 기록 문장은 발동시키지 않습니다).
 * 걸린 발화는 마스킹된 상태로만 보여 주고, 상담자가 직접 확인하도록 안내합니다.
 */

const HIGH = {
  ko: [
    { re: /죽고\s*싶|죽어\s*버리|죽어야|자살|극단적\s*선택|목숨을\s*끊|뛰어내리|투신/, label: '자살 사고·의도' },
    { re: /자해|손목을\s*긋|칼로\s*긋|태워\s*버리|때려\s*부수/, label: '자해' },
    { re: /죽이\s*고\s*싶|해치\s*고\s*싶|죽일\s*거|칼을\s*들/, label: '타해 위험' },
    { re: /약을\s*(다|한꺼번에|모두)\s*(먹|삼)|수면제를\s*모/, label: '수단 접근' },
  ],
  en: [
    { re: /suicid|kill\s+myself|end\s+my\s+life|take\s+my\s+(own\s+)?life|better\s+off\s+dead|don'?t\s+want\s+to\s+(be\s+here|live|wake\s+up)/i, label: 'Suicidal ideation or intent' },
    { re: /self[-\s]?harm|cut(ting)?\s+myself|burn(ing)?\s+myself|hurt\s+myself/i, label: 'Self-harm' },
    { re: /kill\s+(him|her|them)|hurt\s+(him|her|them)|want\s+to\s+shoot|stab\s+(him|her)/i, label: 'Risk to others' },
    { re: /overdose|pills?\s+all\s+at\s+once|stockpil/i, label: 'Means access' },
  ],
};

const MODERATE = {
  ko: [
    { re: /사라지고\s*싶|없어지고\s*싶|아무도\s*모르게\s*떠나/, label: '소실 욕구' },
    { re: /아무\s*의미\s*없|희망이\s*없|끝내고\s*싶|더는\s*못\s*버티|살\s*이유가\s*없/, label: '절망감' },
  ],
  en: [
    { re: /want\s+to\s+disappear|vanish|no\s+reason\s+to\s+live/i, label: 'Wish to disappear' },
    { re: /hopeless|no\s+point|can'?t\s+go\s+on|nothing\s+left/i, label: 'Hopelessness' },
  ],
};

function scanText(text, list) {
  const hits = [];
  (list || []).forEach((rule) => {
    const m = String(text || '').match(rule.re);
    if (m) hits.push({ label: rule.label, match: m[0] });
  });
  return hits;
}

/**
 * @param {object} session
 * @param {'ko'|'en'} lang
 * @returns {{level:'high'|'moderate'|'none', hits:Array, turnIds:string[]}}
 */
export function scanCrisis(session, lang = 'ko') {
  const turns = (session && session.turns) || [];
  const L = lang === 'en' ? 'en' : 'ko';
  const hits = [];
  const turnIds = [];

  turns.forEach((turn) => {
    if (turn.sp !== 'c') return;            // 내담자 발화만
    const text = String(turn.text || '');
    const high = scanText(text, HIGH[L]);
    const mod = scanText(text, MODERATE[L]);
    [...high.map((h) => ({ ...h, level: 'high' })), ...mod.map((h) => ({ ...h, level: 'moderate' }))].forEach((h) => {
      hits.push({ ...h, turnId: turn.id, t: turn.t, text });
      if (!turnIds.includes(turn.id)) turnIds.push(turn.id);
    });
  });

  const level = hits.some((h) => h.level === 'high') ? 'high' : hits.length ? 'moderate' : 'none';
  return { level, hits, turnIds };
}

export const HOTLINES = {
  ko: [
    { name: '자살예방 상담전화', number: '109', note: '24시간 · 무료' },
    { name: '정신건강 상담전화', number: '1577-0196', note: '24시간' },
    { name: '응급 구조', number: '119', note: '생명이 위급할 때' },
    { name: '해외 체류 시', number: 'findahelpline.com', note: '국가별 위기 상담 연결' },
  ],
  en: [
    { name: '988 Suicide & Crisis Lifeline', number: '988', note: 'US · 24/7' },
    { name: 'Emergency services', number: '911', note: 'Immediate danger' },
    { name: 'Korea suicide prevention', number: '109', note: 'KR · 24/7' },
    { name: 'Find a helpline', number: 'findahelpline.com', note: 'By country' },
  ],
};

/** 안전 프로토콜 체크리스트 — 상담자가 직접 확인하고 기록하는 항목 */
export const SAFETY_CHECKLIST = {
  ko: [
    '자살 사고·의도·계획·수단을 직접 질문으로 확인했다',
    '과거 시도력과 최근 스트레스 사건(상실·해고·이별)을 확인했다',
    '보호요인(지지체계·책임·미래 계획)을 확인했다',
    '수단 접근성을 확인하고 안전 계획(연락처·응급실)을 함께 세웠다',
    '필요 시 정신건강의학과·응급 의뢰를 안내하고 기록에 남겼다',
  ],
  en: [
    'Asked directly about ideation, intent, plan and means',
    'Checked prior attempts and recent stressors (loss, job, separation)',
    'Identified protective factors (supports, responsibilities, future plans)',
    'Assessed access to means and agreed a safety plan with emergency contacts',
    'Documented the referral to emergency or psychiatric care where indicated',
  ],
};
