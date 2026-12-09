/** 법률·HR·입시 모드 패널 — 모드별 결과 탭을 같은 구조로 그립니다. */
import { t, L, formatDate } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { modeConfig, roleLabel } from '../lib/modes.js';
import { esc } from './shell.js';
import { ed, addBtn, delBtn, mSeg, rowEditBtn } from './fields.js';

const blank = (state, text) => esc(state.masker ? state.masker.maskText(text) : text);

const SOURCE = {
  ko: { client: '의뢰인', other: '상대방', counselor: '상담자', unknown: '진술' },
};

function sourceLabel(mode, lang, source) {
  const m = modeConfig(mode);
  if (source === 'client') return m.roles.c.label[lang];
  if (source === 'other') return roleLabel(mode, lang, 'x').replace(/^\[|\]$/g, '');
  if (source === 'counselor') return m.roles.k.label[lang];
  return '';
}

/* 탭별 섹션 — 모드마다 세 가지 결과물을 나눠 담습니다. */
const LAYOUT = {
  legal: {
    case: [
      { key: 'summary', type: 'para' },
      { key: 'issues', type: 'list', title: '핵심 쟁점' },
      { key: 'timeline', type: 'timeline', title: '사실 타임라인' },
    ],
    evidence: [{ key: 'checklist', type: 'check', title: '필요 증거 체크리스트' }],
    followup: [{ key: 'questions', type: 'questions', title: '추가 확인 질문' }],
  },
  hr: {
    timeline: [{ key: 'timeline', type: 'timeline', title: '객관적 사실 타임라인' }],
    statement: [
      { key: 'summary', type: 'para', title: '진술 요약' },
      { key: 'issues', type: 'list', title: '진술에서 확인된 내용' },
    ],
    followup: [{ key: 'checklist', type: 'check', title: '후속 조치 제안' }],
  },
  edu: {
    diagnosis: [
      { key: 'issues', type: 'split', title: '강점과 보완점' },
      { key: 'summary', type: 'para', title: '종합 소견' },
    ],
    parents: [{ key: 'letter', type: 'letter', title: '학부모 안내용 요약문' }],
    plan: [
      { key: 'curriculum', type: 'cards', title: '맞춤 커리큘럼' },
      { key: 'questions', type: 'questions', title: '추가로 확인할 것' },
    ],
  },
};

function para(state, key, value) {
  return ed(state, `structured/${key}`, value || '', 'p');
}

function list(state, lang, key, title, items) {
  return `
    <ul class="items">
      ${(items || []).map((i) => `<li class="it">${ed(state, `structured/${key}/${i.id}/text`, i.text || '', 'it-txt')}${delBtn(lang, `structured/${key}/${i.id}`)}</li>`).join('')}
    </ul>
    ${addBtn(lang, `structured/${key}`)}`;
}

function timeline(state, lang, mode, items) {
  return `
    <table class="qtable timeline">
      <thead><tr>
        <th class="t-time">${esc(L(lang, '시간', 'Time'))}</th>
        <th>${esc(L(lang, '사실', 'Fact'))}</th>
        <th class="t-src">${esc(L(lang, '출처', 'Source'))}</th>
      </tr></thead>
      <tbody>
        ${(items || []).map((x) => `<tr data-row="structured/timeline/${x.id}">
          <td class="t-time">${ed(state, `structured/timeline/${x.id}/time`, x.time || '', 'tl-time', { pencil: false })}</td>
          <td>${ed(state, `structured/timeline/${x.id}/text`, x.text || '', 'tl-text', { pencil: false })}</td>
          <td class="t-src">
            ${x.source ? `<span class="code">${esc(sourceLabel(mode, lang, x.source))}</span>` : ''}
            ${rowEditBtn(state, `structured/timeline/${x.id}/text`)}
          </td>
        </tr>`).join('') || `<tr><td colspan="3" class="muted">${esc(L(lang, '아직 정리된 사실이 없습니다.', 'No facts recorded yet.'))}</td></tr>`}
      </tbody>
    </table>
    ${addBtn(lang, 'structured/timeline', L(lang, '사실 추가', 'Add fact'))}`;
}

function checklist(state, lang, items) {
  return `
    <ul class="checklist">
      ${(items || []).map((i) => `<li class="ck">
        <span class="ck-box">${icon('check', 'xs')}</span>
        ${ed(state, `structured/checklist/${i.id}/text`, i.text || '', 'ck-txt')}
        ${delBtn(lang, `structured/checklist/${i.id}`)}
      </li>`).join('')}
    </ul>
    ${addBtn(lang, 'structured/checklist', L(lang, '항목 추가', 'Add item'))}`;
}

function letter(state, lang, value) {
  return `
    <div class="letter">
      ${ed(state, 'structured/letter', value || '', 'p letter-body')}
      <button class="btn ink" data-action="copy:letter">${icon('copy', 'sm')} ${esc(L(lang, '학부모에게 보낼 문구 복사', 'Copy the parent note'))}</button>
      <p class="fhint">${esc(L(lang, '이름·학교·지역은 가린 채로 복사됩니다. 보내기 전에 한 번 더 확인하세요.', 'Copies with names, schools and districts redacted. Give it one more read before sending.'))}</p>
    </div>`;
}

function cards(state, lang, items) {
  return `
    <div class="curric">
      ${(items || []).map((x, i) => `<section class="cu" data-row="structured/curriculum/${x.id}">
        <span class="cu-no">${String(i + 1).padStart(2, '0')}</span>
        <div class="cu-b">
          ${ed(state, `structured/curriculum/${x.id}/title`, x.title || '', 'cu-t', { pencil: false })}
          ${ed(state, `structured/curriculum/${x.id}/text`, x.text || '', 'cu-text', { pencil: false })}
        </div>
        ${rowEditBtn(state, `structured/curriculum/${x.id}/text`)}
        ${delBtn(lang, `structured/curriculum/${x.id}`)}
      </section>`).join('')}
    </div>
    ${addBtn(lang, 'structured/curriculum', L(lang, '주차 추가', 'Add a week'))}`;
}

function questions(state, lang, items) {
  return `
    <ol class="qs">
      ${(items || []).map((q, i) => `<li class="q"><span class="q-no">${i + 1}</span>${ed(state, `structured/questions/${q.id}/text`, q.text || '', 'q-t')}${delBtn(lang, `structured/questions/${q.id}`)}</li>`).join('')}
    </ol>
    ${addBtn(lang, 'structured/questions', L(lang, '질문 추가', 'Add question'))}`;
}

function split(state, lang, items) {
  const groups = [
    { kind: 'strength', label: L(lang, '강점', 'Strengths'), cls: 'good' },
    { kind: 'weakness', label: L(lang, '보완할 점', 'Gaps'), cls: 'warn' },
  ];
  const rest = (items || []).filter((i) => !groups.some((g) => g.kind === i.kind));
  return `
    ${groups.map((g) => `<div class="sub"><span>${esc(g.label)}</span><em>${(items || []).filter((i) => i.kind === g.kind).length}</em></div>
      <ul class="items split ${g.cls}">
        ${(items || []).filter((i) => i.kind === g.kind).map((i) => `<li class="it"><span class="dot-s"></span>${ed(state, `structured/issues/${i.id}/text`, i.text || '', 'it-txt')}${delBtn(lang, `structured/issues/${i.id}`)}</li>`).join('')}
      </ul>`).join('')}
    ${rest.length ? `<div class="sub"><span>${esc(L(lang, '그 밖의 관찰', 'Other observations'))}</span></div>
      <ul class="items">${rest.map((i) => `<li class="it">${ed(state, `structured/issues/${i.id}/text`, i.text || '', 'it-txt')}${delBtn(lang, `structured/issues/${i.id}`)}</li>`).join('')}</ul>` : ''}
    ${addBtn(lang, 'structured/issues', L(lang, '관찰 추가', 'Add observation'))}`;
}

function section(state, lang, mode, sec) {
  const st = state.session.structured || {};
  const value = st[sec.key];
  const title = sec.title ? esc(sec.title) : '';
  const body = sec.type === 'para'
    ? para(state, sec.key, value)
    : sec.type === 'timeline'
      ? timeline(state, lang, mode, value)
      : sec.type === 'check'
        ? checklist(state, lang, value)
        : sec.type === 'letter'
          ? letter(state, lang, value)
          : sec.type === 'cards'
            ? cards(state, lang, value)
            : sec.type === 'questions'
              ? questions(state, lang, value)
              : sec.type === 'split'
                ? split(state, lang, value)
                : list(state, lang, sec.key, title, value);
  return `<section class="dsec${sec.type === 'para' ? ' leadsec' : ''}">${title ? `<h3>${title}</h3>` : ''}${body}</section>`;
}

export function structuredPanel(state, tabId) {
  const lang = state.lang;
  const s = state.session;
  const mode = s.mode || state.mode;
  const st = s.structured || {};
  const layout = LAYOUT[mode] || LAYOUT.legal;
  const secs = layout[tabId] || [];
  const tab = (modeConfig(mode).tabs || []).find((x) => x.id === tabId) || {};
  const kicker = {
    legal: L(lang, '법률·노무 상담 기록', 'Legal consultation record'),
    hr: L(lang, 'HR 면담 기록', 'HR meeting record'),
    edu: L(lang, '입시 상담 기록', 'Admissions consultation record'),
  }[mode] || '';

  return `
  <article class="sheet" id="doc-${esc(tabId)}">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(kicker)} · ${esc(tab.title ? tab.title[lang] : '')}</div>
        ${ed(state, 'structured/headline', st.headline || '', 'doc-h2')}
        <div class="doc-meta">${esc(s.client?.label || '')} · ${esc(t(lang, 'sess.no'))} ${s.sessionNo} · ${esc(formatDate(s.date, lang))}</div>
      </div>
      <span class="tag draft">${esc(L(lang, '비식별 · 초안', 'De-identified · draft'))}</span>
    </header>

    ${secs.length
      ? secs.map((sec) => section(state, lang, mode, sec)).join('')
      : `<div class="pending"><span>${icon('info', 'sm')} ${esc(L(lang, '아직 분석하지 않았습니다.', 'Not analyzed yet.'))}</span>
         <button class="btn ink" data-action="modal:audit">${esc(t(lang, 'audit.send'))}</button></div>`}

    <p class="doc-foot">${esc(mode === 'legal'
      ? L(lang, '이 기록은 상담 내용을 정리한 것이며 법률 자문이 아닙니다. 제출 전에 자격 있는 전문가의 검토를 받으세요.', 'This record organizes the consultation and is not legal advice. Have a qualified professional review it before use.')
      : mode === 'hr'
        ? L(lang, '평가와 사실을 구분해 기록했습니다. 인사 조치 전에 당사자에게 확인할 내용을 남겨 두세요.', 'Facts and evaluation are kept separate. Leave the points to verify with the employee before any HR action.')
        : L(lang, '합격을 보장하지 않는 상담 초안입니다. 학생·학부모와 함께 확인한 뒤 사용하세요.', 'A consultation draft that promises no admission outcome. Review it with the student and parent.'))}</p>
  </article>`;
}

/* ── 인쇄용 문서 ─────────────────────────────────────────── */

export function structuredPrint(state) {
  const s = state.session;
  const lang = state.lang;
  const mode = s.mode || state.mode;
  const m = modeConfig(mode);
  const st = s.structured || {};
  const M = (x) => blank(state, x);
  const layout = LAYOUT[mode] || LAYOUT.legal;
  const allSecs = Object.values(layout).flat();

  const body = allSecs.map((sec) => {
    const value = st[sec.key];
    const title = sec.title ? `<h4>${esc(sec.title)}</h4>` : '';
    if (sec.type === 'para' || sec.type === 'letter') return `${title}<p>${M(value || '')}</p>`;
    if (sec.type === 'list') return `${title}<ul>${(value || []).map((i) => `<li>${M(i.text)}</li>`).join('')}</ul>`;
    if (sec.type === 'timeline') return `${title}<table><thead><tr><th>${esc(L(lang, '시간', 'Time'))}</th><th>${esc(L(lang, '사실', 'Fact'))}</th><th>${esc(L(lang, '출처', 'Source'))}</th></tr></thead><tbody>${(value || []).map((x) => `<tr><td>${M(x.time)}</td><td>${M(x.text)}</td><td>${esc(sourceLabel(mode, lang, x.source))}</td></tr>`).join('')}</tbody></table>`;
    if (sec.type === 'check') return `${title}<ul>${(value || []).map((i) => `<li>[ ] ${M(i.text)}</li>`).join('')}</ul>`;
    if (sec.type === 'cards') return `${title}${(value || []).map((x) => `<p><b>${M(x.title)}</b> — ${M(x.text)}</p>`).join('')}`;
    if (sec.type === 'questions') return `${title}<ol>${(value || []).map((q) => `<li>${M(q.text)}</li>`).join('')}</ol>`;
    if (sec.type === 'split') {
      const order = mode === 'edu' ? ['strength', 'weakness'] : [];
      return `${title}${(value || []).length ? `<ul>${(value || []).map((i) => `<li>${i.kind ? `[${esc(i.kind === 'strength' ? '강점' : '보완')}] ` : ''}${M(i.text)}</li>`).join('')}</ul>` : ''}`;
    }
    return '';
  }).join('');

  return `
  <div id="printroot">
    <section class="pdoc">
      <div class="p-head">
        <div class="p-brand">${esc(lang === 'ko' ? `소곤 · ${m.name.ko}` : `Sogon · ${m.name.en}`)}</div>
        <h2>${esc(st.headline || s.client?.label || '')}</h2>
        <div class="p-meta">${esc(s.client?.label || '')} · ${esc(m.unit[lang])} ${s.sessionNo} · ${esc(formatDate(s.date, lang))} ${esc(s.time || '')} · ${esc(s.durationLabel || '')}</div>
      </div>
      ${body}
      <p class="p-note">${esc(t(lang, 'doc.aiNote'))} · ${esc(t(lang, 'doc.redacted'))}</p>
    </section>
  </div>`;
}
