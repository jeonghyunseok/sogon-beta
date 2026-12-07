/**
 * 모드 프리셋 — 하나의 앱, 다섯 가지 기록 방식
 * ------------------------------------------------------------------
 * 임상 상담 · 연구 인터뷰 · 법률/노무 상담 · HR 고충 면담 · 입시 학원 상담.
 * 모드마다 ① 화자 역할명(비식별 표기) ② 첫 화면 문구 ③ 결과 탭 3종
 * ④ 샘플 ⑤ LLM 프롬프트/JSON 스키마 ⑥ 동의 안내문 ⑦ 내보내기 제목이 달라집니다.
 *
 * 화면 코드는 문자열을 직접 쓰지 않고 modeConfig(mode).roles / .tabs 를 읽습니다.
 * 의료·법률 자문이 아니라 '기록 정리'라는 선은 모든 모드에서 유지합니다.
 */

export const MODE_IDS = ['counseling', 'research', 'legal', 'hr', 'edu'];
export const DEFAULT_MODE = 'counseling';

const cfg = (ko, en) => ({ ko, en });

/** 화자 역할 — k: 기록하는 사람, c: 주 대상, x: 그 밖의 등장인물(선택) */
const ROLE = (ko, en, shortKo, shortEn) => ({ label: cfg(ko, en), short: cfg(shortKo, shortEn) });

export const MODES = {
  /* 1. 임상 상담 ------------------------------------------------------- */
  counseling: {
    id: 'counseling',
    icon: 'message',
    label: cfg('상담', 'Clinical'),
    name: cfg('임상 상담', 'Clinical counseling'),
    tagline: cfg(
      '축어록 · SOAP/DAP/BIRP 일지 · 사례개념화 · 기법 제안',
      'Verbatim, SOAP/DAP/BIRP note, conceptualization, technique suggestions',
    ),
    unit: cfg('회기', 'Session'),
    bracket: false,
    code: false,
    roles: {
      k: ROLE('상담자', 'Clinician', '상', 'C'),
      c: ROLE('내담자', 'Client', '내', 'Cl'),
    },
    roleOrder: ['k', 'c'],
    start: {
      h1: cfg('녹음 하나면', 'One recording is'),
      h1b: cfg('충분해요', 'all it takes'),
      sub: cfg(
        '로그인 없이, 이 기기에서 축어록부터 상담일지\u2060·\u2060기법 제안까지 한 번에 정리돼요.',
        'No login. This device turns the recording into a transcript, a progress note and technique suggestions.',
      ),
      step3: cfg('일지 확인', 'Review the note'),
      sample: cfg('상담 샘플', 'A counseling sample'),
    },
    tabs: [
      { id: 'verbatim', title: cfg('축어록', 'Verbatim'), meta: 'turns' },
      { id: 'note', title: cfg('상담일지', 'Progress note'), meta: 'format' },
      { id: 'concept', title: cfg('사례개념화', 'Conceptualization'), meta: cfg('초안', 'Draft') },
      { id: 'coach', title: cfg('기법 제안', 'Techniques'), meta: cfg('다음 회기', 'Next session') },
    ],
    outputs: [
      cfg('축어록 — 화자 · 시간 · 개입기법', 'Verbatim — speaker, time, technique'),
      cfg('상담일지 — SOAP · 정서 · 위험 신호', 'Progress note — SOAP, affect, risk'),
      cfg('사례개념화 — 가설과 수퍼비전 질문', 'Conceptualization — hypotheses and supervision questions'),
      cfg('기법 제안 — 다음 회기에 쓸 장면', 'Techniques — what to try next session'),
    ],
    consentShort: cfg('내담자에게 녹음과 기록 정리에 대한 동의를 받았어요.', 'The client has consented to recording and note preparation.'),
    consent: cfg(
      '안녕하세요. 오늘 상담 내용을 기록으로 남기기 위해 녹음과 AI 보조 정리를 함께 사용하려고 합니다.\n\n· 녹음은 상담 기록 작성 목적으로만 사용하고, 전사가 끝나면 원본은 바로 삭제합니다.\n· 개인정보(이름·연락처·직장·가족 등)는 기록에서 가린 뒤 정리합니다.\n· 정리된 기록은 제가 검토한 뒤 수퍼비전과 기록 보관 목적으로만 사용합니다.\n· 녹음을 원하지 않으시면 지금 말씀해 주세요. 상담은 그대로 진행되고, 기록은 제가 손으로 작성합니다.\n\n동의 여부를 말씀해 주시면 감사하겠습니다.',
      'Before we start, I would like to record this session and use an AI assistant to help me write my notes.\n\n· The recording is used only to prepare the session record and is deleted as soon as it is transcribed.\n· Identifying details (name, contact, employer, family) are removed from the written note.\n· I review the note myself and use it only for supervision and my clinical records.\n· If you would rather not be recorded, tell me now. We will continue as usual and I will write the note by hand.\n\nPlease tell me whether that is alright with you.',
    ),
    samples: { ko: 'ko-career', en: 'en-burnout' },
  },

  /* 2. 연구 · 인터뷰 --------------------------------------------------- */
  research: {
    id: 'research',
    icon: 'microscope',
    label: cfg('연구·인터뷰', 'Research'),
    name: cfg('연구 · 인터뷰', 'Research interview'),
    tagline: cfg(
      'IRB 비식별화 · 개방 코딩 · 테마/인용구 매트릭스 · 탐침 질문',
      'IRB de-identification, open coding, theme/quote matrix, probing questions',
    ),
    unit: cfg('인터뷰', 'Interview'),
    bracket: true,
    code: true,
    roles: {
      k: ROLE('연구자', 'Researcher', '연', 'R'),
      c: ROLE('참여자', 'Participant', '참', 'P'),
    },
    roleOrder: ['k', 'c'],
    start: {
      h1: cfg('인터뷰 하나면', 'One interview is'),
      h1b: cfg('정리가 돼요', 'all it takes'),
      sub: cfg(
        'IRB 기준으로 소속·지역·직책을 먼저 가리고, 개방 코딩부터 테마·인용구 매트릭스·탐침 질문까지 한 번에 정리해요.',
        'IRB-style de-identification first, then open coding, a theme and quote matrix, and probing questions.',
      ),
      step3: cfg('코딩 · 테마 확인', 'Review codes and themes'),
      sample: cfg('심층 인터뷰 샘플', 'An in-depth interview sample'),
    },
    tabs: [
      { id: 'verbatim', title: cfg('연구 축어록', 'Research verbatim'), meta: 'turns' },
      { id: 'themes', title: cfg('요약 · 테마', 'Summary · themes'), meta: cfg('인용구 표', 'Quote table') },
      { id: 'analysis', title: cfg('질적 분석', 'Qualitative analysis'), meta: cfg('범주 초안', 'Category draft') },
      { id: 'probes', title: cfg('탐침 질문', 'Probing questions'), meta: cfg('후속 인터뷰', 'Next round') },
    ],
    outputs: [
      cfg('연구 축어록 — [참여자 P01] · 개방 코딩', 'Verbatim — [Participant P01], open codes'),
      cfg('참여자 프로필 · 테마 3~5 · 인용구 표', 'Participant profile, 3-5 themes, quote table'),
      cfg('근거이론·상학 기반 범주화 초안', 'Grounded-theory / phenomenological category draft'),
      cfg('후속 인터뷰 탐침 질문', 'Probing questions for the next interview'),
    ],
    consentShort: cfg('참여자에게 연구 참여·녹음·인용 동의를 받았어요.', 'The participant consented to the study, recording and quoting.'),
    consent: cfg(
      '안녕하세요. 오늘 인터뷰 내용을 연구 자료로 정리하기 위해 녹음과 AI 보조 전사를 함께 사용하려고 합니다.\n\n· 녹음과 전사본은 IRB(기관생명윤리위원회) 승인 범위 안에서만 사용합니다.\n· 이름·소속기관·지역·직책은 전사 단계에서부터 코드(P01)로 바꾸어 보관합니다.\n· 인용문은 비식별화한 뒤에만 논문·보고서에 사용하며, 인용 여부는 따로 확인합니다.\n· 참여를 원하지 않으시면 지금 말씀해 주세요. 인터뷰는 중단되고 자료는 즉시 삭제합니다.\n\n녹음과 인용에 동의하시는지 말씀해 주시면 감사하겠습니다.',
      'Before we begin, I would like to record this interview and use an AI assistant to transcribe it for the study.\n\n· The recording and transcript are used only within the scope approved by the IRB.\n· Names, institutions, locations and job titles are replaced with codes (P01) from the transcript onward.\n· Quotes are used in papers and reports only after de-identification, and I will check with you about quoting.\n· If you would rather not take part, tell me now. The interview stops and the material is deleted.\n\nPlease tell me whether you consent to recording and to being quoted.',
    ),
    sample: null,
    samples: { ko: 'ko-research', en: 'en-research' },
  },

  /* 3. 법률 · 노무 상담 ------------------------------------------------ */
  legal: {
    id: 'legal',
    icon: 'scale',
    label: cfg('법률·노무', 'Legal'),
    name: cfg('법률 · 노무 상담', 'Legal & labor consultation'),
    tagline: cfg(
      '사건 요지 · 핵심 쟁점 · 사실 타임라인 · 증거 체크리스트 · 확인 질문',
      'Case summary, issues, fact timeline, evidence checklist, follow-up questions',
    ),
    unit: cfg('사건', 'Case'),
    bracket: true,
    code: false,
    roles: {
      k: ROLE('상담자', 'Counselor', '상', 'C'),
      c: ROLE('의뢰인', 'Client', '의', 'Cl'),
      x: ROLE('상대방', 'Opposing party', '대', 'Op'),
    },
    roleOrder: ['k', 'c', 'x'],
    start: {
      h1: cfg('상담 한 번이면', 'One consultation'),
      h1b: cfg('쟁점이 잡혀요', 'and the issues are clear'),
      sub: cfg(
        '의뢰인·상대방·소속을 먼저 가리고, 사건 요지·핵심 쟁점·사실 타임라인과 필요 증거 체크리스트를 정리해요.',
        'De-identify the client and the other party first, then draft the case summary, issues, fact timeline and evidence checklist.',
      ),
      step3: cfg('쟁점 · 증거 확인', 'Review issues and evidence'),
      sample: cfg('노무 상담 샘플', 'A labor consultation sample'),
    },
    tabs: [
      { id: 'verbatim', title: cfg('축어록', 'Verbatim'), meta: 'turns' },
      { id: 'case', title: cfg('사건 정리', 'Case brief'), meta: cfg('쟁점 · 타임라인', 'Issues · timeline') },
      { id: 'evidence', title: cfg('증거 체크', 'Evidence'), meta: cfg('체크리스트', 'Checklist') },
      { id: 'followup', title: cfg('확인 질문', 'Questions'), meta: cfg('추가 확인', 'Follow-up') },
    ],
    outputs: [
      cfg('축어록 — [의뢰인] · [상대방] · [상담자]', 'Verbatim — client, opposing party, counselor'),
      cfg('사건 요지 · 핵심 쟁점 · 사실 타임라인', 'Case summary, key issues, fact timeline'),
      cfg('필요 증거 체크리스트', 'Evidence checklist'),
      cfg('추가 확인 질문', 'Follow-up questions'),
    ],
    consentShort: cfg('의뢰인에게 상담·녹음·기록 동의를 받았어요.', 'The client consented to the consultation, recording and notes.'),
    consent: cfg(
      '안녕하세요. 오늘 상담 내용을 정리하기 위해 녹음과 AI 보조 기록을 사용하려고 합니다.\n\n· 녹음은 상담 기록 작성 목적으로만 사용하고, 전사가 끝나면 원본은 삭제합니다.\n· 이름·연락처·회사명·상대방 정보는 기록에서 가린 뒤 정리합니다.\n· 정리된 기록은 제가 검토한 뒤 사건 검토 목적으로만 사용하며, 법적 판단을 대신하지 않습니다.\n· 녹음을 원하지 않으시면 지금 말씀해 주세요.\n\n동의 여부를 말씀해 주시면 감사하겠습니다.',
      'Before we start, I would like to record this consultation and use an AI assistant to help me organize it.\n\n· The recording is used only to prepare the consultation record and is deleted after transcription.\n· Names, contacts, employers and details about the other party are redacted.\n· I review the record myself; it supports case review and does not replace legal judgment.\n· If you would rather not be recorded, tell me now.\n\nPlease tell me whether that is alright with you.',
    ),
    samples: { ko: 'ko-legal', en: 'en-legal' },
  },

  /* 4. HR · 고충/퇴직 면담 -------------------------------------------- */
  hr: {
    id: 'hr',
    icon: 'briefcase',
    label: cfg('HR·면담', 'HR'),
    name: cfg('HR · 고충/퇴직 면담', 'HR grievance & exit interview'),
    tagline: cfg(
      '객관적 사실 타임라인 · 진술 요약/조서 초안 · 후속 조치 제안',
      'Fact timeline, statement summary / record draft, follow-up actions',
    ),
    unit: cfg('면담', 'Meeting'),
    bracket: true,
    code: false,
    roles: {
      k: ROLE('면담자', 'Interviewer', '면', 'I'),
      c: ROLE('대상자', 'Employee', '대', 'E'),
    },
    roleOrder: ['k', 'c'],
    start: {
      h1: cfg('면담 한 번이면', 'One meeting is'),
      h1b: cfg('조서 초안까지', 'enough for the record'),
      sub: cfg(
        '면담자·대상자를 가리고, 감정과 평가를 덜어낸 객관적 사실 타임라인과 진술 요약·후속 조치를 정리해요.',
        'De-identify both sides, then separate facts from feeling: an objective timeline, a statement summary and follow-up actions.',
      ),
      step3: cfg('사실 · 조치 확인', 'Review facts and actions'),
      sample: cfg('퇴직 면담 샘플', 'An exit interview sample'),
    },
    tabs: [
      { id: 'verbatim', title: cfg('축어록', 'Verbatim'), meta: 'turns' },
      { id: 'timeline', title: cfg('사실 타임라인', 'Fact timeline'), meta: cfg('시간순', 'Chronological') },
      { id: 'statement', title: cfg('진술 조서', 'Statement'), meta: cfg('조서 초안', 'Draft') },
      { id: 'followup', title: cfg('후속 조치', 'Follow-up'), meta: cfg('할 일', 'Actions') },
    ],
    outputs: [
      cfg('축어록 — [면담자] · [대상자]', 'Verbatim — interviewer, employee'),
      cfg('객관적 사실 타임라인', 'Objective fact timeline'),
      cfg('진술 요약 · 조서 초안', 'Statement summary and record draft'),
      cfg('후속 조치 제안', 'Suggested follow-up actions'),
    ],
    consentShort: cfg('대상자에게 면담·녹음·기록 동의를 받았어요.', 'The employee consented to the meeting, recording and record.'),
    consent: cfg(
      '안녕하세요. 오늘 면담 내용을 기록으로 남기기 위해 녹음과 AI 보조 정리를 사용하려고 합니다.\n\n· 녹음은 면담 기록 작성 목적으로만 사용하고, 전사가 끝나면 원본은 삭제합니다.\n· 이름·부서·직책 등 개인정보는 기록에서 가린 뒤 정리합니다.\n· 정리된 기록은 제가 검토한 뒤 인사 절차 목적으로만 사용합니다.\n· 녹음을 원하지 않으시면 지금 말씀해 주세요. 면담은 그대로 진행됩니다.\n\n동의 여부를 말씀해 주시면 감사하겠습니다.',
      'Before we start, I would like to record this meeting and use an AI assistant to help me write the record.\n\n· The recording is used only to prepare the meeting record and is deleted after transcription.\n· Names, teams and job titles are redacted.\n· I review the record myself and use it only for the HR process.\n· If you would rather not be recorded, tell me now; the meeting continues either way.\n\nPlease tell me whether that is alright with you.',
    ),
    samples: { ko: 'ko-hr', en: 'en-hr' },
  },

  /* 5. 입시 · 학원 상담 ------------------------------------------------ */
  edu: {
    id: 'edu',
    icon: 'book',
    label: cfg('입시·학원', 'Admissions'),
    name: cfg('입시 · 학원 상담', 'Admissions & tutoring consultation'),
    tagline: cfg(
      '학생 강약점 진단 · 학부모 안내문 · 맞춤 커리큘럼 제안',
      'Student strengths & gaps, parent summary, tailored curriculum',
    ),
    unit: cfg('상담', 'Consultation'),
    bracket: true,
    code: false,
    roles: {
      k: ROLE('컨설턴트', 'Consultant', '컨', 'Co'),
      c: ROLE('학생', 'Student', '학', 'S'),
      x: ROLE('학부모', 'Parent', '학부', 'P'),
    },
    roleOrder: ['k', 'c', 'x'],
    start: {
      h1: cfg('상담 한 번이면', 'One consultation'),
      h1b: cfg('커리큘럼까지', 'and the plan is ready'),
      sub: cfg(
        '학생·학부모를 가리고, 강약점 진단부터 학부모 안내문·맞춤 커리큘럼까지 한 번에 정리해요.',
        'De-identify the student and parent, then produce a strengths/gaps diagnosis, a parent summary and a tailored curriculum.',
      ),
      step3: cfg('진단 · 계획 확인', 'Review diagnosis and plan'),
      sample: cfg('입시 상담 샘플', 'An admissions consultation sample'),
    },
    tabs: [
      { id: 'verbatim', title: cfg('축어록', 'Verbatim'), meta: 'turns' },
      { id: 'diagnosis', title: cfg('강약점 진단', 'Diagnosis'), meta: cfg('강점 · 약점', 'Strengths · gaps') },
      { id: 'parents', title: cfg('학부모 안내', 'Parent note'), meta: cfg('복사 전송', 'Copy & send') },
      { id: 'plan', title: cfg('커리큘럼', 'Curriculum'), meta: cfg('맞춤 계획', 'Tailored plan') },
    ],
    outputs: [
      cfg('축어록 — [학생] · [학부모] · [컨설턴트]', 'Verbatim — student, parent, consultant'),
      cfg('학생 강약점 진단', 'Student strengths and gaps'),
      cfg('학부모 안내용 요약문 — 바로 복사', 'Parent summary — copy and send'),
      cfg('맞춤 커리큘럼 제안', 'Tailored curriculum proposal'),
    ],
    consentShort: cfg('학생·학부모에게 상담·녹음·기록 동의를 받았어요.', 'The student and parent consented to the consultation, recording and notes.'),
    consent: cfg(
      '안녕하세요. 오늘 상담 내용을 기록으로 남기기 위해 녹음과 AI 보조 정리를 사용하려고 합니다.\n\n· 녹음은 상담 기록 작성 목적으로만 사용하고, 전사가 끝나면 원본은 삭제합니다.\n· 학생·학부모 이름, 학교, 학원, 지역은 기록에서 가린 뒤 정리합니다.\n· 정리된 기록은 제가 검토한 뒤 상담·커리큘럼 안내목적으로만 사용합니다.\n· 녹음을 원하지 않으시면 지금 말씀해 주세요.\n\n동의 여부를 말씀해 주시면 감사하겠습니다.',
      'Before we start, I would like to record this consultation and use an AI assistant to help me write the notes.\n\n· The recording is used only to prepare the consultation record and is deleted after transcription.\n· Student and parent names, schools, academies and districts are redacted.\n· I review the notes myself and use them only for the consultation and curriculum guidance.\n· If you would rather not be recorded, tell me now.\n\nPlease tell me whether that is alright with you.',
    ),
    samples: { ko: 'ko-edu', en: 'en-edu' },
  },
};

/* ── 화자 라벨 ───────────────────────────────────────────────
 * k = 기록하는 사람, c = 주 대상, x = 그 밖의 등장인물,
 * u = 화자 미분리(빠른정리 엔진 — 화자분리를 하지 않는 엔진의 결과).
 * 전사 결과가 s3·P02·spk2 같은 다른 id를 써도 모드 역할에 맞는 라벨을 만듭니다.
 * 라벨은 화면·Word·PDF·Markdown·TXT·JSON·CSV가 모두 이 함수를 통해 읽습니다.
 */

const UNLABELED = ROLE('화자 미분리', 'Unlabeled', '미', 'U');

/** 모드에 3번째 역할(x)이 없을 때 쓸 기본 이름 */
const EXTRA_ROLE = {
  counseling: ROLE('참여자', 'Participant', '참', 'Pt'),
  research: ROLE('참여자', 'Participant', '참', 'P'),
  legal: ROLE('상대방', 'Opposing party', '대', 'Op'),
  hr: ROLE('참석자', 'Attendee', '참', 'At'),
  edu: ROLE('학부모', 'Parent', '학부', 'P'),
};

export function modeConfig(mode) {
  return MODES[mode] || MODES[DEFAULT_MODE];
}

/** 그 밖의 등장인물 역할 — 모드에 x 가 있으면 그것, 없으면 모드별 기본 이름 */
export function extraRole(mode) {
  const m = modeConfig(mode);
  return m.roles.x || EXTRA_ROLE[m.id] || m.roles.c;
}

function bracketed(m, label) {
  return m.bracket ? `[${label}]` : label;
}

/** 참여자 코드 다음 번호 — P01 → P02 (자릿수 유지) */
function nextCode(session, extra) {
  const base = String((session && session.client && session.client.code) || 'P01');
  const hit = /^(.*?)(\d+)$/.exec(base);
  const head = hit ? hit[1] : 'P';
  const num = hit ? Number(hit[2]) : 1;
  const width = hit ? hit[2].length : 2;
  return `${head}${String(num + extra).padStart(width, '0')}`;
}

/**
 * 이 기록에 등장하는 모든 화자의 표시 이름.
 * { k: '상담자', c: '내담자', x: '참여자', s4: '참여자 2', u: '화자 미분리' }
 */
export function buildSpeakerLabels(mode, lang, session) {
  const m = modeConfig(mode);
  const out = {};
  out.k = roleLabel(mode, lang, 'k');
  const cBase = m.roles.c.label[lang];
  out.c = bracketed(m, m.code ? `${cBase} ${nextCode(session, 0)}` : cBase);
  out.u = UNLABELED.label[lang];

  const order = [];
  const add = (sp) => {
    const key = sp == null ? '' : String(sp);
    if (!key || key === 'k' || key === 'c' || key === 'u' || order.includes(key)) return;
    order.push(key);
  };
  ((session && session.turns) || []).forEach((turn) => add(turn && turn.sp));
  ((session && session.speakers) || []).forEach((sp) => add(sp && sp.id));

  order.forEach((sp, i) => {
    const custom = ((session && session.speakers) || []).find((s) => s && String(s.id) === sp && s.label);
    if (custom) { out[sp] = bracketed(m, String(custom.label)); return; }
    if (m.code) { out[sp] = bracketed(m, `${cBase} ${nextCode(session, i + 1)}`); return; }
    const base = extraRole(mode).label[lang];
    out[sp] = bracketed(m, i === 0 ? base : `${base} ${i + 1}`);
  });
  return out;
}

export function isMode(mode) {
  return MODE_IDS.includes(mode);
}

/** 화자 역할 라벨 — bracket 모드면 [의뢰인] 처럼 대괄호로 감쌉니다. */
export function roleLabel(mode, lang, sp) {
  const m = modeConfig(mode);
  if (sp === 'u') return UNLABELED.label[lang];
  const r = m.roles[sp] || extraRole(mode);
  return bracketed(m, r.label[lang]);
}

export function roleShort(mode, lang, sp) {
  if (sp === 'u') return UNLABELED.short[lang];
  const m = modeConfig(mode);
  const r = m.roles[sp] || extraRole(mode);
  return r.short[lang];
}

/** 참여자 코드 (연구 모드 P01) — 없으면 빈 문자열 */
export function participantCode(mode, session) {
  if (!modeConfig(mode).code) return '';
  return (session && session.client && session.client.code) || 'P01';
}

/** 화자 이름 + 코드: [참여자 P01] · 등장 순서대로 P02, P03… */
export function speakerTag(mode, lang, sp, session) {
  const key = sp == null || sp === '' ? 'c' : String(sp);
  const labels = buildSpeakerLabels(mode, lang, session);
  return labels[key] || roleLabel(mode, lang, key);
}

/** 탭 목록 — 첫 탭은 늘 축어록, 나머지 3개가 모드별 결과물입니다. */
export function modeTabs(mode) {
  return modeConfig(mode).tabs;
}

/* ── 프롬프트 · JSON 스키마 ─────────────────────────────────────────── */

const CLINICAL_SCHEMA = {
  techniques: [{ i: 'turn index (int)', technique: 'one label from the allowed list' }],
  note: {
    headline: 'one-line session title',
    chief: 'presenting concern, 2-3 sentences',
    focus: 'session focus, 2-3 sentences',
    s: ['client-reported content, quote where possible'],
    o: ['clinician observation, affect, process'],
    a: ['assessment / hypothesis — never a definitive diagnosis'],
    p: ['plan'],
    response: ['how the client responded in session'],
    emotions: [{ label: 'affect', intensity: '1-10', note: 'evidence' }],
    interventions: [{ t: 'timestamp', name: 'technique', note: 'intent' }],
    risk: 'risk screening result',
    next: ['next session plan'],
    consentNote: 'consent and use note',
  },
  concept: {
    headline: 'conceptualization title',
    sections: [{ title: 'section title', items: ['...'], hypothesis: 'boolean (optional)', caution: 'boolean (optional)' }],
    questions: ['3 supervision questions'],
  },
};

const RESEARCH_SCHEMA = {
  summary: '3-4 sentence interview summary in the researcher’s neutral voice',
  profile: {
    context: 'de-identified participant context (age band, role type, experience length — never a name)',
    sampling: 'how the participant was sampled, if stated',
    note: 'one line a reader needs before the quotes',
  },
  coding: [{ i: 'turn index (int)', codes: ['1-3 short open codes in the participant’s language, e.g. 경력불안, 대안탐색'] }],
  themes: [
    {
      title: 'theme name (3-8 words)',
      definition: 'what this theme captures, 1-2 sentences',
      codes: ['open codes grouped here'],
      quotes: [{ i: 'turn index (int)', text: 'verbatim quote, no paraphrase' }],
    },
  ],
  categories: {
    headline: 'category draft headline',
    sections: [{ title: 'category / axis', items: ['properties and dimensions, with turn indices'], kind: 'condition | action | consequence | meaning' }],
  },
  probes: [{ text: 'a probing question the researcher could ask in the next round', why: 'what gap it fills, citing a turn', theme: 'theme title' }],
};

const STRUCTURED_SCHEMA = {
  headline: 'one-line title for this record',
  summary: '3-5 sentence neutral summary of the consultation',
  issues: [{ text: 'one issue / statement / strength / gap', kind: 'issue | statement | strength | weakness' }],
  timeline: [{ time: 'HH:MM or date as spoken', text: 'what happened — fact only, no interpretation', source: 'client | other | counselor | unknown' }],
  checklist: [{ text: 'an evidence item or follow-up action, concrete and checkable' }],
  letter: 'a parent-facing summary paragraph in plain, respectful language (education mode only)',
  curriculum: [{ title: 'session or week', text: 'what to do, how often, and what completion looks like' }],
  questions: [{ text: 'a follow-up question to confirm or fill a gap' }],
};

export function jsonSchema(mode) {
  if (mode === 'research') return RESEARCH_SCHEMA;
  if (mode === 'legal' || mode === 'hr' || mode === 'edu') return STRUCTURED_SCHEMA;
  return CLINICAL_SCHEMA;
}

function speakerLine(mode, lang, sp) {
  const tag = speakerTag(mode, lang, sp, { client: { code: 'P01' } });
  return tag;
}

const DISCLAIMER = {
  legal: {
    ko: '이 기록은 상담 내용을 정리한 것이며 법률 자문이 아니다. 단정적 결론 대신 확인이 필요한 쟁점과 증거를 적는다.',
    en: 'This record organizes the consultation; it is not legal advice. Write issues and evidence to verify, not conclusions.',
  },
  hr: {
    ko: '평가·감정·추측을 사실처럼 쓰지 않는다. “누가 무엇을 언제 했는가”만 타임라인에 적고, 평가는 진술 요약에 출처와 함께 둔다.',
    en: 'Never present evaluation or guesswork as fact. The timeline holds only who did what and when; interpretation stays in the statement summary with its source.',
  },
  edu: {
    ko: '학생을 낙인찍지 않는다. 관찰 가능한 강점과 보완점만 적고, 학부모 안내문은 존중하는 말로 쓴다. 합격을 보장하지 않는다.',
    en: 'Do not label the student. Record observable strengths and gaps only; the parent note stays respectful. Never promise admission.',
  },
};

/** 모드별 시스템 프롬프트 — 파이프라인이 mode 에 따라 고릅니다. */
export function systemPrompt(mode, lang, format) {
  const m = modeConfig(mode);
  const schema = jsonSchema(mode);
  if (lang === 'ko') {
    const head = [
      `너는 ${m.name.ko} 기록을 정리하는 보조자다.`,
      '입력은 이미 비식별화된 축어록이다. 새로운 고유명사를 만들어내지 말 것.',
      '축어록에 없는 내용을 지어내지 말고, 근거가 약하면 "확인 필요"라고 쓴다.',
    ];
    if (mode === 'counseling') {
      return [
        ...head,
        '한국상담심리학회·한국상담학회 수련 형식에 맞추되, 진단을 단정하지 않고 가설로만 쓴다.',
        `일지 형식은 ${String(format || 'soap').toUpperCase()}이며, s/o/a/p 는 형식과 무관하게 사실에 따라 채운다.`,
        '아래 JSON 스키마로만 답한다:',
        JSON.stringify(schema),
      ].join('\n');
    }
    if (mode === 'research') {
      return [
        ...head,
        '너는 질적 연구(근거이론·현상학) 코딩을 돕는 연구 보조자다.',
        `화자는 [${m.roles.k.label.ko}]=연구자, [${m.roles.c.label.ko}]=참여자다. 인용구는 참여자 발화에서만 고른다.`,
        '개방 코딩은 참여자의 말을 요약한 1~3단어 태그로 붙이고, 테마는 3~5개로 묶는다. 테마마다 인용구를 2개 이상 넣는다.',
        '인용구는 발화를 그대로 옮기고(따옴표 안), 타임스탬프 대신 발화 인덱스를 적는다. 해석과 인용을 섞지 않는다.',
        '범주화 초안은 조건·행동/상호작용·결과·의미의 축으로 잡는다. 탐침 질문은 5개, 각 질문이 어떤 공백을 메우는지 적는다.',
        '아래 JSON 스키마로만 답한다:',
        JSON.stringify(schema),
      ].join('\n');
    }
    return [
      ...head,
      `너는 ${m.name.ko} 기록 보조자다. 화자는 ${speakerLine(mode, 'ko', 'k')} · ${speakerLine(mode, 'ko', 'c')}${m.roles.x ? ` · ${speakerLine(mode, 'ko', 'x')}` : ''}다.`,
      DISCLAIMER[mode].ko,
      'summary 는 사실과 요지를 3~5문장으로. timeline 은 시간·사실·출처만. checklist 는 확인 가능한 항목으로.',
      mode === 'legal' ? '증거 체크리스트에는 문서·기록·진술·기한을 구체적으로 적는다.' : '',
      mode === 'hr' ? '조서 초안은 “진술에 따르면” 형식으로, 감정 표현은 인용으로만 남긴다.' : '',
      mode === 'edu' ? 'letter 는 학부모에게 바로 보낼 수 있는 3~5문장. curriculum 은 주차별로 구체적으로.' : '',
      '아래 JSON 스키마로만 답한다:',
      JSON.stringify(schema),
    ].filter(Boolean).join('\n');
  }
  const head = [
    `You are a documentation assistant for ${m.name.en}.`,
    'The input is already de-identified. Do not invent new proper nouns.',
    'Do not invent content that is not supported by the transcript; write "needs verification" when evidence is thin.',
  ];
  if (mode === 'counseling') {
    return [
      ...head,
      'Write in the register of an English-language clinical progress note. Do not give a definitive diagnosis; use hypothesis language.',
      `The requested progress-note format is ${String(format || 'soap').toUpperCase()}. Fill s/o/a/p with facts regardless of format.`,
      'Answer only with JSON matching this schema:',
      JSON.stringify(schema),
    ].join('\n');
  }
  if (mode === 'research') {
    return [
      ...head,
      'You assist with qualitative coding (grounded theory and phenomenology).',
      `Speakers are [${m.roles.k.label.en}] (researcher) and [${m.roles.c.label.en}] (participant). Quotes come from participant turns only.`,
      'Attach 1-3 short open codes to participant turns, group them into 3-5 themes, and give each theme at least two verbatim quotes.',
      'Keep quotes exact and cite the turn index instead of a timestamp. Never mix interpretation into a quote.',
      'Draft categories along condition, action/interaction, consequence and meaning. Give five probing questions, each naming the gap it fills.',
      'Answer only with JSON matching this schema:',
      JSON.stringify(schema),
    ].join('\n');
  }
  return [
    ...head,
    `You write records for ${m.name.en}. Speakers are ${speakerLine(mode, 'en', 'k')}, ${speakerLine(mode, 'en', 'c')}${m.roles.x ? ` and ${speakerLine(mode, 'en', 'x')}` : ''}.`,
    DISCLAIMER[mode].en,
    'The summary is 3-5 factual sentences. The timeline holds time, fact and source only. The checklist holds checkable items.',
    mode === 'legal' ? 'Name documents, records, statements and deadlines concretely in the checklist.' : '',
    mode === 'hr' ? 'Write the record as “according to the statement”; keep emotion only as quotation.' : '',
    mode === 'edu' ? 'The letter is 3-5 sentences a parent can receive as written. The curriculum is week by week and concrete.' : '',
    'Answer only with JSON matching this schema:',
    JSON.stringify(schema),
  ].filter(Boolean).join('\n');
}

/** 탐침 질문 재생성(연구 모드) 프롬프트 */
export function probesPrompt(lang, focus) {
  const base = lang === 'ko'
    ? [
        '너는 질적 연구의 후속 인터뷰를 설계하는 연구 보조자다. 아래 (비식별화된) 축어록과 이미 뽑은 테마를 보고, 다음 인터뷰에서 물을 탐침 질문을 3~5개 만든다.',
        focus ? `연구자가 덧붙인 초점: ${focus}` : '',
        '질문은 열린 질문으로, 이미 나온 답을 반복하지 않는다. 각 질문에 왜 필요한지(어떤 테마의 공백인지) 한 줄로 붙인다.',
        '아래 JSON 스키마로만 답한다:',
      ]
    : [
        'You design follow-up qualitative interviews. Read the de-identified transcript and the themes already drawn, then write 3-5 probing questions for the next round.',
        focus ? `The researcher adds: ${focus}` : '',
        'Open questions only; do not repeat answers already given. Attach one line on why each question is needed (which theme gap it fills).',
        'Answer only with JSON matching this schema:',
      ];
  return base.filter(Boolean).join('\n') + '\n' + JSON.stringify({ probes: RESEARCH_SCHEMA.probes });
}

/** 내보내기 파일 제목 */
export function exportTitle(mode, lang) {
  const titles = {
    counseling: cfg('상담 기록', 'Session record'),
    research: cfg('인터뷰 분석', 'Interview analysis'),
    legal: cfg('상담 사건 정리', 'Consultation case brief'),
    hr: cfg('면담 기록', 'Meeting record'),
    edu: cfg('입시 상담 기록', 'Admissions consultation'),
  };
  return (titles[mode] || titles.counseling)[lang];
}
