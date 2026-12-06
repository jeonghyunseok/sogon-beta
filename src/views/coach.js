/** 상담 기법 코치 패널 — 대화형 제안 카드 */
import { t, L } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { esc } from './shell.js';
import { ANGLES, angleLabel } from '../lib/coach.js';
import { SPEAKER } from '../model.js';
import { sogonAvatar } from '../lib/sogon.js';

const exLine = (lang, e) => {
  const sp = SPEAKER[lang] || SPEAKER.ko;
  const who = e.sp === 'c' ? sp.c : sp.k;
  return `<div class="ex ${e.sp === 'c' ? 'c' : 'k'}">
    <span class="ex-who">${esc(who)}</span>
    <p class="ex-text">${esc(e.text)}</p>
  </div>`;
};

function card(state, lang, c, i) {
  const added = (state.session?.note?.next || []).some((n) => n.text === c.plan);
  return `
  <section class="ccard" data-card="${esc(c.id)}">
    <div class="cc-head">
      <span class="cc-tag">${esc(c.tag || '')}</span>
      <h3>${esc(c.name)}</h3>
      <span class="cc-src">${c.source === 'llm' ? esc(L(lang, '이 회기 기준', 'From this session')) : esc(L(lang, '기법 사전', 'Technique library'))}</span>
    </div>
    <p class="cc-why">${esc(c.why)}</p>
    <div class="cc-ex">${(c.examples || []).map((e) => exLine(lang, e)).join('')}</div>
    <div class="cc-foot">
      <button class="btn ink sm" data-action="coach:use:${esc(c.id)}" ${added ? 'disabled' : ''}>
        ${icon(added ? 'check' : 'plus', 'sm')} ${esc(added ? L(lang, '계획에 들어갔습니다', 'Added to the plan') : L(lang, '다음 회기 계획에 추가', 'Add to next-session plan'))}
      </button>
      <button class="mini" data-action="coach:more:${esc(c.id)}">${icon('refresh', 'xs')} ${esc(L(lang, '다른 각도로 제안받기', 'Suggest another angle'))}</button>
    </div>
  </section>`;
}

export function coachPanel(state) {
  const lang = state.lang;
  const s = state.session;
  const co = state.coach || { cards: [], thread: [], angle: 'default', loading: false, source: 'demo' };

  const thread = (co.thread || [])
    .map((m) => `<div class="msg ${m.role === 'user' ? 'user' : 'ai'}">
      ${m.role === 'ai' ? sogonAvatar(30) : ''}
      <p>${esc(m.text)}</p>
    </div>`)
    .join('');

  const summary = co.summary
    ? `<div class="msg ai">${sogonAvatar(30)}<p>${esc(co.summary)}</p></div>`
    : '';

  return `
  <article class="sheet coach" id="doc-coach">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '상담 기법 제안', 'Suggested techniques'))}</div>
        <h2>${esc(L(lang, '다음 회기에 써볼 장면', 'What to try next session'))}</h2>
        <div class="doc-meta">${esc(L(lang, '축어록에서 읽은 근거 · 제안은 초안입니다. 상담자의 판단이 먼저입니다.', 'Grounded in this transcript · these are drafts; your clinical judgment comes first.'))}</div>
      </div>
      <span class="tag draft">${esc(L(lang, '제안', 'Draft'))}</span>
    </header>

    <div class="coach-thread">${summary}${thread}</div>

    ${co.loading ? `<div class="coach-loading"><span class="spin"></span><span>${esc(L(lang, '이 회기의 장면을 다시 읽고 있습니다…', 'Re-reading the session…'))}</span></div>` : ''}

    ${co.error ? `<div class="note-box soft"><b>${icon('info', 'xs')} ${esc(L(lang, '기본 제안으로 대신했습니다', 'Showing library suggestions instead'))}</b><p>${esc(co.error)}</p></div>` : ''}

    <div class="coach-cards">
      ${(co.cards || []).length
        ? co.cards.map((c, i) => card(state, lang, c, i)).join('')
        : `<p class="muted coach-empty">${esc(L(lang, '이 각도에서 새로 제안할 기법이 없습니다. 상황을 한 줄 적어 주세요.', 'No further suggestions in this angle. Describe the situation in a line.'))}</p>`}
    </div>

    <div class="coach-ask">
      <div class="chips" role="group" aria-label="${esc(L(lang, '상황 선택', 'Choose a situation'))}">
        ${ANGLES.map((a) => `<button class="chip-btn ${co.angle === a.id ? 'on' : ''}" data-action="coach:angle:${a.id}">${esc(a[lang === 'en' ? 'en' : 'ko'])}</button>`).join('')}
      </div>
      <div class="ask-row">
        <input id="coach-input" type="text" value="${esc(co.note || '')}" placeholder="${esc(L(lang, '상황을 한 줄로 (예: 내담자가 또 “모르겠다”고만 합니다)', 'Describe the situation (e.g. the client keeps saying “I don’t know”)'))}" spellcheck="false">
        <button class="btn ink" data-action="coach:ask">${icon('arrowRight', 'sm')} ${esc(L(lang, '제안받기', 'Suggest'))}</button>
      </div>
      <p class="fhint">${esc(L(lang, '키가 연결되어 있으면 이 장면을 모델에 보내 더 구체적인 제안을 받습니다(마스킹된 발화만 전송).', 'With a connected key this focus goes to the model for a more specific suggestion (redacted turns only).'))}</p>
    </div>
  </article>`;
}
