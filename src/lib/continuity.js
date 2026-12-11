/**
 * 회기 누적 맥락 (Client Continuity)
 * ------------------------------------------------------------------
 * 같은 내담자의 지난 회기(최근 1~3회기)를 이번 회기로 이어 줍니다.
 * 클로바노트(녹음·축어록)나 범용 GPT(한 회기 분석)로는 나오지 않는 부분입니다 —
 * "이 사람과 지난 시간에 무엇을 다뤘고, 무엇이 반복되고, 무엇이 달라졌는가".
 *
 * 원칙
 *  - 저장된 회기에서만 읽습니다. 없는 내용을 만들지 않습니다.
 *  - 반복 주제는 '지난 회기에 실제로 나온 말'과 '이번 축어록의 말'이 같은 주제어를
 *    가리킬 때만 표시합니다(근거 없는 반복 주장 금지).
 *  - 변화 흐름은 상담자가 적은 정서 강도(0~10)를 그대로 비교합니다.
 *  - 미분류(내담자를 정하지 않은) 회기는 이어 붙이지 않습니다.
 */

export const CONTINUITY_LIMIT = 3;

const asText = (x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
const clip = (x, n = 72) => {
  const t = asText(x);
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};
const uniq = (list) => [...new Set((list || []).filter(Boolean))];

function dayNo(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return null;
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86400000);
}

/** 두 날짜(YYYY-MM-DD) 사이의 일수. 읽을 수 없으면 0. */
export function gapDays(from, to) {
  const a = dayNo(from);
  const b = dayNo(to);
  if (a == null || b == null) return 0;
  return Math.max(0, b - a);
}

/** 반복 주제 판정에 쓰는 주제어 — 지난 회기 글과 이번 축어록 양쪽에 같은 말이 있어야 반복입니다. */
export const THEME_PATTERNS = [
  { tag: '소진', tagEn: 'exhaustion', re: /야근|과로|지치|소진|녹초|못\s*하겠|버티|burn|exhaust|drained/i },
  { tag: '수면', tagEn: 'sleep', re: /잠이|잠을|불면|입면|새벽|뒤척|insomnia|awake|sleep/i },
  { tag: '자기비난', tagEn: 'self-blame', re: /부족|못난|내\s*탓|자책|한심|후회|not good enough|my fault|worthless|blame/i },
  { tag: '불안·신체', tagEn: 'anxiety/body', re: /불안|걱정|떨|두근|심장|긴장|숨이|어지|anxious|worry|panic|shake|heart/i },
  { tag: '관계', tagEn: 'relationships', re: /팀장|상사|동료|엄마|아버지|부모|가족|친구|남편|아내|오빠|언니|mother|father|parent|boss|manager|friend|partner/i },
  { tag: '일·직장', tagEn: 'work', re: /회사|업무|회의|출근|퇴사|이직|프로젝트|office|work|meeting|deadline|commute/i },
  { tag: '이직·진로', tagEn: 'career', re: /이직|퇴사|면접|연봉|커리어|공고|career|interview|salary|resign|quit/i },
  { tag: '자원·대처', tagEn: 'coping', re: /운동|산책|도움|노력|해봤|버텼|기록|친구|tried|managed|coped|exercise|walk|journal/i },
  { tag: '진료·건강', tagEn: 'health care', re: /병원|진료|처방|검사|약을|정신건강|clinic|doctor|hospital|medication|therap/i },
  { tag: '위험', tagEn: 'risk', re: /죽고\s*싶|자살|자해|사라지고\s*싶|suicid|self-harm|kill myself/i },
];

function patternsFor(text) {
  const src = asText(text);
  if (!src) return [];
  return THEME_PATTERNS.filter((p) => p.re.test(src));
}

export function themeTags(text, lang = 'ko') {
  return patternsFor(text).map((p) => (lang === 'en' ? p.tagEn : p.tag));
}

const isRisk = (text) => {
  // '자살 사고 없음' 같은 부인 문장은 위험으로 세지 않습니다.
  const src = asText(text).replace(/(자살|자해|죽고\s*싶|suicid|self-harm)[^.!?。]{0,20}(없|부인|부정|negative|denies|denied)/gi, ' ');
  return /위험/.test(patternKeys(src).join(' '));
};
const patternKeys = (t) => patternsFor(t).map((p) => p.tag);

/* ── 같은 내담자의 이전 회기 ───────────────────────────── */

/**
 * 이 회기 바로 앞선 회기들(최근 순, 최대 limit).
 * 회기 번호가 있으면 번호로, 없으면 날짜로 앞뒤를 가립니다.
 */
export function priorSessions(session, sessions, limit = CONTINUITY_LIMIT) {
  if (!session) return [];
  const key = sessionKey(session);
  if (!key || key === '__none__') return [];
  const no = Number(session.sessionNo) || 0;
  const date = String(session.date || '');
  return (sessions || [])
    .filter((s) => s && s.id !== session.id && sessionKey(s) === key)
    .filter((s) => {
      const sno = Number(s.sessionNo) || 0;
      if (sno && no) return sno < no;
      if (date) return String(s.date || '') < date;
      return false;
    })
    .sort((a, b) => (Number(b.sessionNo) || 0) - (Number(a.sessionNo) || 0) || String(b.date || '').localeCompare(String(a.date || '')))
    .slice(0, Math.max(0, limit));
}

/* 순환 import를 피하려고 clients.js 의 규칙을 그대로 옮겨 둡니다(같은 규칙: id → 라벨). */
function sessionKey(s) {
  if (!s) return '';
  if (s.clientId) return s.clientId;
  const label = s.client && s.client.label ? String(s.client.label).trim() : '';
  return label ? `lbl:${label}` : '';
}

/* ── 회기 하나 → 요약 ──────────────────────────────────── */

/** 이전 회기 카드·AI 프롬프트에 쓸 만큼만 뽑습니다. */
export function sessionDigest(s, lang = 'ko') {
  const ko = lang !== 'en';
  const n = (s && s.note) || {};
  const c = (s && s.concept) || {};
  const turns = (s && s.turns) || [];
  const allText = turns.map((t) => t.text || '').join(' ');
  const noteText = [n.headline, n.chief, n.focus, n.risk,
    ...(n.s || []).map((x) => x.text), ...(n.o || []).map((x) => x.text),
    ...(n.a || []).map((x) => x.text), ...(n.p || []).map((x) => x.text)].join(' ');
  // '3회기 — ' 같은 머리말은 카드에서 회기 번호를 따로 보여 주므로 덜어 냅니다.
  const headline = asText(n.headline || (s && s.headline) || '')
    .replace(/^\d+\s*회기\s*[—–\-:]\s*/, '')
    .replace(/^session\s*\d+\s*[—–\-:]\s*/i, '');
  const conceptText = (c.sections || []).map((sec) => [sec.title, ...(sec.items || []).map((i) => i.text)].join(' ')).join(' ');
  const tags = uniq([
    ...themeTags(noteText, lang),
    ...themeTags(conceptText, lang),
    ...themeTags(allText, lang).slice(0, 3),
  ]);
  const tasks = (n.next || [])
    .map((x) => asText(x.text))
    .filter(Boolean)
    // '지난 과제의 수행 여부 확인' 같은 메타 문장은 다음 회기의 '과제'로 물려주지 않습니다(사슬처럼 늘어남).
    .filter((t) => !/(지난\s*(회기\s*)?과제|수행\s*여부).{0,24}(확인|점검)/.test(t));
  const emotions = (n.emotions || [])
    .map((e) => ({ label: asText(e.label), value: Number(e.intensity) || 0 }))
    .filter((e) => e.label);
  return {
    id: s.id,
    no: Number(s.sessionNo) || 1,
    date: s.date || '',
    headline: clip(headline, 88),
    focus: clip(n.focus || '', 100),
    themes: tags,
    tasks,
    emotions,
    risk: isRisk(`${noteText} ${allText}`),
    questions: (c.questions || []).map((q) => clip(q.text, 96)).filter(Boolean),
    turns: turns.length,
    duration: s.durationLabel || '',
    done: !!(n.headline || (n.s || []).length || (c.sections || []).length),
    ko,
  };
}

/* ── 이번 회기로 이어 붙이기 ───────────────────────────── */

/**
 * 이전 회기들 + 이번 회기의 (있다면) 정서 기록을 하나의 맥락으로 묶습니다.
 * @returns {{has:boolean, prev:Array, gapDays:number, repeated:string[], tasks:Array,
 *            emotionFlow:Array, riskBefore:boolean, questions:Array, dates:string[]}}
 */
export function continuityContext(session, sessions, { lang = 'ko', limit = CONTINUITY_LIMIT, currentEmotions = null } = {}) {
  const prev = priorSessions(session, sessions, limit).map((s) => sessionDigest(s, lang));
  if (!prev.length) {
    return { has: false, prev: [], gapDays: 0, repeated: [], tasks: [], emotionFlow: [], riskBefore: false, questions: [], dates: [] };
  }
  const cur = session || {};
  const curText = [
    (cur.note && cur.note.headline) || '',
    (cur.note && cur.note.chief) || '',
    (cur.note && cur.note.focus) || '',
    ...((cur.turns || []).map((t) => t.text || '')),
  ].join(' ');

  const repeated = uniq(prev.flatMap((p) => p.themes)).filter((tag) => themeTags(curText, lang).includes(tag));

  const tasks = [];
  prev.forEach((p) => {
    p.tasks.slice(0, 3).forEach((text) => tasks.push({ text: clip(text, 80), no: p.no, date: p.date }));
  });

  // 정서 흐름 — 오래된 회기 → 최근 회기 → 이번 회기(분석이 있으면)
  const order = [...prev].reverse();
  const current = (currentEmotions || ((cur.note && cur.note.emotions) || []))
    .map((e) => ({ label: asText(e.label), value: Number(e.intensity) || 0 }))
    .filter((e) => e.label);
  const emotionFlow = emotionFlowOf(order, current);

  const questions = [];
  prev.forEach((p) => p.questions.slice(0, 1).forEach((text) => questions.push({ text, no: p.no })));

  const latest = prev[0];
  return {
    has: true,
    prev,
    gapDays: gapDays(latest.date, cur.date),
    repeated,
    tasks,
    emotionFlow,
    riskBefore: prev.some((p) => p.risk),
    questions,
    dates: prev.map((p) => p.date).filter(Boolean),
  };
}

/** 정서 강도 흐름 — 같은 라벨이 두 회기 이상에 있으면 표시합니다. */
export function emotionFlowOf(orderAsc, current = []) {
  const labels = uniq([
    ...(orderAsc || []).flatMap((p) => p.emotions.map((e) => e.label)),
    ...(current || []).map((e) => e.label),
  ]);
  return labels
    .map((label) => {
      const points = [];
      (orderAsc || []).forEach((p) => {
        const hit = p.emotions.find((e) => e.label === label);
        if (hit) points.push({ no: p.no, date: p.date, value: hit.value });
      });
      const now = (current || []).find((e) => e.label === label);
      if (now) points.push({ no: Number(now.no) || 0, date: now.date || '', value: now.value, current: true });
      return { label, points };
    })
    .filter((f) => f.points.length > 1);
}

/**
 * 이미 만든 맥락에 이번 회기의 정서(방금 뽑은 것)를 덧붙입니다.
 * 규칙 엔진이 초안을 만드는 순간에도 '지난주 7 → 이번 5'를 쓸 수 있게.
 */
export function withCurrentEmotions(ctx, emotions, sessionNo = 0, date = '') {
  if (!ctx || !ctx.has) return ctx;
  const current = (emotions || [])
    .map((e) => ({ label: asText(e.label), value: Number(e.intensity) || 0, no: Number(sessionNo) || 0, date }))
    .filter((e) => e.label);
  return { ...ctx, emotionFlow: emotionFlowOf([...ctx.prev].reverse(), current) };
}

/** 카드·화면에 쓰는 한두 줄 — 길게 쓰지 않습니다. */
export function continuityLines(ctx, lang = 'ko') {
  if (!ctx || !ctx.has) return [];
  const ko = lang !== 'ko' ? 'en' : 'ko';
  const nos = ctx.prev.map((p) => p.no);
  const span = nos.length > 1 ? `${nos[nos.length - 1]}–${nos[0]}` : `${nos[0]}`;
  const out = [];
  out.push(ko === 'ko'
    ? `이전 ${ctx.prev.length}회기(${span}회기)에서 이어집니다${ctx.gapDays ? ` · ${ctx.gapDays}일 만` : ''}.`
    : `Continues from ${ctx.prev.length} earlier session${ctx.prev.length > 1 ? 's' : ''} (no. ${span})${ctx.gapDays ? `, ${ctx.gapDays} days later` : ''}.`);
  if (ctx.repeated.length) {
    out.push(ko === 'ko'
      ? `이번에도 나온 주제: ${ctx.repeated.join(' · ')}.`
      : `Themes that returned: ${ctx.repeated.join(' · ')}.`);
  }
  const flow = ctx.emotionFlow
    .map((f) => `${f.label} ${f.points.map((p) => p.value).join('→')}`)
    .slice(0, 2);
  if (flow.length) out.push((ko === 'ko' ? '정서 강도: ' : 'Intensity: ') + flow.join(' · '));
  if (ctx.tasks.length) {
    out.push(ko === 'ko'
      ? `지난 과제: “${ctx.tasks[0].text}”${ctx.tasks.length > 1 ? ` 외 ${ctx.tasks.length - 1}개` : ''}`
      : `Last task: “${ctx.tasks[0].text}”${ctx.tasks.length > 1 ? ` +${ctx.tasks.length - 1}` : ''}`);
  }
  return out;
}

/** AI 프롬프트에 넣는 블록 — 비식별화된 텍스트를 그대로 넘깁니다(호출하는 쪽에서 마스킹). */
export function continuityPrompt(ctx, lang = 'ko') {
  if (!ctx || !ctx.has) return '';
  const ko = lang !== 'ko' ? 'en' : 'ko';
  const out = [];
  out.push(ko === 'ko' ? '이전 회기 맥락(같은 내담자, 저장된 기록):' : 'Previous sessions (same client, stored records):');
  ctx.prev.forEach((p) => {
    const bits = [];
    if (p.headline) bits.push(ko === 'ko' ? `요약: ${p.headline}` : `summary: ${p.headline}`);
    if (p.themes.length) bits.push(ko === 'ko' ? `주제: ${p.themes.join(', ')}` : `themes: ${p.themes.join(', ')}`);
    if (p.tasks.length) bits.push(ko === 'ko' ? `과제: ${p.tasks.join(' / ')}` : `tasks: ${p.tasks.join(' / ')}`);
    if (p.emotions.length) bits.push(ko === 'ko'
      ? `정서: ${p.emotions.map((e) => `${e.label} ${e.value}/10`).join(', ')}`
      : `affect: ${p.emotions.map((e) => `${e.label} ${e.value}/10`).join(', ')}`);
    out.push(`- ${ko === 'ko' ? `${p.no}회기` : `session ${p.no}`} (${p.date}): ${bits.join(' · ') || (ko === 'ko' ? '요약 없음' : 'no summary')}`);
  });
  if (ctx.repeated.length) {
    out.push(ko === 'ko'
      ? `- 이번 축어록에서 다시 나온 주제: ${ctx.repeated.join(', ')}`
      : `- Themes that reappear in this transcript: ${ctx.repeated.join(', ')}`);
  }
  if (ctx.tasks.length) {
    out.push(ko === 'ko'
      ? `- 지난 회기 과제 ${ctx.tasks.length}개: ${ctx.tasks.map((x) => `“${x.text}”`).join(' / ')} — 수행 여부는 축어록에 나온 경우에만 적는다.`
      : `- ${ctx.tasks.length} task(s) from earlier sessions: ${ctx.tasks.map((x) => `“${x.text}”`).join(' / ')} — say whether it was carried out only if the transcript says so.`);
  }
  const flow = ctx.emotionFlow.map((f) => `${f.label} ${f.points.map((p) => p.value).join('→')}`).slice(0, 3);
  if (flow.length) out.push(ko === 'ko' ? `- 정서 강도 흐름: ${flow.join(' · ')}` : `- Affect trajectory: ${flow.join(' · ')}`);
  if (ctx.riskBefore) out.push(ko === 'ko' ? '- 이전 회기에 위험 관련 표현이 있었습니다. 이번 회기의 위험 확인을 비워 두지 마세요.' : '- Earlier sessions contained risk language; do not leave risk unaddressed.');
  out.push(ko === 'ko'
    ? '위 맥락은 참고용이다. 이번 축어록에 없는 사실을 이전 회기에서 가져와 단정하지 말고, 반복·변화는 이번 축어록의 말로 확인되는 만큼만 적는다.'
    : 'Use this for reference only. Do not assert facts from earlier sessions that this transcript does not support; describe repetition or change only as far as this transcript shows it.');
  return out.join('\n');
}

/** 규칙 기반 초안에 넣을 문장 — 사실만, 이번 회기 근거와 붙여서. */
export function continuityNoteLines(ctx, lang = 'ko') {
  const ko = lang !== 'en';
  if (!ctx || !ctx.has) return { observation: '', plan: '', concept: [], question: '' };
  const latest = ctx.prev[0];
  const span = ctx.prev.length > 1 ? (ko ? `지난 ${ctx.prev.length}회기` : `the last ${ctx.prev.length} sessions`) : (ko ? `${latest.no}회기` : `session ${latest.no}`);
  const observation = ctx.repeated.length
    ? (ko
      ? `${span}에서 다룬 ${ctx.repeated.join(' · ')} 주제가 이번 축어록에도 다시 나왔습니다(이전 회기 ${latest.no}회기, ${latest.date}).`
      : `${ctx.repeated.join(' · ')} appeared again in this transcript (first seen in session ${latest.no}, ${latest.date}).`)
    : '';
  const flow = ctx.emotionFlow
    .filter((f) => f.points.length > 1 && f.points.some((p) => p.current))
    .map((f) => {
      const first = f.points[0];
      const last = f.points[f.points.length - 1];
      const dir = last.value > first.value ? (ko ? '올라감' : 'up') : last.value < first.value ? (ko ? '낮아짐' : 'down') : (ko ? '같음' : 'flat');
      return ko ? `${f.label} ${first.value}→${last.value} (${dir})` : `${f.label} ${first.value}→${last.value} (${dir})`;
    });
  const plan = ctx.tasks.length
    ? (ko
      ? `회기 초반에 지난 과제 “${ctx.tasks[0].text}”의 수행 여부와 어려움을 확인한다.`
      : `Early in the session, check whether “${ctx.tasks[0].text}” was carried out and what got in the way.`)
    : (ko
      ? '회기 초반에 지난 회기 이후의 변화(수면·식사·대인 접촉)를 짧게 확인한다.'
      : 'Open with a brief check on sleep, appetite and contact since last time.');
  const concept = [];
  if (ctx.repeated.length) {
    concept.push(ko
      ? `${span}에 이어 같은 주제(${ctx.repeated.join(' · ')})가 반복되었습니다. 회기마다 같은 장면으로 돌아오는지 확인이 필요합니다.`
      : `The same themes (${ctx.repeated.join(' · ')}) returned from ${span}; check whether the same scene keeps recurring.`);
  }
  if (flow.length) concept.push((ko ? '정서 강도: ' : 'Affect: ') + flow.join(' · '));
  if (ctx.tasks.length) concept.push(ko
    ? `이전 회기 과제: “${ctx.tasks[0].text}” — 수행 여부는 축어록에 나온 만큼만 확인되었습니다.`
    : `Earlier task: “${ctx.tasks[0].text}” — completion is known only as far as the transcript shows.`);
  const question = ctx.repeated.length
    ? (ko
      ? `‘${ctx.repeated[0]}’ 주제가 ${ctx.prev.length + 1}회기째 반복되는데, 이번 회기에서 무엇이 달라졌고 무엇이 그대로인가?`
      : `The theme “${ctx.repeated[0]}” has repeated for ${ctx.prev.length + 1} sessions — what changed this time, and what did not?`)
    : '';
  return { observation, plan, concept, question };
}
