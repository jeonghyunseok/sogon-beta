/** 모달 · 잠금 화면 · 토스트 */
import { t, L, money } from '../i18n.js';
import { icon, mark } from '../lib/icons.js';
import { esc } from './shell.js';
import { BUILTIN, labelOf } from '../lib/masking.js';
import { documentView } from './work.js';
import { betaModal, installModal, legalModal, legalFooter } from './beta.js';

const backdrop = (inner, cls = '') => `<div class="overlay ${cls}" data-action="modal:close">${inner}</div>`;

const head = (lang, title, sub) => `
  <div class="m-head">
    <div>
      <h2>${esc(title)}</h2>
      ${sub ? `<p>${esc(sub)}</p>` : ''}
    </div>
    <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
  </div>`;

export function modal(state) {
  const lang = state.lang;
  switch (state.modal) {
    case 'settings': return settingsModal(state, lang);
    case 'pii': return piiModal(state, lang);
    case 'audit': return auditModal(state, lang);
    case 'security': return securityModal(state, lang);
    case 'pricing': return pricingModal(state, lang);
    case 'export': return exportModal(state, lang);
    case 'docview': return docModal(state, lang);
    case 'consent': return consentModal(state, lang);
    case 'menu': return menuModal(state, lang);
    case 'dialog': return dialogModal(state, lang);
    case 'copy': return copyModal(state, lang);
    case 'beta': return betaModal(state);
    case 'install': return installModal(state);
    case 'legal': return legalModal(state);
    default: return '';
  }
}

/* ── 설정 ───────────────────────────────────────────────── */

function settingsModal(state, lang) {
  const s = state.settings;
  const hint = s.transport === 'puter' ? t(lang, 'settings.puterNote') : s.transport === 'byok' ? t(lang, 'settings.keyHint2') : t(lang, 'settings.proxyHint');
  const body = `
    ${head(lang, t(lang, 'settings.title'), t(lang, 'settings.sub'))}
    <div class="m-body">
      <div class="field">
        <label>${esc(t(lang, 'settings.transport'))}</label>
        <div class="seg wide three">
          <button class="${s.transport === 'puter' ? 'on' : ''}" data-action="set:transport:puter">${esc(t(lang, 'settings.puter'))}</button>
          <button class="${s.transport === 'byok' ? 'on' : ''}" data-action="set:transport:byok">${esc(t(lang, 'settings.byok'))}</button>
          <button class="${s.transport === 'proxy' ? 'on' : ''}" data-action="set:transport:proxy">${esc(t(lang, 'settings.proxy'))}</button>
        </div>
        <p class="fhint">${esc(hint)}</p>
      </div>

      ${s.transport === 'byok' ? `
      <div class="field">
        <label for="set-key">${esc(t(lang, 'settings.key'))} <em>${esc(t(lang, 'settings.keyHint'))}</em></label>
        <input id="set-key" type="password" autocomplete="off" spellcheck="false" value="${esc(s.apiKey || '')}" placeholder="sk-...">
      </div>` : ''}

      ${s.transport === 'proxy' ? `
      <div class="field">
        <label for="set-proxy">${esc(t(lang, 'settings.proxyUrl'))} <em>${esc(t(lang, 'settings.proxyHint'))}</em></label>
        <input id="set-proxy" type="text" value="${esc(s.proxyBase || '/api')}" spellcheck="false">
      </div>` : ''}

      <div class="two">
        <div class="field">
          <label for="set-stt">${esc(t(lang, 'settings.stt'))}</label>
          <select id="set-stt">
            ${['gpt-4o-transcribe-diarize', 'gpt-4o-transcribe', 'gpt-4o-mini-transcribe*', 'whisper-1'].map((m) => `<option value="${m.replace('*', '')}" ${s.sttModel === m.replace('*', '') ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="set-llm">${esc(t(lang, 'settings.llm'))}</label>
          <select id="set-llm">
            ${['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4o'].map((m) => `<option value="${m}" ${s.llmModel === m ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>
      </div>

      ${s.transport === 'byok' ? `
      <div class="field">
        <label>${esc(t(lang, 'settings.scope'))}</label>
        <div class="seg wide">
          <button class="${s.keyInMemory ? 'on' : ''}" data-action="set:scope:memory">${esc(t(lang, 'settings.scopeMemory'))}</button>
          <button class="${!s.keyInMemory ? 'on' : ''}" data-action="set:scope:browser">${esc(t(lang, 'settings.scopeBrowser'))}</button>
        </div>
        <p class="fhint">${esc(t(lang, 'settings.scopeHint'))}</p>
      </div>` : ''}

      <div class="note-box">
        <b>${icon('shield', 'xs')} ${esc(t(lang, 'mode.local'))}</b>
        <p>${esc(t(lang, 'settings.dataNote'))}</p>
      </div>

      <div class="note-box soft">
        <b>${icon('info', 'xs')} ${esc(L(lang, '앱 안의 화면에서 열었다면', 'If you opened this inside the app'))}</b>
        <p>${esc(t(lang, 'settings.sandbox'))}</p>
      </div>
      ${state.testResult ? `<p class="test ${state.testResult.ok ? 'ok' : 'bad'}">${esc(state.testResult.message)}</p>` : ''}
      <div class="sub"><span>${esc(L(lang, '앱 정보', 'About'))}</span></div>
      <div class="beta-docs">
        <button class="beta-doc" data-action="modal:beta"><span>${esc(L(lang, '무료 베타 안내 · 버전', 'Free beta and version'))}</span>${icon('chevronRight', 'xs')}</button>
        <button class="beta-doc" data-action="modal:install"><span>${esc(L(lang, '앱으로 설치', 'Install as an app'))}</span>${icon('chevronRight', 'xs')}</button>
      </div>
      ${legalFooter(state)}
    </div>
    <div class="m-foot">
      <button class="btn" data-action="settings:test" ${state.testing ? 'disabled' : ''}>${state.testing ? esc(t(lang, 'settings.testing')) : esc(t(lang, 'settings.test'))}</button>
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.cancel'))}</button>
      <button class="btn ink" data-action="settings:save">${esc(t(lang, 'common.save'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 비식별화 사전 ──────────────────────────────────────── */

function piiModal(state, lang) {
  const custom = state.settings.customPii?.[lang] || [];
  const sessionPii = state.session?.pii || [];
  const off = state.settings.disabledRules || [];

  const KINDS = {
    name: L(lang, '이름', 'Name'), family: L(lang, '가족', 'Family'), person: L(lang, '인물', 'Person'),
    work: L(lang, '직장', 'Employer'), place: L(lang, '지역·기관', 'Place'), other: L(lang, '기타', 'Other'),
  };
  const row = (p, i) => `
    <li class="pii-row">
      <span class="pii-term">${esc(p.term || '')}</span>
      <span class="pii-arrow">${icon('arrowRight', 'xs')}</span>
      <span class="pii-label">${esc(labelOf(p.label, lang))}</span>
      <span class="pii-kind">${esc(KINDS[p.kind] || KINDS.other)}</span>
      <button class="ibtn" data-action="pii:del:${i}" title="${esc(t(lang, 'pii.remove'))}">${icon('x', 'xs')}</button>
    </li>`;

  const customRows = custom.length
    ? custom.map((p, i) => row(p, i)).join('')
    : `<li class="pii-none">${esc(t(lang, 'pii.empty'))}</li>`;

  const sessionRows = sessionPii.length
    ? sessionPii.map((p, i) => row(p, i)).join('')
    : `<li class="pii-none">${esc(L(lang, '이 회기에 등록된 이름이 없습니다.', 'No names registered for this session.'))}</li>`;

  const builtinRows = (BUILTIN[lang] || BUILTIN.ko)
    .map(
      (r) => `<li class="rule">
        <label class="sw sm">
          <input type="checkbox" data-action="rule:${r.id}" ${off.includes(r.id) ? '' : 'checked'}>
          <span class="track"><span class="thumb"></span></span>
          <span class="sw-txt">${esc(r.note)}</span>
        </label>
        <span class="pii-label">${esc(r.label[lang])}</span>
      </li>`
    )
    .join('');

  const body = `
    ${head(lang, t(lang, 'pii.title'), t(lang, 'pii.sub'))}
    <div class="m-body">
      <div class="grid-form">
        <div class="field">
          <label for="pii-term">${esc(t(lang, 'pii.term'))}</label>
          <input id="pii-term" type="text" placeholder="${esc(t(lang, 'pii.termPh'))}" spellcheck="false">
        </div>
        <div class="field">
          <label for="pii-label">${esc(t(lang, 'pii.label'))}</label>
          <input id="pii-label" type="text" placeholder="${esc(t(lang, 'pii.labelPh'))}" spellcheck="false">
        </div>
        <div class="field">
          <label for="pii-kind">${esc(t(lang, 'pii.kind'))}</label>
          <select id="pii-kind">
            ${['name', 'family', 'person', 'work', 'place', 'other'].map((k) => `<option value="${k}">${esc(L(lang, { name: '이름', family: '가족', person: '인물', work: '직장', place: '지역·기관', other: '기타' }[k], { name: 'Name', family: 'Family', person: 'Person', work: 'Employer', place: 'Place', other: 'Other' }[k]))}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>&nbsp;</label>
          <button class="btn ink" data-action="pii:add">${icon('plus', 'sm')} ${esc(t(lang, 'pii.addBtn'))}</button>
        </div>
      </div>

      <div class="sub">
        <span>${esc(t(lang, 'pii.custom'))}</span>
        <em>${custom.length}</em>
      </div>
      <ul class="pii-list">${customRows}</ul>

      <div class="sub">
        <span>${esc(L(lang, '이 회기 사전', 'This session'))}</span>
        <em>${sessionPii.length}</em>
      </div>
      <ul class="pii-list">${sessionRows}</ul>

      <div class="sub"><span>${esc(t(lang, 'pii.builtin'))}</span></div>
      <ul class="rule-list">${builtinRows}</ul>

      <div class="sub"><span>${esc(t(lang, 'pii.preview'))}</span></div>
      <textarea id="pii-preview" class="preview-in" rows="3" placeholder="${esc(t(lang, 'pii.previewPh'))}"></textarea>
      <div id="pii-preview-out" class="preview-out"><span class="muted">${esc(t(lang, 'pii.previewPh'))}</span></div>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 전송 전 점검 ───────────────────────────────────────── */

function auditModal(state, lang) {
  const a = state.audit || {};
  const stats = a.stats || { total: 0, kinds: [], values: [] };
  const leaks = a.leaks || 0;
  const pending = !!state.pendingAnalysis;

  const kinds = (stats.kinds || [])
    .map((k) => `<li><span class="k-label">${esc(k.label)}</span><span class="k-count">${k.count}</span></li>`)
    .join('');

  const values = stats.values && stats.values.length
    ? `<ul class="values">${stats.values.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>`
    : '';

  const body = `
    ${head(lang, t(lang, 'audit.title'), t(lang, 'audit.sub'))}
    <div class="m-body">
      <div class="audit-top">
        <div class="audit-num"><b>${stats.total}</b><span>${esc(t(lang, 'audit.detected'))}</span></div>
        <div class="audit-status ${leaks ? 'bad' : 'ok'}">
          ${icon(leaks ? 'alert' : 'check', 'sm')}
          ${esc(leaks ? t(lang, 'audit.leaks', { n: leaks }) : t(lang, 'audit.zero'))}
        </div>
      </div>
      <ul class="kinds">${kinds || `<li class="muted">${esc(t(lang, 'pii.none'))}</li>`}</ul>
      ${stats.values && stats.values.length ? `<button class="mini" data-action="audit:reveal">${icon(state.auditReveal ? 'eyeOff' : 'eye', 'xs')} ${esc(state.auditReveal ? t(lang, 'audit.hide') : t(lang, 'audit.reveal'))}</button>` : ''}
      ${state.auditReveal ? values : ''}
      <div class="note-box soft">
        <p>${esc(t(lang, 'audit.audioNote'))}</p>
      </div>
    </div>
    <div class="m-foot">
      ${pending
        ? `<button class="btn" data-action="audit:skip">${esc(t(lang, 'audit.skip'))}</button>
           <span class="grow"></span>
           <button class="btn ink" data-action="audit:send">${esc(t(lang, 'audit.send'))}</button>`
        : `<span class="grow"></span><button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>`}
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 보안 ───────────────────────────────────────────────── */

function securityModal(state, lang) {
  const pinSet = !!state.pinSet;
  const enc = state.crypto || { algorithm: 'AES-GCM-256', derived: 'PBKDF2-SHA256', iterations: 150000, weak: false };
  const body = `
    ${head(lang, t(lang, 'sec.title'), '')}
    <div class="m-body">
      <div class="sec-block">
        <div class="sec-h"><b>${esc(t(lang, 'sec.zero'))}</b></div>
        <ul class="sec-list">
          <li>${icon('check', 'xs')}${esc(t(lang, 'sec.zero1'))}</li>
          <li>${icon('check', 'xs')}${esc(t(lang, 'sec.zero2'))}</li>
          <li>${icon('check', 'xs')}${esc(t(lang, 'sec.zero3'))}</li>
        </ul>
      </div>

      <div class="sec-block">
        <div class="sec-h">
          <b>${esc(t(lang, 'sec.crypto'))}</b>
          <span class="chip sm ${enc.weak ? '' : 'on'}"><span class="dot"></span>${esc(enc.weak ? L(lang, '난독화', 'Obfuscated') : L(lang, '암호화됨', 'Encrypted'))}</span>
        </div>
        <p class="sec-p">${esc(t(lang, enc.weak ? 'sec.cryptoWeak' : 'sec.cryptoOn'))}</p>
        <ul class="sec-list">
          <li>${icon('check', 'xs')}${esc(t(lang, 'sec.cryptoAlgorithm'))}: ${esc(enc.algorithm || 'AES-GCM-256')} · ${esc(enc.derived || 'PBKDF2-SHA256')}${enc.iterations ? ` · ${enc.iterations.toLocaleString()} rounds` : ''}</li>
          <li>${icon('check', 'xs')}${esc(L(lang, 'PIN이 없을 때는 탭에 묶인 임의 키를 씁니다 — 탭을 닫으면 복호화할 수 없습니다.', 'Without a PIN a random per-tab key is used — closing the tab makes the ciphertext unreadable.'))}</li>
        </ul>
      </div>

      <div class="sec-block">
        <div class="sec-h">
          <b>${esc(t(lang, 'sec.pin'))}</b>
          <span class="chip sm ${pinSet ? 'on' : ''}"><span class="dot"></span>${esc(pinSet ? t(lang, 'sec.pinOn') : t(lang, 'sec.pinOff'))}</span>
        </div>
        <div class="pin-set">
          <input id="pin-a" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${esc(t(lang, 'sec.pinPh'))}">
          <input id="pin-b" type="password" inputmode="numeric" maxlength="4" autocomplete="off" placeholder="${esc(t(lang, 'sec.pinAgain'))}">
          <button class="btn" data-action="pin:set">${esc(pinSet ? t(lang, 'sec.changePin') : t(lang, 'sec.setPin'))}</button>
        </div>
        <div class="row">
          <label for="set-autolock">${esc(t(lang, 'sec.autoLock'))}</label>
          <select id="set-autolock" data-action="set:autolock">
            ${[0, 1, 3, 5, 10].map((m) => `<option value="${m}" ${Number(state.settings.autoLockMin) === m ? 'selected' : ''}>${m ? m + ' ' + t(lang, 'common.minutes') : t(lang, 'sec.idleOff')}</option>`).join('')}
          </select>
        </div>
        ${pinSet ? `<button class="btn block" data-action="lock">${icon('lock', 'sm')} ${esc(t(lang, 'sec.lockNow'))}</button>` : ''}
      </div>

      <div class="sec-block danger">
        <div class="sec-h"><b>${esc(t(lang, 'sec.panic'))}</b></div>
        <p>${esc(t(lang, 'sec.panicBody'))}</p>
        <button class="btn danger" data-action="panic">${icon('trash', 'sm')} ${esc(t(lang, 'sec.panic'))}</button>
      </div>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 요금제 ─────────────────────────────────────────────── */

function pricingModal(state, lang) {
  const defs = lang === 'ko'
    ? [
        { name: t(lang, 'plan.free'), price: 0, unit: t(lang, 'plan.freeUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3'] },
        { name: t(lang, 'plan.pack'), price: 19900, unit: t(lang, 'plan.packUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3'], per: 1990 },
        { name: t(lang, 'plan.month'), price: 24900, unit: t(lang, 'plan.monthUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3', 'plan.f4'], per: 1660, featured: true },
      ]
    : [
        { name: t(lang, 'plan.free'), price: 0, unit: t(lang, 'plan.freeUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3'] },
        { name: t(lang, 'plan.pack'), price: 19, unit: t(lang, 'plan.packUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3'], per: 1.9 },
        { name: t(lang, 'plan.month'), price: 29, unit: t(lang, 'plan.monthUnit'), feats: ['plan.f1', 'plan.f2', 'plan.f3', 'plan.f4'], per: 1.9, featured: true },
      ];

  const cards = defs
    .map(
      (p, i) => `
      <div class="plan ${p.featured ? 'feat' : ''}">
        <div class="p-name">${esc(p.name)}</div>
        <div class="p-price">${p.price === 0 ? '0' : money(p.price, lang)}<em>/${esc(p.unit)}</em></div>
        ${p.per ? `<div class="p-per">${esc(t(lang, 'plan.perSession'))} ${money(p.per, lang)}</div>` : '<div class="p-per">&nbsp;</div>'}
        <ul>${p.feats.map((f) => `<li>${icon('check', 'xs')}${esc(t(lang, f))}</li>`).join('')}</ul>
        <button class="btn ${p.featured ? 'ink' : ''}" data-action="plan:${i}">${esc(i === 0 ? t(lang, 'plan.current') : t(lang, 'plan.choose'))}</button>
      </div>`
    )
    .join('');

  const body = `
    ${head(lang, t(lang, 'plan.title'), t(lang, 'plan.sub'))}
    <div class="m-body">
      <div class="plans">${cards}</div>
      <p class="fhint">${esc(t(lang, 'plan.note'))}</p>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 내보내기 ───────────────────────────────────────────── */

function exportModal(state, lang) {
  const body = `
    ${head(lang, t(lang, 'exp.title'), '')}
    <div class="m-body">
      <div class="exp-grid">
        <button class="exp-item" data-action="export:docview">${icon('doc', 'sm')}<span>${esc(t(lang, 'exp.preview'))}</span></button>
        <button class="exp-item" data-action="export:print">${icon('print', 'sm')}<span>${esc(t(lang, 'exp.print'))}</span></button>
        <button class="exp-item" data-action="export:doc">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.word'))}</span></button>
        <button class="exp-item" data-action="export:md">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.md'))}</span></button>
        <button class="exp-item" data-action="export:txt">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.txt'))}</span></button>
        <button class="exp-item" data-action="export:copy">${icon('copy', 'sm')}<span>${esc(t(lang, 'exp.copy'))}</span></button>
      </div>
      <p class="fhint">${esc(t(lang, 'exp.printHint'))}</p>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

function docModal(state, lang) {
  const body = `
    <div class="m-head doc-head-bar">
      <div><h2>${esc(t(lang, 'doc.page'))}</h2><p>${esc(t(lang, 'doc.aiNote'))}</p></div>
      <div class="row-btns">
        <button class="btn" data-action="export:print">${icon('print', 'sm')} ${esc(t(lang, 'exp.print'))}</button>
        <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
      </div>
    </div>
    <div class="m-body doc-body">${documentView(state)}</div>`;
  return backdrop(`<div class="modal full" role="dialog" aria-modal="true">${body}</div>`, 'doc-overlay');
}

function consentModal(state, lang) {
  const body = `
    ${head(lang, L(lang, '내담자 동의 안내문', 'Client consent script'), L(lang, '그대로 읽거나 복사해 사용하세요.', 'Read it as written, or copy it.'))}
    <div class="m-body">
      <pre class="consent-text" id="consent-text">${esc(t(lang, 'consent.text'))}</pre>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn ink" data-action="consent:copy">${icon('copy', 'sm')} ${esc(t(lang, 'wb.consent.copy'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

function menuModal(state, lang) {
  const sessions = (state.sessions || [])
    .map(
      (s) => `<button class="m-row" data-action="open:${esc(s.id)}">
        <span>${esc(s.client?.label || '')}</span>
        <em>${esc(t(lang, 'sess.no'))} ${s.sessionNo} · ${esc(s.durationLabel || '')}</em>
      </button>`
    )
    .join('');
  const body = `
    ${head(lang, t(lang, 'nav.more'), '')}
    <div class="m-body">
      <div class="sub"><span>${esc(t(lang, 'nav.sessions'))}</span></div>
      ${sessions || `<p class="muted">${esc(L(lang, '아직 회기가 없습니다', 'No sessions yet'))}</p>`}
      <div class="sub"><span>${esc(t(lang, 'nav.tools'))}</span></div>
      <button class="m-row" data-action="modal:pii"><span>${esc(t(lang, 'nav.pii'))}</span></button>
      <button class="m-row" data-action="modal:settings"><span>${esc(t(lang, 'nav.settings'))}</span></button>
      <button class="m-row" data-action="modal:security"><span>${esc(t(lang, 'nav.security'))}</span></button>
      <button class="m-row" data-action="modal:pricing"><span>${esc(t(lang, 'nav.pricing'))}</span></button>
      <button class="m-row" data-action="modal:beta"><span>${esc(L(lang, '무료 베타 안내', 'Free beta'))}</span></button>
      <button class="m-row" data-action="modal:install"><span>${esc(L(lang, '앱으로 설치', 'Install as an app'))}</span></button>
      <button class="m-row" data-action="lock"><span>${esc(t(lang, 'nav.lock'))}</span></button>
      ${legalFooter(state)}
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

function dialogModal(state, lang) {
  const d = state.dialog || {};
  const body = `
    ${head(lang, d.title || '', d.body || '')}
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="dialog:cancel">${esc(d.cancel || t(lang, 'common.cancel'))}</button>
      <button class="btn ${d.danger ? 'danger' : 'ink'}" data-action="dialog:ok">${esc(d.confirm || t(lang, 'common.save'))}</button>
    </div>`;
  return backdrop(`<div class="modal sm" role="dialog" aria-modal="true">${body}</div>`);
}

function copyModal(state, lang) {
  const text = state.copyPayload || '';
  const body = `
    ${head(lang, L(lang, '복사할 내용', 'Copy this'), L(lang, '이 화면에서는 자동 복사가 막혀 있습니다. 아래 글을 길게 눌러 전체 선택한 뒤 복사하세요.', 'Automatic copy is blocked in this screen. Select all below and copy.'))}
    <div class="m-body">
      <textarea id="copy-area" class="copy-area" readonly rows="14">${esc(text)}</textarea>
      <p class="fhint">${text.length.toLocaleString()} ${esc(L(lang, '자', 'characters'))}</p>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
      <button class="btn ink" data-action="copy:select">${esc(t(lang, 'common.copy'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 잠금 화면 ──────────────────────────────────────────── */

export function lockScreen(state) {
  if (!state.locked) return '';
  const lang = state.lang;
  const dots = [0, 1, 2, 3].map((i) => `<span class="pin-dot ${i < (state.pinEntry || '').length ? 'on' : ''}"></span>`).join('');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']
    .map((k) =>
      k === ''
        ? '<span></span>'
        : k === 'del'
          ? `<button class="key" data-action="pin:del">${icon('left', 'sm')}</button>`
          : `<button class="key" data-action="pin:key:${k}">${k}</button>`
    )
    .join('');
  return `
  <div class="lock" role="dialog" aria-modal="true" aria-label="${esc(t(lang, 'lock.title'))}">
    <div class="lock-box">
      <span class="mark lg">${mark(30)}</span>
      <h2>${esc(t(lang, 'lock.title'))}</h2>
      <p>${esc(t(lang, 'lock.sub'))}</p>
      <div class="pin-dots">${dots}</div>
      <div class="keys">${keys}</div>
      ${state.lockError ? `<p class="lock-err">${esc(state.lockError)}</p>` : ''}
      <p class="lock-note">${esc(t(lang, 'lock.forgot'))}</p>
    </div>
  </div>`;
}
