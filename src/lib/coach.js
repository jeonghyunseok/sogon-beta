/**
 * 상담 기법 코치 (Skill Coach)
 * ------------------------------------------------------------------
 * 회기의 발화를 읽어 "지금 이 장면에서 써볼 수 있는 기법"을 카드로 제안합니다.
 * 제안은 임상적 판단을 대신하지 않습니다 — 상담자가 고르고, 고친 뒤, 계획에 넣습니다.
 *
 * BYOK 키가 연결되어 있으면 같은 맥락을 LLM에 보내 더 구체적인 제안을 받고
 * (lib/pipeline.js 의 coach), 키가 없으면 이 파일의 상황별 라이브러리로 답합니다.
 */

/* ── 각도(대화형 프롬프트) ─────────────────────────────────── */

export const ANGLES = [
  { id: 'default', ko: '다음 회기에 바로', en: 'Next session' },
  { id: 'defensive', ko: '내담자가 방어적일 때', en: 'When the client is defensive' },
  { id: 'early', ko: '초기 라포 형성 중일 때', en: 'Building early rapport' },
  { id: 'emotion', ko: '정서가 크게 올라올 때', en: 'When affect runs high' },
  { id: 'ending', ko: '종결을 앞뒀을 때', en: 'Approaching termination' },
  { id: 'action', ko: '행동 과제를 줄 때', en: 'Assigning between-session work' },
];

/* ── 정서 어휘 ─────────────────────────────────────────────── */

const EMOTION_WORDS = {
  ko: {
    슬픔: ['슬프', '눈물', '울었', '서러'],
    불안: ['불안', '걱정', '떨', '두근', '긴장'],
    분노: ['화가', '짜증', '분노', '억울', '열받'],
    수치: ['수치', '부끄', '창피', '못난'],
    죄책: ['죄책', '미안', '내 탓', '후회'],
    외로움: ['외로', '혼자', '아무도'],
    두려움: ['두렵', '무섭', '겁'],
    소진: ['지치', '소진', '피곤', '녹초'],
    무기력: ['무기력', '아무것도 못', '의욕'],
  },
  en: {
    sadness: ['sad', 'tear', 'cry', 'grief'],
    anxiety: ['anxious', 'anxiety', 'worry', 'panic', 'shake'],
    anger: ['angry', 'anger', 'furious', 'irritat'],
    shame: ['shame', 'embarrass', 'not good enough', 'stupid'],
    guilt: ['guilt', 'sorry', 'my fault', 'regret'],
    loneliness: ['lonely', 'alone', 'nobody'],
    fear: ['afraid', 'scared', 'fear'],
    depletion: ['exhaust', 'burn', 'tired', 'drained'],
    numbness: ['numb', 'flat', 'nothing left', "can't do anything"],
  },
};

const AVOIDANCE = {
  ko: ['모르겠', '그냥', '글쎄', '별거', '딱히', '잘 모르'],
  en: ["i don't know", 'i guess', 'whatever', 'not sure', 'nothing much'],
};

const COGNITION = {
  ko: ['부족', '못하', '해야', '실패', '완벽', '충분', '잘해야', '안 되면'],
  en: ['not enough', 'should', 'must', 'fail', 'perfect', 'never good', 'have to'],
};

const INTERPERSONAL = {
  ko: ['엄마', '아버지', '부모', '팀장', '상사', '동료', '남편', '아내', '친구', '형', '누나', '오빠'],
  en: ['mother', 'father', 'parent', 'manager', 'boss', 'husband', 'wife', 'partner', 'friend', 'brother', 'sister'],
};

const ENDING = {
  ko: ['종결', '마지막 회기', '마무리', '끝내', '졸업'],
  en: ['terminat', 'last session', 'ending', 'wrap up', 'goodbye'],
};

/** 위험 기록이 '실제 위험'을 말하는지 — '없음/부인/no ideation'은 제외합니다. */
export function riskPositive(risk) {
  const t = String(risk || '');
  if (!t.trim()) return false;
  if (/(없음|부인|없다|negative|no ideation|denies|not present|none reported|사고 없음)/i.test(t)) return false;
  return /(자살|자해|위험|사고|계획|의도|suicid|self-harm|risk|ideation|attempt|plan)/i.test(t);
}

const countWords = (text, words) => words.reduce((n, w) => n + (String(text).toLowerCase().split(w.toLowerCase()).length - 1), 0);

/* ── 회기 맥락 ─────────────────────────────────────────────── */

export function buildContext(session, lang = 'ko') {
  const L = lang === 'en' ? 'en' : 'ko';
  const turns = (session && session.turns) || [];
  const cTurns = turns.filter((t) => t.sp === 'c');
  const kTurns = turns.filter((t) => t.sp === 'k');
  // 화자 분리가 안 된 녹음(받아쓰기만 한 회기)은 전체 발화를 함께 읽습니다 — '내담자 0개' 같은 빈 문장을 만들지 않게.
  const heard = cTurns.length ? cTurns : turns;
  const cText = heard.map((t) => t.text).join(' ');
  const kText = kTurns.map((t) => t.text).join(' ');
  const allText = turns.map((t) => t.text).join(' ');

  const techCounts = {};
  kTurns.forEach((t) => {
    const key = String(t.tech || '').trim();
    if (key) techCounts[key] = (techCounts[key] || 0) + 1;
  });

  const emotions = Object.entries(EMOTION_WORDS[L])
    .map(([key, words]) => ({ key, count: countWords(cText + ' ' + (session?.note?.emotions || []).map((e) => e.label + ' ' + (e.note || '')).join(' '), words) }))
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count);

  const questions = kTurns.filter((t) => /[?？]/.test(t.text) || /(까요|나요|을까|실까|세요\?)/.test(t.text)).length;
  const clientChars = heard.reduce((n, t) => n + (t.text || '').length, 0);
  const kChars = kTurns.reduce((n, t) => n + (t.text || '').length, 0);

  const quote = (pick) => {
    const t = pick;
    if (!t) return '';
    const text = String(t.text || '');
    return text.length > 42 ? text.slice(0, 42) + '…' : text;
  };

  const longestClient = [...heard].sort((a, b) => (b.text || '').length - (a.text || '').length)[0];
  const tears = /눈물|울먹|울었|(cry|tear)/i.test(cText);
  const avoidance = countWords(cText, AVOIDANCE[L]) + heard.filter((t) => (t.text || '').length < 18).length;
  const cognition = countWords(cText, COGNITION[L]);
  const interpersonal = countWords(allText, L === 'ko' ? INTERPERSONAL.ko : INTERPERSONAL.en);

  return {
    lang: L,
    turns,
    cTurns,
    kTurns,
    total: turns.length,
    clientRatio: turns.length ? cTurns.length / turns.length : 0,
    clientChars,
    kChars,
    unlabeled: cTurns.length === 0,
    avgClientLen: heard.length ? Math.round(clientChars / heard.length) : 0,
    questions,
    questionRatio: kTurns.length ? questions / kTurns.length : 0,
    techCounts,
    techniqueCount: Object.values(techCounts).reduce((a, b) => a + b, 0),
    interpretationShare: kTurns.length ? (techCounts[L === 'ko' ? '해석' : 'interpretation'] || 0) / kTurns.length : 0,
    reflectionShare: kTurns.length
      ? ((techCounts[L === 'ko' ? '내용 반영' : 'content reflection'] || 0) + (techCounts[L === 'ko' ? '공감적 반영' : 'empathic reflection'] || 0)) / kTurns.length
      : 0,
    emotions,
    topEmotion: emotions[0],
    tears,
    avoidance,
    cognition,
    interpersonal,
    hasEndingTalk: countWords(allText, ENDING[L]) > 0,
    hasHomework: Object.keys(techCounts).some((k) => /과제|task|homework/i.test(k)),
    sessionNo: Number(session?.sessionNo) || 1,
    quoteLongest: longestClient ? quote(longestClient) : '',
    quoteTear: tears ? quote(heard.find((t) => /눈물|울|(cry|tear)/i.test(t.text)) || {}) : '',
    risk: String(session?.note?.risk || ''),
    summary: String(session?.summary || session?.note?.focus || ''),
  };
}


/* ── 기법 라이브러리 ───────────────────────────────────────── */

const SKILLS = [
  {
    id: 'reflect-deepen',
    name: { ko: '반영적 경청 심화', en: 'Deepening reflective listening' },
    tag: { ko: '반영', en: 'Reflection' },
    fit: ['default', 'early', 'emotion'],
    score: (x) => 3 + (x.reflectionShare < 0.2 ? 3 : 0) + (x.tears ? 2 : 0) + (x.clientRatio > 0.45 ? 1 : 0) + (x.unlabeled ? 2 : 0),
    why: (x) => (x.lang === 'ko'
      ? (x.unlabeled
        ? `화자가 나뉘지 않은 녹음이라 발화 ${x.total}개를 함께 읽었습니다. 가장 긴 발화는 “${x.quoteLongest}”입니다. 받아쓰기만 한 녹음은 정서가 말이 되기 전 장면이 많아, 해석보다 반영이 먼저입니다.`
        : `전체 ${x.total}개 발화 중 내담자 발화가 ${x.cTurns.length}개이고, 가장 긴 발화는 “${x.quoteLongest}”입니다. 아직 정서가 언어가 되기 전이라면, 해석보다 반영이 먼저입니다.${x.reflectionShare < 0.2 ? ' 이 회기에서 반영 태그는 거의 없었습니다.' : ''}`)
      : (x.unlabeled
        ? `Speakers were not separated, so all ${x.total} turns were read together. The longest was “${x.quoteLongest}”. Before interpreting, reflect the feeling that is not yet in words.`
        : `${x.cTurns.length} of ${x.total} turns were the client’s; the longest was “${x.quoteLongest}”. Before interpreting, reflect the feeling that is not yet in words.`)),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'c', text: '그냥… 아무것도 못 하겠어요.' },
          { sp: 'k', text: '아무것도 못 할 만큼 지쳐 있었다는 거군요. 그 “아무것도”가 어떤 느낌인지 조금만 더 들려주시겠어요?' },
          { sp: 'k', text: '그 말을 하실 때 목소리가 낮아지네요. 그 자리에 잠깐 머물러도 괜찮습니다.' },
        ]
      : [
          { sp: 'c', text: 'I just… can\'t do anything.' },
          { sp: 'k', text: 'Nothing left to give — that kind of tired. Tell me a little more about what “nothing” feels like.' },
          { sp: 'k', text: 'Your voice dropped as you said that. We can stay here for a moment.' },
        ]),
    plan: { ko: '반영 → 확인 순서로 3회 이상 멈추기(해석 전에 정서를 먼저 언어화)', en: 'Reflect → check, three times before any interpretation' },
  },
  {
    id: 'immediacy',
    name: { ko: '즉시성 (지금-여기)', en: 'Immediacy (here and now)' },
    tag: { ko: '과정', en: 'Process' },
    fit: ['default', 'emotion', 'defensive'],
    score: (x) => 2 + (x.tears ? 3 : 0) + (x.avoidance >= 3 ? 2 : 0) + (x.avgClientLen < 40 ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? `${x.tears ? '눈물이 올라온 장면이 있고, ' : ''}회피성 반응(“모르겠다”, “그냥”, 짧은 대답)이 ${x.avoidance}회 나타났습니다. 회기 밖 이야기로 넘어가기 전에 지금 두 사람 사이에서 일어나는 일을 말로 붙잡아 볼 수 있습니다.`
      : `${x.tears ? 'There were tears, and ' : ''}avoidant replies (“I don’t know”, “whatever”, short answers) appeared ${x.avoidance} times. Naming what is happening between you two now keeps the work in the room.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '지금 이 이야기를 꺼내면서 표정이 조금 굳는 것 같아요. 제가 잘못 짚은 걸까요, 아니면 지금 이 순간이 불편하신 걸까요?' },
          { sp: 'k', text: '선생님이 “그냥”이라고 말할 때, 저는 조금 거리를 두시는 것처럼 느껴져요. 제가 그렇게 느끼는 게 맞을까요?' },
        ]
      : [
          { sp: 'k', text: 'As you said that, your face tightened. Did I get something wrong, or is this moment uncomfortable?' },
          { sp: 'k', text: 'When you say “whatever,” I notice I feel a step of distance. Is that right?' },
        ]),
    plan: { ko: '지금-여기에서 관찰한 것 1가지 말하고 확인 질문으로 닫기', en: 'Name one here-and-now observation, then ask a checking question' },
  },
  {
    id: 'silence',
    name: { ko: '침묵 허용', en: 'Holding silence' },
    tag: { ko: '과정', en: 'Process' },
    fit: ['default', 'emotion', 'defensive', 'early'],
    score: (x) => (x.unlabeled ? 0 : 1 + (x.questions > 6 ? 3 : 0) + (x.avoidance >= 2 ? 2 : 0) + (x.tears ? 2 : 0)),
    why: (x) => (x.lang === 'ko'
      ? (x.unlabeled
        ? `화자가 나뉘지 않아 질문 비율은 셀 수 없습니다. 축어록에서 화자를 지정하면 이 카드가 더 정확해집니다.`
        : `상담자 발화 ${x.kTurns.length}개 중 질문이 ${x.questions}개입니다(${Math.round(x.questionRatio * 100)}%). 질문이 이어지면 내담자가 자기 속도를 잃습니다. 5~8초를 세고 기다리는 것만으로도 다음 문장이 달라집니다.`)
      : `${x.questions} of your ${x.kTurns.length} turns were questions (${Math.round(x.questionRatio * 100)}%). A stream of questions takes the client out of their own pace; waiting 5–8 seconds changes the next sentence.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '(질문하지 않고 6초쯤 기다린다)' },
          { sp: 'k', text: '천천히 하셔도 괜찮습니다. 여기서 서두를 이유는 없어요.' },
          { sp: 'k', text: '방금 그 말 끝에 뭔가 남아 있는 것 같아서, 조금 더 기다려 봤습니다.' },
        ]
      : [
          { sp: 'k', text: '(Wait about six seconds without a question.)' },
          { sp: 'k', text: 'Take your time. There is no rush here.' },
          { sp: 'k', text: 'Something seemed to stay at the end of that sentence, so I waited.' },
        ]),
    plan: { ko: '회기 중 질문 뒤 5초 침묵을 의도적으로 3번 사용', en: 'Use a deliberate 5-second pause after three questions' },
  },
  {
    id: 'exception',
    name: { ko: '예외 질문 (해결중심)', en: 'Exception questions (solution-focused)' },
    tag: { ko: '질문', en: 'Questioning' },
    fit: ['default', 'defensive', 'action'],
    score: (x) => 2 + (x.topEmotion && x.topEmotion.count > 3 ? 2 : 0) + (x.techCounts['해석'] ? -1 : 1) + (x.avoidance >= 2 ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? `문제 서술이 길고(“${x.quoteLongest}”), 문제가 없는 순간에 대한 언어는 아직 적습니다. 예외를 찾으면 내담자가 이미 가진 조절 전략이 드러납니다.`
      : `The problem talk is long (“${x.quoteLongest}”) and there is little language for the moments it is absent. Exceptions surface coping the client already owns.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '지난 한 달 중에 “여기까지 하면 되겠다” 싶었던 순간이 한 번이라도 있었을까요? 아주 작은 순간이어도 좋습니다.' },
          { sp: 'k', text: '그날은 무엇이 달랐을까요? 그때의 나를 어떻게 만들어 냈는지 궁금해요.' },
        ]
      : [
          { sp: 'k', text: 'In the last month, was there even one moment when you felt “this is enough”? Small counts.' },
          { sp: 'k', text: 'What was different that day? I am curious how you made that possible.' },
        ]),
    plan: { ko: '예외 장면 2개를 구체화해 “이미 쓰고 있는 전략”으로 이름 붙이기', en: 'Flesh out two exceptions and name them as strategies already in use' },
  },
  {
    id: 'cognitive-restructure',
    name: { ko: '인지적 재구조화', en: 'Cognitive restructuring' },
    tag: { ko: '인지', en: 'Cognitive' },
    fit: ['default', 'action'],
    score: (x) => 1 + Math.min(4, x.cognition) + (x.hasHomework ? 2 : 0),
    why: (x) => (x.lang === 'ko'
      ? `자기평가 문장(“부족”, “해야”, “못하”)이 ${x.cognition}회 나옵니다. 판단을 반박하기보다, 그 문장을 종이 위에 올려 증거를 나란히 놓는 편이 안전합니다.`
      : `Self-evaluative language (“not enough”, “should”, “fail”) appeared ${x.cognition} times. Rather than arguing with it, put the thought on paper and weigh the evidence side by side.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '그 순간 머릿속에 지나간 문장을 그대로 적으면 어떤 문장일까요? “나는 ___이다” 형태로요.' },
          { sp: 'k', text: '그 문장이 사실이라는 증거와, 사실이 아닐 수도 있다는 증거를 나란히 놓으면 어떻게 될까요?' },
          { sp: 'k', text: '그 문장을 가장 친한 친구가 말했다면, 뭐라고 답해 주시겠어요?' },
        ]
      : [
          { sp: 'k', text: 'What was the exact sentence in your head? Try “I am ___”.' },
          { sp: 'k', text: 'What is the evidence for it, and what is the evidence it might not be true?' },
          { sp: 'k', text: 'If your closest friend said that sentence, what would you answer?' },
        ]),
    plan: { ko: '자동적 사고 1개를 골라 증거표(찬성/반대)를 함께 작성', en: 'Pick one automatic thought and build a for/against evidence table together' },
  },
  {
    id: 'scaling',
    name: { ko: '스케일링 질문', en: 'Scaling question' },
    tag: { ko: '질문', en: 'Questioning' },
    fit: ['default', 'action', 'defensive'],
    score: (x) => 1 + (x.topEmotion && x.topEmotion.count > 2 ? 1 : 0) + (x.questionRatio < 0.25 ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? `정서가 “${x.topEmotion ? x.topEmotion.key : '혼합'}” 쪽으로 쏠려 있고, 변화의 정도를 말로 하기 어려운 상태로 보입니다. 0~10 숫자는 막연한 상태를 다룰 수 있는 크기로 줄여 줍니다.`
      : `Affect clusters around “${x.topEmotion ? x.topEmotion.key : 'mixed'}” and change is hard to put into words. A 0–10 number reduces a vague state to something workable.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '오늘 기분을 0에서 10으로 말한다면 몇일까요? 0은 가장 힘든 날, 10은 괜찮은 날입니다.' },
          { sp: 'k', text: '그 숫자가 1점 올라가려면 이번 주에 무엇이 달라져야 할까요?' },
        ]
      : [
          { sp: 'k', text: 'Where would today sit from 0 to 10 — 0 the hardest day, 10 a good day?' },
          { sp: 'k', text: 'What would move it up by one point this week?' },
        ]),
    plan: { ko: '회기 시작·끝에 같은 척도로 2회 측정해 변화를 함께 확인', en: 'Measure on the same scale at the start and end of the session' },
  },
  {
    id: 'pattern-naming',
    name: { ko: '패턴 명명 · 원가족 연결', en: 'Naming the pattern (family of origin)' },
    tag: { ko: '통찰', en: 'Insight' },
    fit: ['default', 'ending'],
    score: (x) => 1 + Math.min(3, x.interpersonal) + (x.interpretationShare > 0.15 ? 2 : 0),
    why: (x) => (x.lang === 'ko'
      ? `가족·직장 인물이 ${x.interpersonal}회 등장합니다. 지금의 관계 패턴을 과거 장면과 겹쳐 이름 붙이면, 내담자가 자기 반응을 “성격”이 아니라 “배운 것”으로 볼 수 있습니다.`
      : `Family and workplace figures appeared ${x.interpersonal} times. Naming the current pattern against an earlier scene lets the client see the reaction as learned rather than as character.`),
    examples: (L) => (L === 'ko'
      ? [ { sp: 'k', text: '어릴 때 그 자리와, 지금 회사에서의 자리가 같은 모양으로 느껴져요. 두 장면이 겹쳐 보이시나요?' },
          { sp: 'k', text: '그때 배운 규칙이 지금도 작동한다면, 어떤 문장일까요? “나는 ___해야 한다” 같은 문장으로요.' } ]
      : [ { sp: 'k', text: 'The childhood position and the position at work feel shaped the same way. Do the two scenes overlap for you?' },
          { sp: 'k', text: 'If the rule you learned then still runs now, what is the sentence? Something like “I must ___.”' } ]),
    plan: { ko: '패턴에 이름을 붙여 내담자가 직접 말하게 하고, 그 이름을 회기 내내 재사용', en: 'Let the client name the pattern and reuse that name through the session' },
  },
  {
    id: 'grounding',
    name: { ko: '정서 조절 · 그라운딩', en: 'Affect regulation · grounding' },
    tag: { ko: '조절', en: 'Regulation' },
    fit: ['emotion', 'default'],
    score: (x) => (x.tears ? 4 : 0) + (x.topEmotion && x.topEmotion.count > 3 ? 2 : 0),
    why: (x) => (x.lang === 'ko'
      ? `정서가 크게 올라온 장면(눈물·호소)이 있고, 그 상태에서는 해석이 잘 들어가지 않습니다. 몸을 먼저 조절한 뒤 같은 장면으로 돌아오는 편이 안전합니다.`
      : `There is a high-affect moment (tears, distress) and interpretation rarely lands in that state. Regulate the body first, then return to the same scene.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '지금 호흡이 조금 짧아진 것 같아요. 발바닥이 바닥에 닿는 느낌에 잠깐 주의를 두고, 숨을 세 번만 같이 쉬어 볼까요?' },
          { sp: 'k', text: '지금 이 방에서 눈에 들어오는 것 세 가지를 말해 주시겠어요?' },
        ]
      : [
          { sp: 'k', text: 'Your breathing got shorter. Let’s put attention on your feet for a moment and take three breaths together.' },
          { sp: 'k', text: 'Can you name three things you can see in this room right now?' },
        ]),
    plan: { ko: '그라운딩 3분 → 같은 장면으로 복귀 → 정서 이름 붙이기', en: 'Three minutes of grounding, return to the scene, then name the affect' },
  },
  {
    id: 'mi-change',
    name: { ko: '동기강화 (양가감정 다루기)', en: 'Motivational interviewing (ambivalence)' },
    tag: { ko: '변화', en: 'Change' },
    fit: ['defensive', 'default', 'action'],
    score: (x) => (x.avoidance >= 3 ? 3 : 0) + (x.cognition > 1 ? 1 : 0) + (x.hasEndingTalk ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? `“바꿔야 한다”와 “지금 그대로”가 함께 있는 상태로 보입니다(회피·머뭇거림 ${x.avoidance}회). 설득하면 저항이 커지고, 양쪽 마음을 다 인정하면 변화 대화가 나옵니다.`
      : `Both “I should change” and “leave it as is” seem present (hedging ${x.avoidance} times). Persuasion raises resistance; honoring both sides invites change talk.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '바꾸고 싶은 마음과, 지금 그대로 두고 싶은 마음이 둘 다 있는 것 같아요. 두 마음을 다 들려주시겠어요?' },
          { sp: 'k', text: '그대로 두면 좋은 점은 무엇이고, 바뀌면 좋은 점은 무엇일까요?' },
        ]
      : [
          { sp: 'k', text: 'Part of you wants to change, and part of you wants to leave it. Can we hear both?' },
          { sp: 'k', text: 'What is good about staying the same, and what would be good about changing?' },
        ]),
    plan: { ko: '양가감정을 양쪽 다 적고, 내담자가 말한 변화 이유를 그대로 되돌려 주기', en: 'Write both sides down and reflect the client’s own reasons for change' },
  },
  {
    id: 'safety-plan',
    name: { ko: '안전 계획 수립', en: 'Building a safety plan' },
    tag: { ko: '안전', en: 'Safety' },
    fit: ['emotion', 'default', 'ending'],
    score: (x) => (riskPositive(x.risk) ? 5 : 0) + (x.tears ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? (riskPositive(x.risk)
        ? `위험 신호 점검에 “${x.risk.slice(0, 70)}”이라고 적혀 있습니다. 구체적 안전 계획(연락처·수단 제한·응급 의뢰)을 문서로 남겨야 합니다.`
        : `위험 기록이 “${x.risk.slice(0, 50) || '비어 있음'}”입니다. 위험이 없다는 판단도 근거와 함께 남겨야 하고, 다음 회기에 다시 확인할 항목으로 계획에 넣어 두세요.`)
      : (riskPositive(x.risk)
        ? `The risk section reads “${x.risk.slice(0, 70)}”. Put a concrete safety plan (contacts, means restriction, emergency referral) in writing.`
        : `The risk note reads “${x.risk.slice(0, 50) || 'empty'}”. A negative finding still needs its evidence; add a re-check to the next-session plan.`)),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '지금 그 생각이 올라올 때, 누구에게 먼저 연락할 수 있을까요? 그 사람에게는 뭐라고 말하면 좋을까요?' },
          { sp: 'k', text: '응급실에 가야 하는 순간을 어떻게 알아챌지 함께 정해 둘까요? 연락처를 지금 적어 둘게요.' },
        ]
      : [
          { sp: 'k', text: 'When that thought comes, who could you call first? What would you say to them?' },
          { sp: 'k', text: 'Let’s define together the moment that means going to the emergency room. I’ll write the number down now.' },
        ]),
    plan: { ko: '안전 계획서(연락처·응급실·수단 제한)를 함께 작성하고 사본을 내담자에게', en: 'Write a safety plan together (contacts, ER, means restriction) and give the client a copy' },
  },
  {
    id: 'task-design',
    name: { ko: '행동 과제 설계', en: 'Designing between-session work' },
    tag: { ko: '과제', en: 'Homework' },
    fit: ['action', 'default', 'ending'],
    score: (x) => (x.hasHomework ? 3 : 1) + (x.cognition > 0 ? 1 : 0),
    why: (x) => (x.lang === 'ko'
      ? `${x.hasHomework ? '이미 과제를 주셨습니다. ' : '아직 회기 사이 작업이 없습니다. '}과제는 “많이”보다 “작고 구체적으로, 실패해도 배울 수 있게” 설계할 때 수행률이 올라갑니다.`
      : `${x.hasHomework ? 'Homework was already assigned. ' : 'No between-session task yet. '}Tasks are done more often when they are small, specific, and informative even when missed.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '이번 주에는 기록을 많이 하지 마세요. 그 문장이 올라온 순간에 한 줄만 남겨 보시겠어요?' },
          { sp: 'k', text: '해 보시고 안 되면, 안 된 이유를 다음 회기 첫 5분에 같이 보면 됩니다.' },
        ]
      : [
          { sp: 'k', text: 'Don’t write a lot this week. One line, at the moment the thought shows up.' },
          { sp: 'k', text: 'If it doesn’t happen, we’ll spend the first five minutes on why — that is data too.' },
        ]),
    plan: { ko: '과제 1개·1줄·실패해도 정보가 되는 형태로 정하고, 다음 회기 첫 5분에 검토', en: 'One task, one line, informative if missed; review in the first five minutes' },
  },
  {
    id: 'termination',
    name: { ko: '종결 다루기', en: 'Working with termination' },
    tag: { ko: '종결', en: 'Ending' },
    fit: ['ending', 'default'],
    score: (x) => (x.hasEndingTalk ? 5 : 0) + (x.sessionNo >= 7 ? 2 : 0),
    why: (x) => (x.lang === 'ko'
      ? `${x.sessionNo}회기입니다${x.hasEndingTalk ? ', 회기 안에서 종결·마무리 이야기가 나왔습니다' : ''}. 종결은 “끝”이 아니라 배운 것을 내담자 것으로 만드는 단계입니다. 남은 회기 수를 명확히 하고, 재발 시 대응을 함께 설계하세요.`
      : `This is session ${x.sessionNo}${x.hasEndingTalk ? ' and ending language appeared in the session' : ''}. Termination is where what was learned becomes the client’s own: name the remaining sessions and plan for relapse together.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '남은 네 번을 어떻게 쓰고 싶으신가요? 가장 해 보고 싶은 것이 있다면요?' },
          { sp: 'k', text: '6개월 뒤, 이 문제가 다시 올라온다면 그때는 어떻게 다르게 대응하고 싶으세요?' },
        ]
      : [
          { sp: 'k', text: 'How do you want to use the remaining four sessions? What matters most to try?' },
          { sp: 'k', text: 'If this comes back in six months, how would you like to respond differently?' },
        ]),
    plan: { ko: '남은 회기 계획·재발 신호·종결 후 연락 기준을 문서로 합의', en: 'Agree the remaining sessions, relapse signs and post-ending contact in writing' },
  },
  {
    id: 'question-balance',
    name: { ko: '질문 비율 조정 · 구조화', en: 'Rebalancing questions and structure' },
    tag: { ko: '구조', en: 'Structure' },
    fit: ['early', 'default', 'defensive'],
    score: (x) => (x.unlabeled ? 0 : (x.questionRatio > 0.4 ? 4 : 0) + (x.sessionNo <= 2 ? 2 : 0)),
    why: (x) => (x.lang === 'ko'
      ? (x.unlabeled
        ? `화자가 나뉘지 않아 질문 비율은 셀 수 없습니다. 축어록에서 화자를 지정하면 이 카드가 더 정확해집니다.`
        : `상담자 발화 중 질문이 ${Math.round(x.questionRatio * 100)}%입니다. 초기에는 구조가 필요하지만, 질문이 많으면 면담이 “취조”처럼 느껴질 수 있습니다. 질문 하나를 반영 하나로 바꾸는 것부터 시작해 보세요.`)
      : `${Math.round(x.questionRatio * 100)}% of your turns were questions. Early sessions need structure, but too many questions can feel like an interview. Start by trading one question for one reflection.`),
    examples: (L) => (L === 'ko'
      ? [
          { sp: 'k', text: '오늘 50분은 이렇게 써 보려고 합니다. 처음 10분은 지난주 이야기, 그다음은 가장 급한 것 하나, 마지막 5분은 정리입니다. 괜찮으실까요?' },
          { sp: 'k', text: '(질문 대신) 그 한 주가 길었던 것 같아요. 어디부터 꺼내고 싶으세요?' },
        ]
      : [
          { sp: 'k', text: 'Here’s how I’d like to use the 50 minutes: ten on the week, most of it on the one thing that matters most, five to close. Does that work?' },
          { sp: 'k', text: '(Instead of a question) That sounds like a long week. Where would you like to start?' },
        ]),
    plan: { ko: '회기 초반 구조화 1회 + 질문을 반영으로 바꾸기 3회 연습', en: 'One structuring statement at the start, and practise turning three questions into reflections' },
  },
];

/* ── 제안 엔진 ─────────────────────────────────────────────── */

function toCard(skill, ctx, angle) {
  const L = ctx.lang;
  const fitBoost = skill.fit.includes(angle) ? 2 : 0;
  return {
    id: skill.id,
    name: skill.name[L],
    tag: skill.tag[L],
    why: skill.why(ctx),
    examples: skill.examples(L),
    plan: skill.plan[L],
    score: skill.score(ctx) + fitBoost,
    fit: skill.fit,
  };
}

/**
 * @param {object} session
 * @param {'ko'|'en'} lang
 * @param {{angle?:string, exclude?:string[], limit?:number}} opts
 */
export function suggest(session, lang = 'ko', opts = {}) {
  const ctx = buildContext(session, lang);
  const angle = opts.angle || 'default';
  const exclude = new Set(opts.exclude || []);
  const limit = opts.limit || 3;
  const cards = SKILLS.map((s) => toCard(s, ctx, angle))
    .filter((c) => {
      if (exclude.has(c.id)) return false;
      // 각도를 고르면 그 각도에 맞는 기법을 먼저 보여 주되, 점수 0짜리는 빼지 않습니다.
      return true;
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));

  const picked = cards.slice(0, limit);
  // 각도에 맞는 기법이 하나도 없으면 기본 상위로 채웁니다.
  return { cards: picked, ctx };
}

export function angleLabel(id, lang) {
  const a = ANGLES.find((x) => x.id === id);
  return a ? a[lang === 'en' ? 'en' : 'ko'] : '';
}

/** 대화형 프롬프트(자유 입력)에서 각도를 추정합니다. */
export function angleFromText(text, lang = 'ko') {
  const t = String(text || '').toLowerCase();
  const hit = (words) => words.some((w) => t.includes(w));
  if (hit(['방어', '거부', '저항', '말을 안', 'defens', 'resist', 'shut down'])) return 'defensive';
  if (hit(['라포', '초기', '첫 회기', '첫회기', 'rapport', 'first session', 'early'])) return 'early';
  if (hit(['종결', '마무리', '끝', 'terminat', 'ending', 'last session'])) return 'ending';
  if (hit(['과제', '숙제', '행동', 'homework', 'task', 'between sessions'])) return 'action';
  if (hit(['울', '정서', '불안', '패닉', '무너', 'cry', 'affect', 'panic', 'overwhelm'])) return 'emotion';
  return 'default';
}

export const SKILL_COUNT = SKILLS.length;
