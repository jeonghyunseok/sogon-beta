/** 연구·인터뷰 모드 패널 — 요약·테마 매트릭스 · 질적 분석 · 탐침 질문 */
import { t, L, formatDate } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { modeConfig, roleLabel, speakerTag } from '../lib/modes.js';
import { esc } from './shell.js';
import { ed, addBtn, delBtn, mSeg } from './fields.js';

const plain = (state, text) => esc(state.masker ? state.masker.maskText(text) : text);

export function researchSummary(state) {
  const lang = state.lang;
  const s = state.session;
  const r = s.research || {};
  const themes = r.themes || [];

  const themeCards = themes.map((th, idx) => `
    <section class="theme" data-theme="${esc(th.id)}">
      <header class="theme-h">
        <span class="theme-no">${String(idx + 1).padStart(2, '0')}</span>
        <div class="theme-t">
          ${ed(state, `research/themes/${th.id}/title`, th.title || '', 'theme-title')}
          ${ed(state, `research/themes/${th.id}/definition`, th.definition || '', 'theme-def')}
        </div>
        <span class="theme-n">${th.quotes.length} ${esc(L(lang, '인용', 'quotes'))}</span>
      </header>
      <div class="codes">${(th.codes || []).map((c) => `<span class="code">${esc(c)}</span>`).join('')}</div>
      <table class="qtable">
        <thead>
          <tr>
            <th>${esc(L(lang, '핵심 인용구', 'Key quote'))}</th>
            <th class="q-time">${esc(L(lang, '시간', 'Time'))}</th>
            <th class="q-turn">${esc(L(lang, '발화', 'Turn'))}</th>
          </tr>
        </thead>
        <tbody>
          ${th.quotes.map((q) => `<tr>
            <td class="q-text">“${mSeg(state, q.text)}”</td>
            <td class="q-time">${esc(q.t || '—')}</td>
            <td class="q-turn">${q.i + 1}</td>
          </tr>`).join('')}
        </tbody>
      </table>
    </section>`).join('');

  return `
  <article class="sheet" id="doc-summary">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '인터뷰 요약 · 테마 매트릭스', 'Interview summary · theme matrix'))}</div>
        <h2>${esc(s.client?.label || '')} · ${esc(t(lang, 'sess.no'))} ${s.sessionNo}</h2>
        <div class="doc-meta">${esc(formatDate(s.date, lang))} ${esc(s.time || '')} · ${esc(s.durationLabel || '')} · ${esc(s.setting || '')}</div>
      </div>
      <span class="tag draft">${esc(L(lang, 'IRB 비식별', 'IRB de-identified'))}</span>
    </header>

    <section class="dsec">
      <h3>${esc(L(lang, '인터뷰 요약', 'Interview summary'))}</h3>
      ${ed(state, 'research/summary', r.summary || '', 'p lead')}
    </section>

    <section class="dsec profile">
      <div class="sub"><span>${esc(L(lang, '참여자 프로필 (비식별)', 'Participant profile (de-identified)'))}</span>
        <em>${esc(s.client?.code || 'P01')}</em></div>
      <dl class="pmeta">
        <dt>${esc(L(lang, '맥락', 'Context'))}</dt>
        <dd>${ed(state, 'research/profile/context', r.profile?.context || '', 'p')}</dd>
        <dt>${esc(L(lang, '표집', 'Sampling'))}</dt>
        <dd>${ed(state, 'research/profile/sampling', r.profile?.sampling || '', 'p')}</dd>
        <dt>${esc(L(lang, '한 줄 메모', 'One-line note'))}</dt>
        <dd>${ed(state, 'research/profile/note', r.profile?.note || '', 'p')}</dd>
      </dl>
    </section>

    <div class="sub themes-title"><span>${esc(L(lang, '핵심 주제', 'Themes'))}</span><em>${themes.length}</em></div>
    ${themes.length
      ? themeCards
      : `<div class="pending"><span>${icon('info', 'sm')} ${esc(L(lang, '아직 테마를 뽑지 않았습니다. 전송 전 점검에서 마스킹을 확인하고 분석을 시작하세요.', 'No themes yet. Check the redaction in the audit, then run the analysis.'))}</span>
         <button class="btn ink" data-action="modal:audit">${esc(t(lang, 'audit.send'))}</button></div>`}
  </article>`;
}

export function researchAnalysis(state) {
  const lang = state.lang;
  const r = state.session.research || {};
  const c = r.categories || { headline: '', sections: [] };

  const sections = (c.sections || []).map((sec) => `
    <section class="dsec">
      <h3>
        ${ed(state, `research/categories/sections/${sec.id}/title`, sec.title || '', 'h3-ed')}
        ${sec.kind ? `<span class="tag kind">${esc(sec.kind)}</span>` : ''}
      </h3>
      <ul class="items">
        ${(sec.items || []).map((i) => `<li class="it">${ed(state, `research/categories/sections/${sec.id}/items/${i.id}/text`, i.text || '', 'it-txt')}${delBtn(lang, `research/categories/sections/${sec.id}/items/${i.id}`)}</li>`).join('')}
      </ul>
      ${addBtn(lang, `research/categories/sections/${sec.id}/items`)}
    </section>`).join('');

  return `
  <article class="sheet" id="doc-analysis">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '질적 분석 · 범주화 초안', 'Qualitative analysis · category draft'))}</div>
        ${ed(state, 'research/categories/headline', c.headline || '', 'doc-h2')}
        <div class="doc-meta">${esc(L(lang, '근거이론 · 현상학 기반 초안 — 연구자의 판단으로 확정하세요.', 'Grounded theory / phenomenology draft — final judgment is the researcher’s.'))}</div>
      </div>
      <span class="tag draft">${esc(t(lang, 'concept.draft'))}</span>
    </header>
    ${sections || `<div class="pending"><span>${icon('info', 'sm')} ${esc(L(lang, '범주화 초안이 아직 없습니다. 테마 탭에서 분석을 시작하세요.', 'No category draft yet. Start the analysis from the audit.'))}</span>
      <button class="btn ink" data-action="modal:audit">${esc(t(lang, 'audit.send'))}</button></div>`}
  </article>`;
}

export function researchProbes(state) {
  const lang = state.lang;
  const r = state.session.research || {};
  const probes = r.probes || [];
  const p = state.probes || {};

  return `
  <article class="sheet" id="doc-probes">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '후속 인터뷰 · 탐침 질문', 'Next interview · probing questions'))}</div>
        <h2>${esc(L(lang, '다음 인터뷰에서 물을 것', 'What to ask next round'))}</h2>
        <div class="doc-meta">${esc(L(lang, '테마의 공백을 메우는 열린 질문입니다. 그대로 읽지 말고 연구자의 말로 다듬어 쓰세요.', 'Open questions that fill a gap in the themes. Rewrite them in your own voice before asking.'))}</div>
      </div>
      <span class="tag draft">${esc(L(lang, '초안', 'Draft'))}</span>
    </header>

    <ol class="probes">
      ${probes.map((q, i) => `<li class="probe">
        <span class="probe-no">${i + 1}</span>
        <div class="probe-body">
          ${ed(state, `research/probes/${q.id}/text`, q.text || '', 'probe-t')}
          <div class="probe-why">${icon('info', 'xs')}${ed(state, `research/probes/${q.id}/why`, q.why || '', 'probe-why-t')}</div>
          ${q.theme ? `<span class="code">${esc(q.theme)}</span>` : ''}
        </div>
        ${delBtn(lang, `research/probes/${q.id}`)}
      </li>`).join('') || `<li class="muted">${esc(L(lang, '아직 질문이 없습니다. 아래에서 초점을 적고 제안을 받아 보세요.', 'No questions yet. Add a focus below and ask for suggestions.'))}</li>`}
    </ol>
    ${addBtn(lang, 'research/probes')}

    <div class="coach-ask">
      <div class="ask-row">
        <input id="probe-input" type="text" value="${esc(p.focus || '')}" placeholder="${esc(L(lang, '더 파고들고 싶은 초점 (예: 제도적 장벽을 더)', 'A focus to dig into (e.g. institutional barriers)'))}" spellcheck="false">
        <button class="btn ink" data-action="probe:ask">${icon('arrowRight', 'sm')} ${esc(L(lang, '질문 제안', 'Suggest'))}</button>
        <button class="mini" data-action="probe:more">${icon('refresh', 'xs')} ${esc(L(lang, '더', 'More'))}</button>
      </div>
      <p class="fhint">${esc(L(lang, '무료 AI·내 키가 연결되어 있으면 테마와 축어록을 읽고 더 구체적인 질문을 만듭니다(마스킹된 발화만 전송).', 'With the free AI or your key, it reads the themes and transcript for more specific questions (redacted turns only).'))}</p>
      ${p.loading ? `<div class="coach-loading"><span class="spin"></span><span>${esc(L(lang, '질문을 다시 고르는 중…', 'Picking new questions…'))}</span></div>` : ''}
      ${p.error ? `<div class="note-box soft"><b>${icon('info', 'xs')} ${esc(L(lang, '초안으로 대신했습니다', 'Used a local draft instead'))}</b><p>${esc(p.error)}</p></div>` : ''}
    </div>
  </article>`;
}

/* ── 인쇄용 연구 문서 ───────────────────────────────────── */

export function researchPrint(state) {
  const s = state.session;
  const lang = state.lang;
  const r = s.research || {};
  const m = modeConfig('research');
  const spk = (sp) => speakerTag('research', lang, sp, s);
  const M = (x) => plain(state, x);
  const num = (t) => t;

  const turns = (s.turns || []).map((x) => `
    <div class="pt ${x.sp === 'k' ? 'k' : x.sp === 'c' ? 'c' : 'x'}">
      <div class="pt-h"><span class="ptm">${esc(x.t)}</span> ${esc(spk(x.sp))}${(x.codes || []).length ? ` · ${esc(x.codes.join(' / '))}` : ''}</div>
      <div class="pt-b">${M(x.text)}</div>
    </div>`).join('');

  const themes = (r.themes || []).map((th, i) => `
    <h4>${i + 1}. ${M(th.title)}</h4>
    <p>${M(th.definition)}</p>
    <p class="psub">${esc((th.codes || []).join(' · '))}</p>
    <table>
      <thead><tr><th>${esc(L(lang, '인용구', 'Quote'))}</th><th>${esc(L(lang, '시간', 'Time'))}</th></tr></thead>
      <tbody>${(th.quotes || []).map((q) => `<tr><td>“${M(q.text)}”</td><td>${esc(q.t || '—')}</td></tr>`).join('')}</tbody>
    </table>`).join('');

  const cats = (r.categories?.sections || []).map((sec) => `
    <h4>${M(sec.title)}${sec.kind ? ` · ${esc(sec.kind)}` : ''}</h4>
    <ul>${(sec.items || []).map((i) => `<li>${M(i.text)}</li>`).join('')}</ul>`).join('');

  const probes = (r.probes || []).map((q, i) => `<li>${M(q.text)}${q.why ? ` — ${M(q.why)}` : ''}</li>`).join('');

  return `
  <div id="printroot">
    <section class="pdoc">
      <div class="p-head">
        <div class="p-brand">${esc(lang === 'ko' ? '소곤 · 연구 인터뷰' : 'Sogon · Research interview')}</div>
        <h2>${esc(s.client?.label || '')} · ${esc(m.unit[lang])} ${s.sessionNo}</h2>
        <div class="p-meta">${esc(formatDate(s.date, lang))} ${esc(s.time || '')} · ${esc(s.durationLabel || '')} · ${esc(s.setting || '')}</div>
      </div>
      <h3>${esc(L(lang, '연구 축어록', 'Research verbatim'))}</h3>
      ${turns}
    </section>
    <section class="pdoc">
      <div class="p-head"><h2>${esc(L(lang, '인터뷰 요약 · 테마', 'Summary · themes'))}</h2></div>
      <p>${M(r.summary)}</p>
      <h4>${esc(L(lang, '참여자 프로필 (비식별)', 'Participant profile (de-identified)'))}</h4>
      <p>${esc(s.client?.code || 'P01')} · ${M(r.profile?.context)} · ${M(r.profile?.sampling)}</p>
      ${themes || `<p class="muted">${esc(L(lang, '테마 없음', 'No themes'))}</p>`}
    </section>
    <section class="pdoc">
      <div class="p-head"><h2>${esc(L(lang, '질적 분석 · 탐침 질문', 'Analysis · probing questions'))}</h2></div>
      <h4>${M(r.categories?.headline)}</h4>
      ${cats}
      <h4>${esc(L(lang, '후속 인터뷰 질문', 'Probing questions'))}</h4>
      <ol>${probes}</ol>
    </section>
    <p class="p-note">${esc(t(lang, 'doc.aiNote'))} · ${esc(t(lang, 'doc.redacted'))}</p>
  </div>`;
}
