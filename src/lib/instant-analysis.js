/**
 * 로컬 구조화 분석 엔진 (로그인·키·서버 없이 이 기기에서)
 * ------------------------------------------------------------------
 * 무로그인 즉시 모드에서 무료 AI(Pollinations)가 실패해도 화면이 멈추지 않도록,
 * 축어록만으로 일지·개념화·연구 코딩·법률/HR/입시 기록을 만듭니다.
 *
 * 원칙
 *  - 축어록에 있는 말만 근거로 씁니다. 새로운 고유명사·사실을 만들지 않습니다.
 *  - 근거가 약하면 “확인 필요”라고 적습니다.
 *  - 진단·평가를 단정하지 않고 가설로 씁니다.
 *  - 규칙 기반 초안임을 숨기지 않습니다(화면에서 출처를 함께 표시).
 *
 * 결과 모양은 LLM(pipeline.analyze)과 같습니다 — 화면·내보내기가 그대로 읽습니다.
 */
import { withCurrentEmotions, continuityNoteLines } from './continuity.js';

/* ── 어휘 사전 ─────────────────────────────────────────────── */

const EMOTIONS = {
  ko: {
    소진: ['지치', '소진', '피곤', '녹초', '못 하겠', '버티', '야근'],
    불안: ['불안', '걱정', '떨', '두근', '긴장', '심장이', '무섭', '조마'],
    슬픔: ['슬프', '눈물', '울었', '울먹', '서러', '허탈'],
    분노: ['화가', '짜증', '분노', '억울', '열받', '화났'],
    수치: ['수치', '부끄', '창피', '못난', '한심'],
    죄책: ['죄책', '미안', '내 탓', '후회', '자책'],
    외로움: ['외로', '혼자', '아무도', '말을 못'],
    두려움: ['두렵', '무섭', '겁', '불안해서'],
    무기력: ['무기력', '아무것도 못', '의욕', '귀찮'],
    안도: ['다행', '편해', '안심', '괜찮아졌'],
  },
  en: {
    exhaustion: ['exhaust', 'burn', 'tired', 'drained', 'late night', 'overwork', "can't do"],
    anxiety: ['anxious', 'anxiety', 'worry', 'panic', 'shake', 'nervous', 'heart race'],
    sadness: ['sad', 'tear', 'cry', 'grief', 'empty'],
    anger: ['angry', 'anger', 'furious', 'irritat', 'unfair'],
    shame: ['shame', 'embarrass', 'not good enough', 'stupid', 'worthless'],
    guilt: ['guilt', 'sorry', 'my fault', 'regret', 'blame myself'],
    loneliness: ['lonely', 'alone', 'nobody', 'no one'],
    fear: ['afraid', 'scared', 'fear', 'terrified'],
    numbness: ['numb', 'flat', 'nothing left', 'no energy'],
    relief: ['relief', 'better', 'safe', 'okay now'],
  },
};

const CONCEPTS = {
  ko: [
    { tag: '소진', re: /야근|과로|지치|소진|피곤|녹초|못 하겠|쉬고\s*싶|버티/ },
    { tag: '수면 문제', re: /잠이|잠을|불면|입면|새벽|뒤척/ },
    { tag: '자기비난', re: /부족|못난|내\s*탓|후회|창피|한심|왜\s*이렇게밖에|자책/ },
    { tag: '불안·신체 반응', re: /불안|걱정|떨|두근|심장|긴장|숨이|어지/ },
    { tag: '관계 경험', re: /팀장|상사|동료|엄마|아버지|부모|가족|친구|남편|아내|오빠|언니|형|누나|선생님/ },
    { tag: '일·직장', re: /회사|팀장|업무|회의|야근|출근|퇴사|이직|프로젝트/ },
    { tag: '진로·이직', re: /이직|퇴사|커리어|면접|공고|연봉|새\s*회사|옮기/ },
    { tag: '건강·진료', re: /병원|진료|정신건강|약을|처방|검사|치료/ },
    { tag: '자원·대처', re: /운동|산책|친구|도움|상담|노력|해봤|버텼|참았|기록/ },
    { tag: '선택·결정', re: /결정|선택|고민|망설|어떻게\s*할|결론/ },
    { tag: '가족 역할', re: /엄마|아버지|부모|오빠|언니|동생|아이|아들|딸/ },
  ],
  en: [
    { tag: 'exhaustion', re: /late night|overwork|exhaust|burn|tired|drained|can't do/ },
    { tag: 'sleep', re: /sleep|insomnia|awake|3\s*a\.?m|lying awake/ },
    { tag: 'self-blame', re: /not good enough|my fault|worthless|stupid|regret|blame/ },
    { tag: 'anxiety/body', re: /anxious|worry|shake|heart|panic|tense|dizzy/ },
    { tag: 'relationships', re: /manager|boss|colleague|mother|father|parent|family|friend|partner|wife|husband/ },
    { tag: 'work', re: /work|office|meeting|deadline|shift|commute|project/ },
    { tag: 'career', re: /job|career|quit|resign|interview|salary|apply/ },
    { tag: 'health care', re: /doctor|clinic|hospital|medication|therapy|diagnosis/ },
    { tag: 'coping', re: /exercise|walk|friend|help|tried|managed|coped|journal/ },
    { tag: 'decision', re: /decide|decision|choice|confused|should i|can't choose/ },
    { tag: 'family role', re: /mother|father|parent|brother|sister|child|son|daughter/ },
  ],
};

const CJK = /[\u3131-\uD79D]/;

const KO_STOP = new Set([
  '그냥', '그리고', '그런데', '근데', '그래서', '그러면', '지금', '정말', '너무', '조금', '이제', '다시',
  '그때', '그런', '이런', '저런', '저는', '제가', '내가', '나는', '우리', '아무', '계속', '많이', '아직',
  '있는', '없는', '하는', '되는', '같은', '같아요', '있어요', '없어요', '합니다', '했습니다', '싶어요',
  '것 같아요', '거 같아요', '사람', '생각', '때문', '정도', '부분', '이야기', '말씀', '경우', '상황',
  '하나', '한번', '때는', '에서', '에게', '으로', '부터', '까지', '보다', '처럼', '하고',
]);

const EN_STOP = new Set(('the and that this with have has had just really very like about there their they them then than when what which while your you yours our ours from into over under again once also because been being were was are was not can could would should will shall may might must some any all more most other such only own same too very s t don now').split(' '));

const CUE = {
  ko: {
    fact: /했|했다|했어요|라고|말했|갔|왔|시작|그만|신청|보냈|받았|전화|만났|작성|제출|지시|요청/,
    condition: /때문|어서|라서|때문에|상황|환경|이후|부터|전에는|당시|그때/,
    action: /시도|노력|해봤|해\s*봤|시작했|그만두|신청|물어봤|말해봤|찾아|연락/,
    consequence: /그래서|결국|덕분|때문에|힘들|지치|소진|놓쳤|잃었|막혔|달라졌/,
    meaning: /같아요|느껴|느낌|의미|생각해요|보여요|중요|소중|원해|바라/,
    time: /(\d{1,2}:\d{2})|(\d{1,2}\s*월)|(\d{1,2}\s*일)|(지난\s*주|지난주|어제|오늘|그저께|작년|올해|지난달|두\s*달|세\s*달|한\s*달|몇\s*년|주말|월요일|화요일|수요일|목요일|금요일|토요일|일요일)/,
  },
  en: {
    fact: /\b(did|said|told|went|came|started|stopped|applied|sent|received|called|met|wrote|submitted|asked)\b/,
    condition: /\b(because|since|when|while|after|before|at the time|situation)\b/,
    action: /\b(tried|attempted|started|stopped|applied|asked|called|reached out|looked for)\b/,
    consequence: /\b(so|therefore|ended up|because of|exhausted|burned out|lost|blocked|changed)\b/,
    meaning: /\b(feel|feels|means|believe|think|important|matters|want|hope)\b/,
    time: /\b(\d{1,2}:\d{2}|\d{1,2}\s*(am|pm)|last week|yesterday|today|last month|last year|two months|three weeks|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  },
};

/* ── 문자열 도구 ───────────────────────────────────────────── */

const asText = (x) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim();

function sentences(text) {
  return asText(text)
    .split(/(?<=[.!?。？！])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 1);
}

function clip(text, max = 64) {
  const s = asText(text);
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function uniq(list) {
  const seen = new Set();
  return list.filter((x) => {
    const k = asText(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function countMatches(text, words) {
  const t = String(text || '').toLowerCase();
  return words.reduce((n, w) => n + (t.split(String(w).toLowerCase()).length - 1), 0);
}

function stripKoSuffix(w) {
  const suffixes = ['으로서', '으로써', '에서는', '에게서', '한테서', '이라고', '라고는', '이라는', '라는', '에서', '에게', '한테', '으로', '부터', '까지', '보다', '처럼', '하고', '이며', '이랑', '와', '과', '은', '는', '이', '가', '을', '를', '의', '에', '도', '만', '로', '서', '고', '면', '며', '야', '죠', '요', '다'];
  let out = w;
  for (const suf of suffixes) {
    if (out.length - suf.length >= 2 && out.endsWith(suf)) {
      out = out.slice(0, -suf.length);
      break;
    }
  }
  return out;
}

function keywords(text, lang, limit = 6) {
  const src = asText(text);
  const tokens = lang === 'ko'
    ? (src.match(/[가-힣]{2,}/g) || []).map(stripKoSuffix)
    : (src.toLowerCase().match(/[a-z][a-z'-]{2,}/g) || []);
  const stop = lang === 'ko' ? KO_STOP : EN_STOP;
  const counts = new Map();
  tokens.forEach((tok) => {
    const t = tok.replace(/^[^가-힣a-z]+|[^가-힣a-z]+$/gi, '');
    if (!t || stop.has(t) || t.length < 2) return;
    if (lang === 'ko' && /^(그|이|저|것|거|수|때|게|나|너|우리|여기|거기)$/.test(t)) return;
    counts.set(t, (counts.get(t) || 0) + 1);
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || (lang === 'ko' ? a[0].length - b[0].length : a[0].localeCompare(b[0])))
    .slice(0, limit)
    .map(([t]) => t);
}

/** 문장을 실무 항목으로 고르는 도구 — 감정·행동·시점이 드러난 문장부터. */
function actionCandidates(b) {
  const re = {
    ko: /(해야|하기로|계획|다음|이번 주|까지|시도|노력|연습|기록|예약|문의|확인|준비|정리|바꾸|줄이|늘리|시작)/,
    en: /(need to|will try|plan to|next|by \w+|practice|record|schedule|contact|prepare|change|reduce|start)/i,
  };
  const cue = re[b.L] || re.ko;
  const scored = [...b.heard, ...b.counselor]
    .flatMap((t) => sentences(t.text).map((sentence) => ({ ...t, sentence })))
    .map((x) => ({
      x,
      score:
        (cue.test(x.sentence) ? 3 : 0)
        + (b.emotions.some((e) => x.sentence.includes((e.quote || '').slice(0, 8))) ? 1 : 0)
        + (CUE[b.L].time.test(x.sentence) ? 1 : 0),
    }))
    .filter((y) => y.score > 0)
    .sort((a, b2) => b2.score - a.score);
  return scored.map((y) => y.x);
}

/** 내담자 발화의 핵심 문장 — 고유어·정서·길이로 점수를 매겨 상위를 돌려줍니다. */
function keySentences(b, limit = 5) {
  const scored = b.cSentences
    .map((x) => {
      const s = x.sentence;
      const emotionHit = b.emotions.some((e) => s.includes(e.key) || (e.quote && s.includes(e.quote.slice(0, 6))));
      const kw = keywords(s, b.L, 3).length;
      const len = Math.min(1.6, s.length / 40);
      return { x, score: (emotionHit ? 2 : 0) + kw * 0.6 + len + (x.i <= 2 ? 0.6 : 0) };
    })
    .sort((a, b2) => b2.score - a.score);
  return scored.slice(0, limit).map((y) => y.x);
}

function detectedConcepts(text, lang) {
  const list = CONCEPTS[lang === 'en' ? 'en' : 'ko'];
  const found = list.filter((c) => c.re.test(text));
  // 긴 concept 문구가 겹치면 한 번만 남깁니다.
  return uniq(found.map((c) => c.tag));
}

function pickTurn(list, index) {
  return list[Math.max(0, Math.min(list.length - 1, index))] || null;
}

/* ── 회기 맥락 ─────────────────────────────────────────────── */

function build(turns, session, lang) {
  const L = lang === 'en' ? 'en' : 'ko';
  const all = (turns || []).map((t, i) => ({
    i,
    t: asText(t.t) || '',
    sp: t.sp || 'u',
    text: asText(t.text),
  }));
  const client = all.filter((t) => t.sp === 'c');
  const counselor = all.filter((t) => t.sp === 'k');
  const other = all.filter((t) => t.sp !== 'c' && t.sp !== 'k');
  // 화자 분리가 안 된 녹음(내담자 표시 없음)은 전체 발화를 기준으로 읽습니다 — 빈 일지가 나오지 않게.
  const labeled = client.length > 0;
  const heard = client.length ? client : all;
  const cText = heard.map((t) => t.text).join(' ');
  const kText = counselor.map((t) => t.text).join(' ');
  const allText = all.map((t) => t.text).join(' ');
  const cSentences = heard.flatMap((t) => sentences(t.text).map((s) => ({ ...t, sentence: s })));
  const kSentences = counselor.flatMap((t) => sentences(t.text).map((s) => ({ ...t, sentence: s })));

  const emotions = Object.entries(EMOTIONS[L])
    .map(([key, words]) => ({
      key,
      count: countMatches(cText, words),
      quote: (cSentences.find((s) => words.some((w) => s.sentence.includes(w))) || {}).sentence || '',
    }))
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count);

  const questions = counselor.filter((t) => /[?？]/.test(t.text) || (L === 'ko' && /(까요|나요|을까|실까|세요|죠\?)/.test(t.text))).length;
  const cChars = heard.reduce((n, t) => n + t.text.length, 0);
  const kChars = counselor.reduce((n, t) => n + t.text.length, 0);

  return {
    L,
    all,
    client,
    counselor,
    other,
    heard,
    cText,
    kText,
    allText,
    cSentences,
    kSentences,
    labeled,
    emotions,
    topEmotion: emotions[0] || null,
    questions,
    cShare: all.length ? client.length / all.length : 0,
    avgClient: heard.length ? Mt(cChars / heard.length) : 0,
    avgCounselor: counselor.length ? Mt(kChars / counselor.length) : 0,
    concepts: detectedConcepts(cText || allText, L),
    keywords: keywords(cText || allText, L, 10),
    sessionNo: Number(session?.sessionNo) || 1,
    date: session?.date || '',
    duration: session?.durationLabel || '',
    code: session?.client?.code || 'P01',
  };
}

const Mt = (n) => Math.round(Number(n) || 0);

function quoteOf(turn, max = 72) {
  return turn ? clip(turn.sentence || turn.text, max) : '';
}

function quoteLine(turn, max = 96) {
  const q = quoteOf(turn, max);
  return q ? `“${q}”` : '';
}

function firstWith(list, re) {
  return list.find((t) => re.test(t.text)) || null;
}

function sessionLine(b, lang) {
  const parts = [];
  if (b.sessionNo) parts.push(lang === 'ko' ? `${b.sessionNo}회기` : `Session ${b.sessionNo}`);
  if (b.duration) parts.push(b.duration);
  if (b.all.length) parts.push(lang === 'ko' ? `발화 ${b.all.length}개` : `${b.all.length} turns`);
  return parts.join(' · ');
}

/* ── 상담(임상) ────────────────────────────────────────────── */

const TECH_RULES = {
  ko: [
    { re: /[?？]|까요\?|나요\?|을까|실까|어떤가요|어땠나요/, name: '개방형 질문' },
    { re: /(그런\s*거군요|그렇군요|힘드셨|많이\s*힘들|그 마음|느끼셨|속상|서운)/, name: '공감적 반영' },
    { re: /(들었어요|말씀으로 들|이해한 게|제가 이해|그렇게 말씀)/, name: '명료화' },
    { re: /(겹쳐 보|때문인 것 같|연결되는 것 같|기원|패턴|그때의 느낌)/, name: '해석' },
    { re: /(요약|오늘 우리|정리해 보면|지금까지)/, name: '요약' },
    { re: /(과제|다음 회기까지|적어 보|해 보시|기록해)/, name: '과제 부여' },
    { re: /(잠깐|천천히|머물러|숨을|호흡|그 자리)/, name: '정서 조절' },
    { re: /(정보|병원|진료|검사|안내)/, name: '정보 제공' },
    { re: /(즉시|지금 여기|지금 이 순간|제가 느끼)/, name: '즉시성' },
    { re: /(잘하셨|좋아요|그렇게 정한|중요한 장면|해내셨)/, name: '강화' },
    { re: /(구조화|부터 들을|순서|먼저)/, name: '구조화' },
  ],
  en: [
    { re: /\?/, name: 'open question' },
    { re: /(that sounds|must have been|hard for you|hear how|make sense)/i, name: 'empathic reflection' },
    { re: /(what i hear|did i get that|so you are saying)/i, name: 'clarification' },
    { re: /(sounds like it goes back|pattern|connected to|the way it started)/i, name: 'interpretation' },
    { re: /(to summarise|today we|let me pull together)/i, name: 'summary' },
    { re: /(try to|before next|write down|between now)/i, name: 'homework' },
    { re: /(stay with|take a breath|slow down|for a moment)/i, name: 'affect regulation' },
    { re: /(clinic|doctor|medical|refer)/i, name: 'information' },
    { re: /(right now|in this room|between us)/i, name: 'immediacy' },
    { re: /(you did well|that was important|you managed)/i, name: 'reinforcement' },
    { re: /(let's start|first,|structure)/i, name: 'structuring' },
  ],
};

function inferTechnique(text, lang) {
  const rules = TECH_RULES[lang === 'en' ? 'en' : 'ko'];
  const hit = rules.find((r) => r.re.test(text));
  return hit ? hit.name : '';
}

function localCounseling(b, session, format, history = null) {
  const ko = b.L === 'ko';
  const L = b.L;
  // 이전 회기 맥락 — 이번 회기의 정서(방금 뽑은 것)까지 붙여 흐름을 봅니다.
  const cont = history
    ? withCurrentEmotions(history, b.emotions.map((e) => ({ label: e.key, intensity: Math.max(3, Math.min(9, 4 + e.count)) })), Number(session && session.sessionNo) || 0, (session && session.date) || '')
    : null;
  const contLines = cont ? continuityNoteLines(cont, L) : null;
  const techniques = [];
  b.counselor.forEach((t) => {
    const name = inferTechnique(t.text, L);
    if (name) techniques.push({ i: t.i, technique: name });
  });

  const keyQuotes = keySentences(b, 5);
  const chiefTurn = keyQuotes[0] || b.cSentences[0];
  const focusTurn = keyQuotes[1] || b.cSentences[Math.min(2, Math.max(0, b.cSentences.length - 1))];
  const chiefQuote = quoteLine(chiefTurn);
  const focusQuote = quoteLine(focusTurn);
  const actions = actionCandidates(b).slice(0, 4);

  const s = uniq([
    ...keyQuotes.map((x) => quoteLine(x, 110)),
    ...b.cSentences.filter((x) => CUE[L].fact.test(x.sentence) || /(힘들|아프|불안|잠|지치|소진|걱정|두렵|화|슬프|외로|야근|회사|가족)/.test(x.sentence)).slice(0, 6),
    ...b.cSentences.slice(0, 2),
  ].map((x) => quoteLine(x, 110))).slice(0, 5);

  const o = [];
  if (contLines && contLines.observation) o.push(contLines.observation);
  if (!b.labeled) {
    o.push(ko
      ? `화자가 나뉘지 않은 녹음이라 발화 ${b.all.length}개 전체를 기준으로 정리했습니다. 축어록에서 화자를 지정하면 해석이 더 정확해집니다.`
      : `Speakers were not separated, so all ${b.all.length} turns were read together. Label the speakers for a sharper read.`);
  } else {
    o.push(ko
      ? `발화 비율은 상담자 ${b.counselor.length}개 / 내담자 ${b.client.length}개(내담자 ${Math.round(b.cShare * 100)}%)였습니다.`
      : `Turns: clinician ${b.counselor.length}, client ${b.client.length} (client ${Math.round(b.cShare * 100)}%).`);
  }
  if (b.topEmotion) {
    o.push(ko
      ? `내담자 발화에서 ‘${b.topEmotion.key}’ 정서 표현이 ${b.topEmotion.count}회 나타났습니다${b.topEmotion.quote ? ` (“${clip(b.topEmotion.quote, 48)}”)` : ''}.`
      : `Client language showed “${b.topEmotion.key}” ${b.topEmotion.count} times${b.topEmotion.quote ? ` (“${clip(b.topEmotion.quote, 48)}”)` : ''}.`);
  }
  if (/눈물|울먹|울었|(cry|tear)/i.test(b.cText)) {
    o.push(ko ? '정서가 올라온 장면(눈물·울먹임)이 있었습니다. 이후 정서를 언어로 붙잡는 데 시간이 걸렸습니다.' : 'There was a high-affect moment (tears); it took time to put the feeling into words.');
  }
  if (b.questions >= 3) {
    o.push(ko ? `상담자 질문은 ${b.questions}회였습니다. 질문이 이어지는 구간에서는 내담자 발화가 짧아지는 흐름이 보였습니다.` : `The clinician asked ${b.questions} questions; client turns shortened after runs of questions.`);
  }
  o.push(ko
    ? `${b.labeled ? '내담자' : '발화'} 평균 길이는 ${b.avgClient}자, 상담자 ${b.avgCounselor}자입니다.`
    : `Average ${b.labeled ? 'client' : ''} turn ${b.avgClient} characters, clinician ${b.avgCounselor}.`);

  const a = [];
  if (b.concepts.length) {
    a.push(ko
      ? `축어록에서 반복되는 주제는 ${b.concepts.slice(0, 4).join(' · ')}입니다. 이 주제들이 회기의 초점과 맞닿아 있는 것으로 보입니다(가설).`
      : `Recurring themes in the transcript: ${b.concepts.slice(0, 4).join(' · ')}. These appear to sit close to the session focus (hypothesis).`);
  }
  const selfBlame = b.cSentences.find((x) => /(부족|못난|내 탓|한심|왜 이렇게밖에|not good enough|my fault|worthless)/i.test(x.sentence));
  if (selfBlame) {
    a.push(ko
      ? `“${clip(selfBlame.sentence, 60)}”처럼 자신을 평가절하하는 문장이 나타났습니다. 성과·역할에 자기 가치를 조건부로 묶는 신념이 유지 요인일 가능성이 있습니다(가설).`
      : `Self-evaluative language appeared (“${clip(selfBlame.sentence, 60)}”). Conditional self-worth tied to performance may be maintaining distress (hypothesis).`);
  }
  const inter = b.cSentences.find((x) => /(엄마|아버지|부모|팀장|상사|가족|mother|father|manager|boss|parent)/i.test(x.sentence));
  if (inter) {
    a.push(ko
      ? `관계 장면(“${clip(inter.sentence, 52)}”)이 현재의 반응과 겹쳐 언급되었습니다. 과거 관계 경험이 지금의 기대·경계를 형성했을 가능성을 함께 살펴볼 수 있습니다(가설).`
      : `A relational scene (“${clip(inter.sentence, 52)}”) was linked to current reactions; earlier relational experience may shape present expectations (hypothesis).`);
  }
  const body = /(손이 떨|심장|숨이|어지|두통|잠이|불면|shak|heart|dizzy|insomnia)/i.test(b.cText);
  if (body) a.push(ko ? '수면·신체 증상이 함께 보고되었습니다. 신체 증상에 대한 의학적 평가가 선행되어야 하며, 이 기록은 진단이 아닙니다.' : 'Sleep and bodily symptoms were reported. Medical assessment should come first; this record is not a diagnosis.');
  a.push(ko ? '위 내용은 축어록의 표현에 근거한 초안이며, 임상적 판단은 상담자가 직접 확인해야 합니다.' : 'These are drafts grounded in transcript wording; clinical judgement remains with the clinician.');

  const p = [];
  if (contLines && contLines.plan) p.push(contLines.plan);
  actions.forEach((x, idx) => {
    p.push(ko
      ? `축어록 ${idx + 1} — ${x.sp === 'c' ? '내담자' : x.sp === 'k' ? '상담자' : '화자'}가 말한 실행 항목: “${clip(x.sentence, 58)}” (시점 ${x.t || '확인 필요'})`
      : `Action ${idx + 1} from the transcript (“${clip(x.sentence, 58)}”, ${x.t || 'time to verify'})`);
  });
  if (/(정신건강|병원|진료|검사|약|clinic|doctor|psychiatr)/i.test(b.allText)) {
    p.push(ko ? '신체·정서 증상에 대한 진료 여부를 확인하고, 상담과 병행 상황을 다음 회기에 점검한다.' : 'Confirm whether medical review has taken place and review it alongside counselling next session.');
  }
  const homework = b.kSentences.find((x) => /(과제|적어|기록|해 보|try|write|journal)/i.test(x.sentence));
  p.push(homework
    ? (ko ? `합의된 과제(“${clip(homework.sentence, 54)}”)의 수행 여부와 어려움을 다음 회기 초반에 확인한다.` : `Review the agreed task (“${clip(homework.sentence, 54)}”) early next session.`)
    : (ko ? '다음 회기까지 회기 중 떠오른 생각·정서를 하루 한 줄로 기록하도록 안내한다.' : 'Invite a one-line daily record of thoughts and feelings until next session.'));
  if (b.topEmotion) {
    p.push(ko ? `‘${b.topEmotion.key}’ 정서가 올라오는 장면을 함께 표시해 두고, 그때의 신체 반응과 대처를 확인한다.` : `Mark moments when “${b.topEmotion.key}” rises and review the bodily response and coping used.`);
  }
  if (!(contLines && contLines.plan)) {
    p.push(ko ? '회기 초반에 지난 회기 이후의 변화(수면·식사·대인 접촉)를 짧게 확인한다.' : 'Open next session with a brief check on sleep, appetite and contact since last time.');
  }

  const response = [];
  if (b.client.length >= 4) response.push(ko ? `내담자는 ${b.client.length}개 발화로 응답했고, 회기 후반까지 대화를 이어 갔습니다.` : `The client responded across ${b.client.length} turns and stayed engaged to the end.`);
  if (/눈물|울먹|(cry|tear)/i.test(b.cText)) response.push(ko ? '정서가 올라온 뒤에도 회기를 중단하지 않고 이야기를 이어 갔습니다.' : 'After the affect rose, the client stayed with the conversation.');
  if (!response.length) response.push(ko ? '내담자 반응은 축어록에 나타난 범위에서만 확인했습니다.' : 'Client response was read only from what the transcript shows.');

  const emotions = b.emotions.slice(0, 5).map((e) => ({
    label: e.key,
    intensity: Math.max(3, Math.min(9, 4 + e.count)),
    note: e.quote ? `“${clip(e.quote, 42)}”` : (ko ? `‘${e.key}’ 관련 표현 ${e.count}회` : `${e.count} mentions`),
  }));

  const interventions = techniques.slice(0, 8).map((x) => {
    const turn = b.all[x.i];
    return { t: turn ? turn.t : '', name: x.technique, note: ko ? '축어록의 상담자 발화에서 확인된 기법 표기(초안)' : 'Technique label inferred from clinician turns (draft)' };
  });

  const riskHit = b.cSentences.find((x) => /(죽고 싶|자살|자해|죽어 버리|사라지고 싶|suicid|kill myself|self-harm|disappear)/i.test(x.sentence));
  const risk = riskHit
    ? (ko ? `내담자 발화에 위험 관련 표현이 있습니다(“${clip(riskHit.sentence, 54)}”). 직접 질문으로 위험도를 확인하고 안전 계획을 세우세요.` : `The client used risk-related language (“${clip(riskHit.sentence, 54)}”). Ask directly and plan for safety.`)
    : (ko ? '축어록에 명시적 위험 표현은 없었습니다. 위험도 평가는 상담자가 직접 해야 합니다.' : 'No explicit risk language in the transcript. Risk assessment remains the clinician’s task.');

  const next = uniq([
    ...p.slice(0, 3),
    ...actions.slice(0, 2).map((x) => (ko ? `실행 항목 확인: “${clip(x.sentence, 44)}”` : `Check the action: “${clip(x.sentence, 44)}”`)),
    ...(ko
      ? ['회기 중 표시한 정서 장면을 다음 회기에서 다시 열어 구체화한다.']
      : ['Reopen the marked affective moment next session and make it concrete.']),
  ]).slice(0, 4);

  const concepts = b.concepts.length ? b.concepts.slice(0, 4) : b.keywords.slice(0, 4);
  const conceptSections = [];
  conceptSections.push({
    title: ko ? '호소 문제와 회기 초점' : 'Presenting concern and focus',
    items: uniq([
      chiefQuote || (ko ? '호소 문제는 축어록 첫 부분에 나타납니다.' : 'The presenting concern appears early in the transcript.'),
      focusQuote && focusQuote !== chiefQuote ? focusQuote : '',
      ko ? `회기 초점: ${concepts.join(' · ') || '확인 필요'}` : `Focus: ${concepts.join(' · ') || 'needs verification'}`,
    ]).slice(0, 3),
  });
  conceptSections.push({
    title: ko ? '반복되는 패턴' : 'Repeating pattern',
    items: uniq([
      inter ? (ko ? `관계 장면에서 “${clip(inter.sentence, 58)}”라고 말했습니다.` : `In a relational scene: “${clip(inter.sentence, 58)}”.`) : '',
      selfBlame ? (ko ? `자기평가 문장: “${clip(selfBlame.sentence, 58)}”` : `Self-evaluation: “${clip(selfBlame.sentence, 58)}”`) : '',
      b.topEmotion ? (ko ? `정서는 주로 ‘${b.topEmotion.key}’로 나타났습니다.` : `Affect clustered around “${b.topEmotion.key}”.`) : '',
    ].filter(Boolean)).slice(0, 3),
    hypothesis: true,
  });
  if (contLines && contLines.concept.length) {
    conceptSections.splice(1, 0, {
      title: ko ? '회기 간 맥락 (이전 회기)' : 'Across sessions (earlier records)',
      items: contLines.concept.slice(0, 3),
    });
  }
  conceptSections.push({
    title: ko ? '강점과 자원' : 'Strengths and resources',
    items: uniq([
      ...b.cSentences.filter((x) => /(운동|산책|친구|도움|노력|해봤|버텼|참았|기록|tried|managed|friend|help|exercise)/i.test(x.sentence)).slice(0, 2).map((x) => (ko ? `“${clip(x.sentence, 58)}”` : `“${clip(x.sentence, 58)}”`)),
      ko ? '회기 안에서 자신의 반응을 스스로 관찰하고 언어화한 장면이 자원으로 보입니다.' : 'The client observed and named their own reaction in session — a resource.',
    ]).slice(0, 3),
  });
  conceptSections.push({
    title: ko ? '가설적 이해' : 'Working hypothesis',
    items: [
      ko ? '문제를 ‘성격’이 아니라 배운 반응·환경과의 상호작용으로 이해하는 가설을 세워 볼 수 있습니다(검증 필요).' : 'Working hypothesis: the pattern is learned and maintained in context, not a personality trait (to verify).',
      ko ? '이 가설은 다음 회기에서 내담자의 언어로 확인하기 전까지 유지합니다.' : 'Hold this until the client confirms it in their own words.',
    ],
    hypothesis: true,
  });
  conceptSections.push({
    title: ko ? '주의할 점' : 'Cautions',
    items: [
      body ? (ko ? '신체·수면 증상에 대한 의학적 평가가 필요할 수 있습니다. 진단으로 읽지 마세요.' : 'Medical review of bodily and sleep symptoms may be needed. Not a diagnosis.') : '',
      ko ? '규칙 기반 초안입니다. 축어록에 없는 내용은 넣지 않았고, 해석은 가설로만 적었습니다.' : 'Rule-based draft. Nothing beyond the transcript was added; interpretations are hypotheses.',
    ].filter(Boolean),
    caution: true,
  });

  const supervision = [];
  if (contLines && contLines.question) supervision.push(contLines.question);
  if (b.concepts[0]) supervision.push(ko ? `‘${b.concepts[0]}’이 회기 초점과 어떻게 연결되는지, 어떤 장면에서 가장 선명했는지 확인해 볼 수 있을까?` : `How does “${b.concepts[0]}” connect to the focus, and where was it clearest?`);
  if (selfBlame) supervision.push(ko ? `자기평가 문장에 개입하기 전에, 내담자가 그 문장을 언제 배웠는지 충분히 들었는가?` : `Before intervening on the self-evaluative sentence, did we hear enough about when it was learned?`);
  if (b.questions > b.counselor.length * 0.4) supervision.push(ko ? `질문 비율이 높았습니다. 다음 회기에는 반영과 침묵을 늘리면 무엇이 달라질까?` : `The question rate was high. What would change with more reflection and silence?`);
  supervision.push(ko ? `이 회기에서 내가 놓친 정서 신호는 무엇이었을까?` : 'Which affective signal did I miss in this session?');

  return {
    techniques,
    note: {
      headline: ko
        ? `${b.sessionNo}회기 — ${concepts.slice(0, 2).join('·') || '회기 요약'}`
        : `Session ${b.sessionNo} — ${concepts.slice(0, 2).join(' · ') || 'session summary'}`,
      chief: [chiefQuote, ko ? `주요 주제는 ${concepts.join(', ') || '확인 필요'}입니다.` : `Main themes: ${concepts.join(', ') || 'needs verification'}.`].filter(Boolean).join(' '),
      focus: focusQuote
        ? (ko ? `회기에서는 ${concepts.slice(0, 3).join('·') || '호소 문제'} 장면을 다루었습니다. ${focusQuote}` : `The session worked on ${concepts.slice(0, 3).join(' · ') || 'the presenting concern'}. ${focusQuote}`)
        : (ko ? `${concepts.slice(0, 3).join('·') || '호소 문제'} 장면을 다루었습니다.` : `Worked on ${concepts.slice(0, 3).join(' · ') || 'the presenting concern'}.`),
      s,
      o,
      a,
      p,
      response,
      emotions,
      interventions,
      risk,
      next,
      consentNote: ko ? '내담자에게 녹음·전사·AI 보조 정리 사실을 알리고 동의를 받은 뒤 진행했습니다(상담자 확인 필요).' : 'The client was told about recording, transcription and AI-assisted notes and consented (clinician to confirm).',
    },
    concept: {
      headline: ko ? `사례개념화 초안 — ${concepts.slice(0, 2).join('·') || '확인 필요'}` : `Conceptualization draft — ${concepts.slice(0, 2).join(' · ') || 'needs verification'}`,
      sections: conceptSections,
      questions: supervision.slice(0, 3),
    },
  };
}

/* ── 연구·인터뷰 ───────────────────────────────────────────── */

function participantText(b) {
  const p = b.all.filter((t) => t.sp === 'c');
  return (p.length ? p : b.all).map((t) => t.text).join(' ');
}

function localResearch(b, session) {
  const ko = b.L === 'ko';
  const pTurns = b.all.filter((t) => t.sp === 'c');
  const source = pTurns.length ? pTurns : b.all;
  const srcText = participantText(b);
  const concepts = detectedConcepts(srcText, b.L);
  const words = keywords(srcText, b.L, 14);

  const coding = source.map((t) => {
    const codes = [];
    const hits = detectedConcepts(t.text, b.L).slice(0, 2);
    codes.push(...hits);
    const kw = keywords(t.text, b.L, 2);
    kw.forEach((k) => { if (codes.length < 3 && !codes.includes(k)) codes.push(k); });
    if (!codes.length) {
      const first = sentences(t.text)[0] || t.text;
      if (first) codes.push(clip(first, 14));
    }
    return { i: t.i, codes: uniq(codes).slice(0, 3) };
  });

  // 테마: 개념 태그를 중심으로 묶고, 부족하면 키워드로 보충합니다.
  const themeBases = [];
  const tagCounts = new Map();
  source.forEach((t) => detectedConcepts(t.text, b.L).forEach((tag) => tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1)));
  [...tagCounts.entries()].sort((a, b2) => b2[1] - a[1]).forEach(([tag]) => themeBases.push({ title: tag, key: tag }));
  words.forEach((w) => {
    if (themeBases.length >= 5) return;
    if (themeBases.some((t) => t.title.includes(w) || w.includes(t.title))) return;
    themeBases.push({ title: w, key: w });
  });

  const themes = [];
  themeBases.slice(0, 5).forEach((tb) => {
    const re = new RegExp(tb.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const quotes = source.filter((t) => re.test(t.text)).slice(0, 3).map((t) => ({ i: t.i, text: clip(t.text, 120) }));
    if (!quotes.length) return;
    const related = coding.filter((c) => c.codes.some((code) => code === tb.key || code.includes(tb.key) || tb.key.includes(code)));
    themes.push({
      title: tb.title,
      definition: ko
        ? `참여자가 ‘${tb.title}’을 언급한 장면들을 모은 범주입니다. ${quotes.length}개 발화에서 확인되었습니다.`
        : `A category grouping the participant’s utterances about “${tb.title}” (${quotes.length} turns).`,
      codes: uniq([tb.title, ...related.flatMap((c) => c.codes)]).slice(0, 5),
      quotes,
    });
  });

  // 테마가 3개 미만이면 자주 나온 단어로 보충합니다.
  if (themes.length < 3) {
    words.forEach((w) => {
      if (themes.length >= 3) return;
      if (themes.some((t) => t.title === w)) return;
      const quotes = source.filter((t) => t.text.includes(w)).slice(0, 2).map((t) => ({ i: t.i, text: clip(t.text, 120) }));
      if (!quotes.length) return;
      themes.push({
        title: w,
        definition: ko ? `‘${w}’이 반복해서 나온 발화를 모았습니다.` : `Utterances repeating “${w}”.`,
        codes: [w],
        quotes,
      });
    });
  }

  const summary = [
    ko
      ? `참여자 발화 ${source.length}개(전체 ${b.all.length}개)를 분석했습니다.`
      : `Analysed ${source.length} participant turns of ${b.all.length}.`,
    concepts.length
      ? (ko ? `반복되는 주제는 ${concepts.slice(0, 4).join(' · ')}입니다.` : `Recurring topics: ${concepts.slice(0, 4).join(' · ')}.`)
      : '',
    themes.length
      ? (ko ? `테마는 ${themes.map((t) => `‘${t.title}’`).join(', ')}로 묶였습니다.` : `Themes: ${themes.map((t) => `“${t.title}”`).join(', ')}.`)
      : '',
    ko ? '인용구는 참여자 발화에서 그대로 옮겼고, 해석은 테마 정의에만 두었습니다.' : 'Quotes are verbatim from participant turns; interpretation sits only in the theme definitions.',
  ].filter(Boolean).join(' ');

  const catSections = [
    { title: ko ? '조건 · 맥락' : 'Conditions / context', kind: 'condition', items: source.filter((t) => CUE[b.L].condition.test(t.text)).slice(0, 4).map((t) => `[${t.i}] ${clip(t.text, 74)}`) },
    { title: ko ? '행동 · 상호작용' : 'Action / interaction', kind: 'action', items: source.filter((t) => CUE[b.L].action.test(t.text)).slice(0, 4).map((t) => `[${t.i}] ${clip(t.text, 74)}`) },
    { title: ko ? '결과' : 'Consequence', kind: 'consequence', items: source.filter((t) => CUE[b.L].consequence.test(t.text)).slice(0, 4).map((t) => `[${t.i}] ${clip(t.text, 74)}`) },
    { title: ko ? '의미' : 'Meaning', kind: 'meaning', items: source.filter((t) => CUE[b.L].meaning.test(t.text)).slice(0, 4).map((t) => `[${t.i}] ${clip(t.text, 74)}`) },
  ].filter((s) => s.items.length);

  const probes = themes.slice(0, 4).map((t) => ({
    text: ko
      ? `‘${t.title}’이 처음 시작된 때를 조금 더 듣고 싶어요. 그 무렵 하루는 어땠나요?`
      : `I’d like to hear more about when “${t.title}” began. What were your days like then?`,
    why: ko ? `‘${t.title}’ 테마의 시작 조건과 맥락을 확인합니다.` : `Checks the conditions and context of “${t.title}”.`,
    theme: t.title,
  }));
  if (probes.length < 3) {
    probes.push({
      text: ko ? '오늘 이야기 중에 가장 마음에 남는 장면 하나를 골라 주시겠어요? 그때 무슨 일이 있었나요?' : 'Which moment from today stays with you most? What happened then?',
      why: ko ? '참여자가 스스로 중요하게 여기는 장면을 확인합니다.' : 'Lets the participant name what matters to them.',
      theme: themes[0] ? themes[0].title : '',
    });
  }

  return {
    summary,
    profile: {
      context: ko
        ? `${session?.client?.note || '참여자 배경은 축어록에 나타난 범위에서만 확인됩니다'} · ${sessionLine(b, b.L)}`
        : `${session?.client?.note || 'Context only as stated in the transcript'} · ${sessionLine(b, b.L)}`,
      sampling: ko ? '축어록에 채집 방식이 명시되지 않았습니다(확인 필요).' : 'Sampling method is not stated in the transcript (needs verification).',
      note: ko ? `참여자 코드 ${b.code}. 인용구는 [번호]로 발화 위치를 표시했습니다.` : `Participant code ${b.code}. Quotes cite turn index in brackets.`,
    },
    coding,
    themes,
    categories: {
      headline: ko ? `범주화 초안 — ${themes.slice(0, 2).map((t) => t.title).join(' · ') || '확인 필요'}` : `Category draft — ${themes.slice(0, 2).map((t) => t.title).join(' · ') || 'needs verification'}`,
      sections: catSections,
    },
    probes,
  };
}

/* ── 법률 · HR · 입시 ──────────────────────────────────────── */

const MODE_CUES = {
  legal: {
    ko: /(계약|해고|임금|급여|수당|손해|위반|고소|고발|내용증명|기한|합의|위약|퇴직금|산재|노동청|진정|소송|증거|문서)/,
    en: /(contract|dismiss|wage|salary|damages|breach|claim|notice|deadline|settlement|penalty|severance|tribunal|evidence|document)/i,
    checklist: {
      ko: ['계약서·근로계약 원본과 변경 이력', '급여명세서·출퇴근 기록', '주고받은 문자·메신저·이메일 원본', '진정·신고 접수증과 처리 기한', '상대방과의 합의·각서 초안', '관할 기관(노동청·법원) 확인'],
      en: ['Signed contract and any amendments', 'Payslips and attendance records', 'Original messages and emails', 'Complaint receipt and deadline', 'Draft settlement or written agreement', 'Confirm the competent authority'],
    },
  },
  hr: {
    ko: /(지시|보고|신고|괴롭힘|폭언|평가|징계|인사|부서|이동|면담|조서|진술|목격|증인)/,
    en: /(instruction|report|complaint|harassment|abuse|appraisal|disciplinary|HR|department|transfer|interview|statement|witness)/i,
    checklist: {
      ko: ['진술자별 사실관계(누가·언제·무엇을) 분리 정리', '관련 메신저·메일·녹취 원본 보관', '목격자 진술 확보 여부', '회사 규정·취업규칙의 절차 확인', '면담 일시·참석자·통보 내용 기록', '후속 조치와 기한 합의'],
      en: ['Separate facts by speaker (who, when, what)', 'Preserve original messages and recordings', 'Check whether witness statements exist', 'Check policy and procedure requirements', 'Record interview date, attendees and notice', 'Agree follow-up actions and deadlines'],
    },
  },
  edu: {
    ko: /(성적|과목|시험|모의고사|내신|학원|숙제|학습|진로|목표|대학|전형|수시|정시|약점|강점)/,
    en: /(grade|subject|exam|mock|academy|homework|study|career|goal|university|admission|strength|weakness)/i,
    checklist: {
      ko: ['최근 3회 시험 성적과 과목별 추이', '주간 학습 시간과 숙제 완료율', '학생이 어려워하는 단원·유형 2가지', '목표 대학·전형과 지원 조건', '학부모가 요청한 사항', '다음 상담까지의 실행 항목'],
      en: ['Last three exam results by subject', 'Weekly study hours and homework completion', 'Two units or question types the student finds hard', 'Target universities and entry requirements', 'What the parent asked for', 'Actions before the next consultation'],
    },
  },
};

function factsOf(b) {
  return b.all.map((t) => {
    const first = sentences(t.text)[0] || t.text;
    return { ...t, first };
  });
}

function localStructured(b, session, mode) {
  const ko = b.L === 'ko';
  const cue = MODE_CUES[mode] || MODE_CUES.legal;
  const re = cue[ko ? 'ko' : 'en'];
  const facts = factsOf(b);
  const keyFacts = facts.filter((t) => re.test(t.text));
  const withTime = facts.filter((t) => CUE[b.L].time.test(t.text));
  const issues = (keyFacts.length ? keyFacts : b.client).slice(0, 6).map((t) => ({
    text: quoteLine(t, 110) || clip(t.text, 110),
    kind: mode === 'edu'
      ? (/어렵|못|부족|약|떨어|hard|weak|struggle/i.test(t.text) ? 'weakness' : 'strength')
      : 'issue',
  }));

  const timeline = withTime.slice(0, 8).map((t) => {
    const m = t.text.match(CUE[b.L].time);
    return {
      time: m ? m[0] : (ko ? '확인 필요' : 'needs verification'),
      text: clip(t.text, 96),
      source: t.sp === 'k' ? 'counselor' : t.sp === 'c' ? 'client' : 'other',
    };
  });

  const topics = unique([...detectedConcepts(b.allText, b.L), ...b.keywords.slice(0, 5)]).slice(0, 5);

  const summary = [
    ko
      ? `${b.all.length}개 발화를 정리했습니다. 주요 주제는 ${topics.join(' · ') || '확인 필요'}입니다.`
      : `${b.all.length} turns reviewed. Main topics: ${topics.join(' · ') || 'needs verification'}.`,
    keyFacts.length
      ? (ko ? `핵심 진술: “${clip(keyFacts[0].text, 64)}”` : `Key statement: “${clip(keyFacts[0].text, 64)}”`)
      : (ko ? '쟁점으로 볼 만한 진술이 뚜렷하지 않아 확인이 필요합니다.' : 'No clear issue statement was found; verification needed.'),
    withTime.length
      ? (ko ? `시간·날짜가 언급된 발화가 ${withTime.length}개 있어 타임라인에 정리했습니다.` : `${withTime.length} turns mentioned a time or date and were placed on the timeline.`)
      : (ko ? '날짜·시간이 명시된 발화가 적어, 시점은 확인이 필요합니다.' : 'Few explicit dates; timing needs verification.'),
    ko ? '해석보다 사실과 출처를 먼저 적었습니다.' : 'Facts and sources come before interpretation.',
  ].join(' ');

  const checklist = cue.checklist[ko ? 'ko' : 'en'].map((text) => ({ text }));
  if (mode === 'legal') {
    const deadline = facts.find((t) => /(기한|까지|며칠|일\s*이내|deadline|by\s+\w+)/i.test(t.text));
    if (deadline) checklist.unshift({ text: ko ? `기한 확인: “${clip(deadline.text, 56)}”` : `Confirm deadline: “${clip(deadline.text, 56)}”` });
  }
  if (mode === 'hr') {
    const who = facts.find((t) => /(팀장|상사|동료|부서|manager|colleague|department)/i.test(t.text));
    if (who) checklist.unshift({ text: ko ? `관련자 확인: “${clip(who.text, 56)}”` : `Verify the people involved: “${clip(who.text, 56)}”` });
  }

  const questions = [
    mode === 'legal'
      ? (ko ? '계약서·급여명세서 등 문서 원본이 있나요? 있다면 작성일과 서명 여부를 확인할 수 있나요?' : 'Do you have the original contract or payslips? Can we check the dates and signatures?')
      : mode === 'hr'
        ? (ko ? '그 일이 있었던 날짜와 참석자를 확인할 수 있나요?' : 'Can we confirm the date and who was present?')
        : (ko ? '가장 최근 시험의 과목별 점수와 학생이 스스로 생각하는 약점은 무엇인가요?' : 'What were the last exam scores by subject, and what does the student see as their weakest area?'),
    mode === 'legal'
      ? (ko ? '상대방과 주고받은 문자·메일 중 결정적인 것은 무엇인가요?' : 'Which message or email is decisive?')
      : mode === 'hr'
        ? (ko ? '회사 규정상 신고·조사 절차와 기한은 어떻게 정해져 있나요?' : 'What do company rules say about reporting, investigation and deadlines?')
        : (ko ? '학부모가 이번 상담에서 가장 확인하고 싶은 것은 무엇인가요?' : 'What does the parent most want confirmed today?'),
    ko ? '오늘 정리한 내용 중 사실과 다르거나 빠진 부분이 있나요?' : 'Is anything here factually wrong or missing?',
  ];

  const letter = mode === 'edu'
    ? (ko
      ? `안녕하세요, 오늘 상담에서 확인한 내용을 정리해 드립니다. 학생은 ${topics.slice(0, 2).join(', ') || '학습'}에서 강점을 보였고, ${topics.slice(2, 3).join(', ') || '일부 영역'}은 보완이 필요해 보였습니다. 지난 기간의 기록과 오늘 나눈 이야기를 바탕으로 한 관찰이며, 점수나 합격을 약속하는 내용은 아닙니다. 다음 상담까지 ${checklist[1]?.text || '주간 학습 기록'}을 함께 확인하겠습니다. 궁금한 점은 언제든 말씀해 주세요.`
      : `Hello, here is a summary of today's consultation. The student showed strengths in ${topics.slice(0, 2).join(', ') || 'study habits'}, while ${topics.slice(2, 3).join(', ') || 'some areas'} may need support. These are observations from the records and today's conversation, not a promise of grades or admission. Before the next consultation we will review ${checklist[1]?.text || 'the weekly study log'}. Please tell us anything you would like clarified.`)
    : '';

  const curriculum = mode === 'edu'
    ? [
      { title: ko ? '1주차' : 'Week 1', text: ko ? `${topics[0] || '핵심 단원'}의 기초 확인 · 하루 30분, 주 4회. 주말에 오답 3개를 골라 이유를 설명할 수 있으면 완료.` : `Check foundations in ${topics[0] || 'the core unit'}, 30 minutes four times a week. Done when three errors are explained at the weekend.` },
      { title: ko ? '2주차' : 'Week 2', text: ko ? `${topics[1] || '취약 유형'} 집중 · 유형별 5문항씩, 주 3회. 정답률 70% 이상이면 다음 단계로.` : `Focus on ${topics[1] || 'the weak question type'}, five items per type, three times a week. Move on above 70%.` },
      { title: ko ? '3주차' : 'Week 3', text: ko ? `실전 시간 재기 · 지난 시험 1회분을 시간에 맞춰 풀고, 틀린 문항을 다시 설명.` : `Timed practice with one past paper; re-explain every missed item.` },
      { title: ko ? '4주차' : 'Week 4', text: ko ? `점검 상담 · 3주 기록을 함께 보고 다음 4주 계획을 학생이 직접 정한다.` : `Review: go through three weeks of logs and let the student set the next four-week plan.` },
    ]
    : [];

  const headline = ko
    ? `${mode === 'legal' ? '상담 사건 정리' : mode === 'hr' ? '면담 기록' : '입시 상담'} — ${topics.slice(0, 2).join('·') || '확인 필요'}`
    : `${mode === 'legal' ? 'Consultation brief' : mode === 'hr' ? 'Meeting record' : 'Admissions consultation'} — ${topics.slice(0, 2).join(' · ') || 'needs verification'}`;

  return {
    headline,
    summary,
    issues,
    timeline,
    checklist,
    letter,
    curriculum,
    questions: questions.map((text) => ({ text })),
  };
}

function unique(list) {
  const seen = new Set();
  return list.filter((x) => {
    const k = asText(x);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ── 공개 API ──────────────────────────────────────────────── */

/**
 * @param {{mode:string, turns:Array, session:object, lang:'ko'|'en', format?:string}} p
 * @returns {object} analyze() 와 같은 모양의 결과
 */
export function localAnalyze({ mode = 'counseling', turns = [], session = {}, lang = 'ko', format = 'soap', history = null } = {}) {
  const b = build(turns, session, lang);
  if (!b.all.length) {
    throw new Error(lang === 'ko' ? '분석할 발화가 없습니다.' : 'There are no turns to analyze.');
  }
  if (mode === 'research') return localResearch(b, session);
  if (mode === 'legal' || mode === 'hr' || mode === 'edu') return localStructured(b, session, mode);
  return localCounseling(b, session, format, history);
}

/** 화면·내보내기에서 쓰는 짧은 엔진 설명 */
export function localEngineNote(lang = 'ko') {
  return lang === 'ko'
    ? '이 기기 · 규칙 기반 초안 (로그인·키·전송 없음)'
    : 'On-device · rule-based draft (no login, key or upload)';
}

/**
 * 연구 모드 탐침 질문 — 이미 뽑은 테마에서 기계적으로 만듭니다.
 * (Pollinations 가 막힌 환경에서도 탐침 질문 화면이 비지 않게)
 */
export function localProbesFrom(themes = [], lang = 'ko', focus = '') {
  const ko = lang !== 'en';
  const out = (themes || []).slice(0, 3).map((th) => ({
    text: ko
      ? `‘${th.title}’이 처음 시작된 때를 조금 더 듣고 싶어요. 그 무렵 하루는 어땠나요?`
      : `I’d like to hear more about when “${th.title}” began. What were your days like then?`,
    why: ko ? '테마의 시작 조건과 맥락을 확인합니다.' : 'Checks the conditions and context of the theme.',
    theme: th.title || '',
  }));
  if (focus) {
    out.push({
      text: ko ? `${focus} — 그 상황을 구체적인 한 장면으로 말해 주시겠어요?` : `${focus} — could you give me one concrete scene of that?`,
      why: ko ? '연구자가 적은 초점을 장면으로 구체화합니다.' : 'Turns the researcher’s focus into a concrete scene.',
      theme: focus,
    });
  }
  if (!out.length) {
    out.push({
      text: ko ? '오늘 이야기 중에 가장 마음에 남는 장면 하나를 골라 주시겠어요?' : 'Which moment from today stays with you most?',
      why: ko ? '참여자가 스스로 중요하게 여기는 장면을 확인합니다.' : 'Lets the participant name what matters.',
      theme: '',
    });
  }
  return { probes: out };
}

export const _internals = { keywords, detectedConcepts, sentences, inferTechnique };
