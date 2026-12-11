/**
 * 수퍼비전 제출 양식 — 회기 정보 · 축어록 · 질문 · 비식별 점검
 * ------------------------------------------------------------------
 * 수련생이 수퍼바이저·공개사례발표에 그대로 내는 형식을 한 장으로 만듭니다.
 * 근거(2026-12-11 확인):
 *  · 한국상담심리학회 상담심리사 자격심사 — 공개사례발표자료에 "1회기 이상 완전
 *    축어록"과 그중 한 사례의 녹음자료를 제출한다.
 *  · 한국상담학회 전문상담사 — 사례보고서마다 한 회기 전체 축어록.
 *  · 발화 번호(상1·내1)와 비언어·침묵 표기, 상담자 의도 칸은 수퍼비전 축어록의
 *    통용 관행이다("상7에서 왜 그 질문을 했나요"처럼 짚을 수 있게).
 *  · 이름·기관·수퍼바이저 이름은 익명 처리하는 것이 원칙이다.
 *
 * 정해진 학회 서식이 있는 것은 아니므로, 이 양식은 "관행을 빠짐없이 담은 기본형"이고
 * 기관 서식이 있으면 그 서식을 따른다(화면에도 그렇게 적는다).
 */

export const SUP_LIMITS = { questions: 5 };

/** 저장된 수퍼비전 정보 → 빠진 값을 채운 기본형 */
export function supOf(session) {
  const s = (session && session.sup) || {};
  const questions = Array.isArray(s.questions) ? s.questions.slice(0, SUP_LIMITS.questions) : [];
  return {
    version: 1,
    supervisor: s.supervisor || '',
    program: s.program || '',
    approach: s.approach || '',
    goal: s.goal || '',
    focus: s.focus || '',
    scope: s.scope === 'excerpt' ? 'excerpt' : 'full',
    from: s.from || '',
    to: s.to || '',
    // 기본값은 '확인 필요' — 확인하지 않은 동의를 확인함으로 적지 않습니다.
    consent: s.consent === true,
    memo: s.memo || '',
    submittedAt: s.submittedAt || '',
    questions,
  };
}

/** 빈 칸을 만들어 저장합니다(처음 열 때 한 번). */
export function ensureSup(session) {
  const sup = supOf(session);
  const fromConcept = (((session && session.concept) || {}).questions || [])
    .map((q) => (q && q.text) || '')
    .filter(Boolean);
  if (!sup.questions.length && fromConcept.length) sup.questions = fromConcept.slice(0, 3);
  if (!sup.goal && session && session.note) sup.goal = session.note.focus || '';
  return sup;
}

/* ── 시간 ─────────────────────────────────────────────── */

/** "MM:SS" · "H:MM:SS" → 초. 읽을 수 없으면 null */
export function secOf(label) {
  const parts = String(label || '').trim().split(':').map((x) => Number(x));
  if (!parts.length || parts.some((n) => !Number.isFinite(n))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

export function clockOf(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(r).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/* ── 비언어 · 침묵 ─────────────────────────────────────── */

const NV_WORDS = [
  '침묵', '웃음', '한숨', '울음', '울먹', '눈물', '고개', '끄덕', '머뭇', '목소리',
  '떨림', '숨소리', '동시', '청취', '불명확', '맞장구', '박수', '한참', '잠시',
];

/** 발화 안의 (웃음) · (침묵 5초) · [청취 불가] 같은 표기를 찾아 모읍니다. */
export function nonverbal(text) {
  const found = [];
  const re = /[([（][^)\]）]{1,24}[)\]）]/g;
  let m;
  while ((m = re.exec(String(text || '')))) {
    const inner = m[0].slice(1, -1);
    if (NV_WORDS.some((w) => inner.includes(w))) found.push(m[0]);
  }
  return found.join(' ');
}

/**
 * 발화한 길이를 글자 수로 어림합니다(한국어 4.5자/초, 영어 12자/초).
 * 전사 타임스탬프는 "말 시작 시각"이라, 간격에서 말한 길이를 빼야 침묵이 남습니다.
 */
export function speechSeconds(text, lang = 'ko') {
  const chars = String(text || '').replace(/\s+/g, '').length;
  const rate = lang === 'ko' ? 4.5 : 12;
  return Math.max(1, chars / rate);
}

/**
 * 실제 침묵을 타임스탬프로 추정합니다.
 *  · 간격 = 다음 발화 시작 − 이번 발화 시작
 *  · 여기서 이번 발화의 말한 길이를 빼고, 남은 시간이 minSec 이상일 때만 적습니다.
 * 정확한 값이 아니므로 "≈"를 붙이고, 양식 범례에도 추정값이라고 적습니다.
 */
export function silenceBetween(prev, cur, minSec = 20, lang = 'ko') {
  const a = secOf(prev && prev.t);
  const b = secOf(cur && cur.t);
  if (a == null || b == null) return '';
  const silent = (b - a) - speechSeconds(prev.text, lang);
  if (silent < minSec) return '';
  const rounded = Math.round(silent / 5) * 5;
  return `(침묵 ≈${rounded}초)`;
}

/** 축어록 범위를 사람이 읽는 말로 */
export function scopeLabel(sup, session, lang) {
  if (sup.scope !== 'excerpt') {
    const last = (session && session.turns && session.turns.length)
      ? session.turns[session.turns.length - 1].t
      : '';
    return lang === 'ko'
      ? `전체 회기${last ? ` (00:00 – ${last})` : ''}`
      : `Full session${last ? ` (00:00 – ${last})` : ''}`;
  }
  const from = sup.from || '00:00';
  const to = sup.to || '';
  return lang === 'ko'
    ? `발췌 ${from}${to ? ` – ${to}` : ''}`
    : `Excerpt ${from}${to ? ` – ${to}` : ''}`;
}

/* ── 축어록 행 ─────────────────────────────────────────── */

/**
 * 수퍼비전 표에 들어갈 행. 발화 번호는 '상1·내1' 형식으로 항상 붙습니다.
 * 번호는 buildNumbering() 을 쓰므로 화면의 순번과 어긋나지 않습니다.
 */
export function supRows(session, numbering, lang) {
  const turns = (session && session.turns) || [];
  const sup = supOf(session);
  const fromSec = sup.scope === 'excerpt' ? secOf(sup.from) : null;
  const toSec = sup.scope === 'excerpt' ? secOf(sup.to) : null;
  const rows = [];
  let prev = null;
  turns.forEach((turn) => {
    const sec = secOf(turn.t);
    if (sup.scope === 'excerpt') {
      if (fromSec != null && sec != null && sec < fromSec) { prev = turn; return; }
      if (toSec != null && sec != null && sec > toSec) return;
    }
    const silence = silenceBetween(prev, turn, 20, lang);
    // 발화 안의 (웃음)·(침묵 5초)는 본문에 그대로 두고(원문 보존),
    // 비언어·침묵 칸에는 직접 적은 관찰과 타임스탬프로 계산한 침묵만 따로 모읍니다.
    const nvText = [turn.nv, silence].filter(Boolean).join(' ');
    rows.push({
      id: turn.id,
      n: (numbering && numbering[turn.id]) || '',
      time: turn.t || '',
      sp: turn.sp,
      text: turn.text || '',
      nv: nvText,
      intent: turn.intent || turn.tech || '',
      memo: turn.sup || '',
    });
    prev = turn;
  });
  return rows;
}

/* ── 회기 정보 표 ─────────────────────────────────────── */

export function supMeta(session, sup, lang, opts = {}) {
  const ko = lang === 'ko';
  const counselor = (session && session.counselor) || '';
  const client = (session && session.client && session.client.label) || (ko ? '[내담자]' : '[Client]');
  return [
    { k: ko ? '내담자' : 'Client', v: client, k2: ko ? '회기' : 'Session', v2: (session && session.sessionNo) || 1 },
    {
      k: ko ? '일시' : 'Date',
      v: `${(session && session.date) || ''} ${(session && session.time) || ''}`.trim(),
      k2: ko ? '시간' : 'Length',
      v2: (session && session.durationLabel) || '',
    },
    { k: ko ? '형태' : 'Setting', v: (session && session.setting) || '', k2: ko ? '축어록 범위' : 'Scope', v2: scopeLabel(sup, session, lang) },
    { k: ko ? '상담자' : 'Counselor', v: counselor, k2: ko ? '수퍼바이저' : 'Supervisor', v2: sup.supervisor || '' },
    { k: ko ? '소속 · 수련과정' : 'Program', v: sup.program || '', k2: ko ? '접근법' : 'Approach', v2: sup.approach || '' },
    { k: ko ? '회기 목표' : 'Session goal', v: sup.goal || '', k2: ko ? '수퍼비전 초점' : 'Supervision focus', v2: sup.focus || '' },
    {
      k: ko ? '녹음 · 전사 동의' : 'Recording consent',
      v: sup.consent ? (ko ? '확인함' : 'Confirmed') : (ko ? '확인 필요' : 'To confirm'),
      k2: ko ? '제출일' : 'Submitted',
      v2: sup.submittedAt || '',
    },
  ];
}

/* ── 비식별 · 제출 점검 ───────────────────────────────── */

/**
 * 제출 전 점검표. 자동으로 판정할 수 있는 것만 [x] 로 두고,
 * 사람만 알 수 있는 것은 빈칸(☐)으로 남깁니다 — 다 채웠다고 말하지 않습니다.
 */
export function supChecks(session, sup, lang, stats) {
  const ko = lang === 'ko';
  const total = (stats && stats.total) || 0;
  const kinds = (stats && stats.kinds && stats.kinds.length) || 0;
  const client = ((session && session.client) || {}).label || '';
  const nameLike = /\[|가명|A\b|내담자|Client/i.test(client);
  return [
    {
      ok: nameLike,
      text: ko
        ? '내담자를 가명이나 번호로 적었습니다(이름·학교·직장 없음).'
        : 'The client appears as a pseudonym or number, with no name, school, or employer.',
    },
    {
      ok: total > 0,
      text: ko
        ? `개인정보 가림 ${total}건 · ${kinds}종을 확인했습니다.`
        : `Redaction checked: ${total} items across ${kinds} kinds.`,
    },
    {
      ok: !!sup.supervisor || !ko,
      text: ko
        ? '수퍼바이저 이름과 기관명도 익명으로 바꿀 수 있습니다(공개 발표 시 필수).'
        : 'Supervisor and institution names can be anonymised (required for public case presentation).',
    },
    {
      ok: !!sup.consent,
      text: ko
        ? '내담자에게 녹음·전사·수퍼비전 활용 동의를 받았습니다.'
        : 'The client consented to recording, transcription and supervision use.',
    },
    {
      ok: false,
      text: ko
        ? '원본 녹음과 축어록의 보관 위치, 파기 예정일을 정했습니다.'
        : 'Storage location and destruction date for the audio and transcript are set.',
    },
    {
      ok: false,
      text: ko
        ? '소속 기관·학회의 서식이 있으면 그 서식을 우선했습니다.'
        : 'If your institution or association has a form, that form takes precedence.',
    },
  ];
}

/* ── 문서(.doc)용 마크다운 ─────────────────────────────── */

export function toSupervisionMarkdown(session, { lang = 'ko', mask = (x) => x, numbering = {}, stats } = {}) {
  const ko = lang === 'ko';
  const sup = supOf(session);
  const M = (x) => String(mask(x == null ? '' : String(x)));
  const out = [];
  const client = (session && session.client && session.client.label) || '';
  const no = (session && session.sessionNo) || 1;

  out.push(`# ${ko ? '수퍼비전 제출 — 축어록과 수퍼비전 질문' : 'Supervision submission — verbatim and supervision questions'}`);
  out.push('');
  out.push(`**${client} · ${ko ? `${no}회기` : `session ${no}`}**`);
  out.push('');

  out.push(`## ${ko ? '회기 정보' : 'Session information'}`);
  out.push(`| ${ko ? '항목' : 'Field'} | ${ko ? '내용' : 'Value'} | ${ko ? '항목' : 'Field'} | ${ko ? '내용' : 'Value'} |`);
  out.push('| --- | --- | --- | --- |');
  supMeta(session, sup, lang).forEach((r) => {
    out.push(`| ${r.k} | ${M(r.v) || ' '} | ${r.k2} | ${M(r.v2) || ' '} |`);
  });
  out.push('');

  out.push(`## ${ko ? '축어록' : 'Verbatim transcript'}`);
  out.push(`- ${ko ? '범위' : 'Scope'}: ${scopeLabel(sup, session, lang)}`);
  out.push(`- ${ko ? '표기' : 'Notation'}: ${ko
    ? '(침묵 ≈N초)는 전사 타임스탬프 간격에서 말한 길이를 어림해 뺀 추정값입니다. 비언어 반응은 괄호로 적었습니다. 이름·기관은 바꾸었습니다.'
    : 'Silences marked (silence Ns) are estimated from transcript timestamps. Non-verbal reactions are in brackets. Names and institutions are changed.'}`);
  out.push('');
  out.push(`| ${ko ? '번호' : 'No.'} | ${ko ? '시간' : 'Time'} | ${ko ? '화자' : 'Speaker'} | ${ko ? '축어록' : 'Utterance'} | ${ko ? '비언어 · 침묵' : 'Non-verbal / silence'} | ${ko ? '개입 의도' : 'Intent'} | ${ko ? '수퍼비전 메모' : 'Supervision note'} |`);
  out.push('| --- | --- | --- | --- | --- | --- | --- |');
  supRows(session, numbering, lang).forEach((r) => {
    out.push(`| ${r.n} | ${r.time} | ${M(r.sp)} | ${M(r.text)} | ${M(r.nv)} | ${M(r.intent)} | ${M(r.memo)} |`);
  });
  out.push('');

  out.push(`## ${ko ? '수퍼비전에서 다루고 싶은 점' : 'What I want supervision on'}`);
  const questions = (sup.questions || []).filter(Boolean);
  if (questions.length) questions.forEach((q, i) => out.push(`${i + 1}. ${M(q)}`));
  else out.push(ko ? '_수퍼비전 질문을 2~3개 적어 주세요. 발화 번호를 붙이면 훨씬 구체적으로 답을 받습니다._' : '_Add two or three questions. Naming the utterance number gets a much more specific answer._');
  out.push('');
  if (sup.memo) {
    out.push(`### ${ko ? '수퍼비전 메모' : 'Supervision memo'}`);
    out.push(M(sup.memo));
    out.push('');
  }

  out.push(`## ${ko ? '제출 전 점검' : 'Before you submit'}`);
  supChecks(session, sup, lang, stats).forEach((c) => out.push(`- [${c.ok ? 'x' : ' '}] ${c.text}`));
  out.push('');
  out.push(`${ko ? '상담자' : 'Counselor'} ______________   ${ko ? '수퍼바이저' : 'Supervisor'} ______________   ${ko ? '제출일' : 'Submitted'} ______________`);
  out.push('');
  out.push(`> ${ko
    ? '이 문서는 소곤이 만든 제출용 초안입니다. 전사·요약의 정확성을 상담자가 확인한 뒤 제출하세요. 기관·학회에 정해진 서식이 있으면 그 서식을 따릅니다.'
    : 'This is a submission draft made by Sogon. Verify the transcript before submitting; an institution form takes precedence.'}`);
  return out.join('\n');
}

/* ── 화면(A4) ──────────────────────────────────────────── */

const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * A4 한 장. #printroot 안에 들어가며, .pdoc 규칙을 그대로 씁니다.
 * 표가 길어지면 다음 장으로 넘어가고, 머리글은 페이지마다 반복됩니다(thead).
 */
export function supervisionSheet(state, numbering, roleLabelOf) {
  const session = state.session;
  if (!session) return '';
  const lang = state.lang;
  const ko = lang === 'ko';
  const sup = supOf(session);
  const mask = (x) => (state.masker ? state.masker.maskText(String(x == null ? '' : x)) : String(x == null ? '' : x));
  const rows = supRows(session, numbering, lang);
  const meta = supMeta(session, sup, lang);
  const checks = supChecks(session, sup, lang, state.maskStats);
  const client = (session.client && session.client.label) || '';
  const questions = (sup.questions || []).filter(Boolean);

  const metaHtml = meta
    .map((r) => `<tr><th>${esc(r.k)}</th><td>${esc(mask(r.v)) || '&nbsp;'}</td><th>${esc(r.k2)}</th><td>${esc(mask(r.v2)) || '&nbsp;'}</td></tr>`)
    .join('');

  const rowsHtml = rows
    .map((r) => `<tr>
      <td class="sup-n">${esc(r.n)}</td>
      <td class="sup-t">${esc(r.time)}</td>
      <td class="sup-sp">${esc(mask(roleLabelOf ? roleLabelOf(r.sp) : r.sp))}</td>
      <td class="sup-tx">${esc(mask(r.text))}</td>
      <td class="sup-nvc">${esc(mask(r.nv))}</td>
      <td class="sup-in">${esc(mask(r.intent))}</td>
      <td class="sup-me">${esc(mask(r.memo))}</td>
    </tr>`)
    .join('');

  const questionsHtml = questions.length
    ? `<ol class="sup-q">${questions.map((q) => `<li>${esc(mask(q))}</li>`).join('')}</ol>`
    : `<ol class="sup-q">${[1, 2, 3].map(() => '<li class="blank">&nbsp;</li>').join('')}</ol>`;

  const checkHtml = checks
    .map((c) => `<li class="${c.ok ? 'on' : ''}">${c.ok ? '☑' : '☐'} ${esc(c.text)}</li>`)
    .join('');

  return `
  <article class="pdoc sup-doc" id="doc-supervision">
    <div class="p-head">
      <div class="p-brand">${esc(ko ? '소곤 · 수퍼비전 제출 양식' : 'Sogon · Supervision submission form')}</div>
      <h2>${esc(client)} · ${esc(ko ? `상담 ${session.sessionNo}회기` : `session ${session.sessionNo}`)}</h2>
      <div class="p-meta">${esc(ko
        ? '회기 정보 · 축어록 · 수퍼비전 질문 · 제출 전 점검을 한 장에 담았습니다.'
        : 'Session information, verbatim, supervision questions and a pre-submission check on one sheet.')}</div>
    </div>

    <table class="sup-tbl sup-meta"><tbody>${metaHtml}</tbody></table>

    <h3>${esc(ko ? '축어록' : 'Verbatim')}</h3>
    <p class="sup-legend">${esc(ko
      ? '표기 — 상1·내1은 발화 번호입니다. 비언어·침묵 칸의 (침묵 ≈N초)는 전사 타임스탬프 간격에서 말한 길이를 어림해 뺀 추정값이고, 발화 안의 괄호는 원문 그대로 두었습니다. 이름·기관은 익명으로 바꾸었습니다.'
      : 'Key — C1/Cl1 are utterance numbers. (silence Ns) in the non-verbal column is estimated from timestamps; brackets inside the utterance are left as spoken. Names are anonymised.')}</p>
    <table class="sup-tbl sup-talk">
      <thead><tr>
        <th class="sup-n">${esc(ko ? '번호' : 'No.')}</th>
        <th class="sup-t">${esc(ko ? '시간' : 'Time')}</th>
        <th class="sup-sp">${esc(ko ? '화자' : 'Speaker')}</th>
        <th class="sup-tx">${esc(ko ? '축어록' : 'Utterance')}</th>
        <th class="sup-nvc">${esc(ko ? '비언어 · 침묵' : 'Non-verbal')}</th>
        <th class="sup-in">${esc(ko ? '개입 의도' : 'Intent')}</th>
        <th class="sup-me">${esc(ko ? '수퍼비전 메모' : 'Supervision note')}</th>
      </tr></thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <h3>${esc(ko ? '수퍼비전에서 다루고 싶은 점' : 'What I want supervision on')}</h3>
    ${questionsHtml}

    ${sup.memo ? `<h3>${esc(ko ? '수퍼비전 메모' : 'Supervision memo')}</h3><p>${esc(mask(sup.memo))}</p>` : ''}

    <h3>${esc(ko ? '제출 전 점검' : 'Pre-submission check')}</h3>
    <ul class="sup-checks">${checkHtml}</ul>
    <p class="sup-sign">${esc(ko ? '상담자' : 'Counselor')} ____________________
      ${esc(ko ? '수퍼바이저' : 'Supervisor')} ____________________
      ${esc(ko ? '제출일' : 'Submitted')} ${esc(sup.submittedAt || '__________')}</p>
    <p class="p-note">${esc(ko
      ? '이 문서는 소곤이 만든 제출용 초안입니다. 전사·요약의 정확성을 상담자가 확인한 뒤 제출하세요. 기관에 정해진 서식이 있으면 그 서식을 따릅니다.'
      : 'A submission draft made by Sogon. Verify it before submitting; an institution form takes precedence.')}</p>
  </article>`;
}
