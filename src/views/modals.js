/** 모달 · 잠금 화면 · 토스트 */
import { t, L, money } from '../i18n.js';
import { icon, mark } from '../lib/icons.js';
import { esc } from './shell.js';
import { BUILTIN, labelOf } from '../lib/masking.js';
import { documentView } from './work.js';
import { MODES, MODE_IDS, modeConfig } from '../lib/modes.js';
import { availableFormats } from '../model.js';
import { CONTACT_TYPES, SCALES, typeLabel, buildInquiry, issueUrl, mailtoUrl, OPERATOR_EMAIL } from '../lib/contact.js';
import { betaModal, installModal, legalModal, legalFooter } from './beta.js';
import { installHintHidden } from '../lib/beta.js';
import { clientsModal } from './clients.js';
import { engineBody, engineHead, engineSettingRow } from './engine.js';
import { ensureSup, continuityDocLines } from '../lib/supervision.js';
import { BILLING_ENABLED, PLANS, checkoutUrl, proActive, featureAllowed } from '../lib/plan.js';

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
  // 다이얼로그는 어떤 화면/모달 위에도 뜨는 확인 창입니다.
  if (state.dialog) return dialogModal(state, lang);
  switch (state.modal) {
    case 'settings': return settingsModal(state, lang);
    case 'modes': return modesModal(state, lang);
    case 'contact': return contactModal(state, lang);
    case 'pii': return piiModal(state, lang);
    case 'audit': return auditModal(state, lang);
    case 'security': return securityModal(state, lang);
    case 'pricing': return pricingModal(state, lang);
    case 'sup': return supModal(state, lang);
    case 'continuity': return continuityModal(state, lang);
    case 'supmask': return supMaskModal(state, lang);
    case 'export': return exportModal(state, lang);
    case 'docview': return docModal(state, lang);
    case 'consent': return consentModal(state, lang);
    case 'menu': return menuModal(state, lang);
    case 'dialog': return dialogModal(state, lang);
    case 'copy': return copyModal(state, lang);
    case 'engine': return backdrop(`<div class="modal" role="dialog" aria-modal="true">${engineHead(lang)}${engineBody(state)}</div>`);
    case 'beta': return betaModal(state);
    case 'install': return installModal(state);
    case 'legal': return legalModal(state);
    case 'clients': return backdrop(`<div class="modal clients" role="dialog" aria-modal="true">${clientsModal(state)}</div>`);
    default: return '';
  }
}

/* ── 모드 선택 ─────────────────────────────────────────── */

function modesModal(state, lang) {
  // '·' 구분자는 항목과 함께 묶어 줄 끝/줄 앞에 홀로 남지 않게 합니다.
  const dotline = (text) =>
    String(text || '')
      .split('·')
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x) => `<span>${esc(x)}</span>`)
      .join('');
  const rows = MODE_IDS.map((id) => {
    const m = MODES[id];
    const on = state.mode === id;
    const roles = m.roleOrder.map((sp) => m.roles[sp].label[lang]).join(' · ');
    return `
    <button class="mode-row ${on ? 'on' : ''}" data-action="mode:${id}" role="radio" aria-checked="${on}">
      <span class="mr-ic">${icon(m.icon, 'sm')}</span>
      <span class="mr-t">
        <b>${esc(m.name[lang])}</b>
        <i class="dotline">${dotline(m.tagline[lang])}</i>
        <em class="dotline">${dotline(roles)}</em>
      </span>
      ${on ? `<span class="mr-go">${icon('check', 'sm')}</span>` : ''}
    </button>`;
  }).join('');

  const body = `
    ${head(lang, L(lang, '기록 모드', 'Record mode'), '')}
    <div class="m-body">
      <div class="mode-list" role="radiogroup" aria-label="${esc(L(lang, '기록 모드', 'Record mode'))}">${rows}</div>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 설정 ───────────────────────────────────────────────── */

function settingsModal(state, lang) {
  const s = state.settings;
  const instant = s.transport === 'instant' || !s.transport;
  const hint = instant
    ? t(lang, 'settings.instantNote')
    : s.transport === 'byok' ? t(lang, 'settings.keyHint2') : t(lang, 'settings.proxyHint');
  const connLabel = instant
    ? L(lang, '지금: 무료 AI · 즉시 모드', 'Now: free AI · instant mode')
    : s.transport === 'byok'
      ? L(lang, '지금: 내 키로 연결 (로그인 없음)', 'Now: your own key (no login)')
      : L(lang, '지금: 자체 서버로 연결', 'Now: your own server');
  const fmts = availableFormats(lang);
  const themeDark = s.theme === 'dark';
  const body = `
    ${head(lang, t(lang, 'settings.title'), '')}
    <div class="m-body">
      <div class="sub"><span>${esc(L(lang, '화면', 'Appearance'))}</span></div>
      <div class="two">
        <div class="field">
          <label>${esc(L(lang, '테마', 'Theme'))}</label>
          <div class="seg wide">
            <button class="${themeDark ? '' : 'on'}" data-action="theme:light">${icon('sun', 'xs')} ${esc(L(lang, '라이트', 'Light'))}</button>
            <button class="${themeDark ? 'on' : ''}" data-action="theme:dark">${icon('moon', 'xs')} ${esc(L(lang, '다크', 'Dark'))}</button>
          </div>
        </div>
        <div class="field">
          <label>${esc(t(lang, 'fs.label'))}</label>
          <div class="seg wide three">
            ${['n', 'l', 'xl'].map((v) => `<button class="${(state.fontScale || 'n') === v ? 'on' : ''}" data-action="fs:${v}" title="${{ n: '15.5px', l: '17.5px', xl: '19.5px' }[v]}">${esc({ n: L(lang, '보통', 'M'), l: L(lang, '크게', 'L'), xl: L(lang, '아주 크게', 'XL') }[v])}</button>`).join('')}
          </div>
        </div>
      </div>

      <div class="sub"><span>${esc(L(lang, '기록 기본값', 'Record defaults'))}</span></div>
      <div class="field">
        <label for="set-mode">${esc(L(lang, '기본 모드', 'Default mode'))}</label>
        <select id="set-mode" data-action="set:defaultMode">
          ${MODE_IDS.map((id) => `<option value="${id}" ${(s.mode || 'counseling') === id ? 'selected' : ''}>${esc(MODES[id].name[lang])}</option>`).join('')}
        </select>
      </div>
      <div class="two">
        <div class="field">
          <label>${esc(L(lang, '비식별화 기본값', 'Redaction on start'))}</label>
          <div class="seg wide">
            <button class="${s.maskedDefault !== false ? 'on' : ''}" data-action="set:maskedDefault:on">${esc(L(lang, '켜짐', 'On'))}</button>
            <button class="${s.maskedDefault === false ? 'on' : ''}" data-action="set:maskedDefault:off">${esc(L(lang, '꺼짐', 'Off'))}</button>
          </div>
        </div>
        <div class="field">
          <label>${esc(L(lang, '수련용 순번', 'Turn numbering'))}</label>
          <div class="seg wide">
            <button class="${s.numberingDefault !== false ? 'on' : ''}" data-action="set:numberingDefault:on">${esc(L(lang, '켜짐', 'On'))}</button>
            <button class="${s.numberingDefault === false ? 'on' : ''}" data-action="set:numberingDefault:off">${esc(L(lang, '꺼짐', 'Off'))}</button>
          </div>
        </div>
      </div>
      ${fmts.length > 1 ? `<div class="field">
        <label>${esc(t(lang, 'fmt.label'))}</label>
        <div class="seg wide three">
          ${fmts.map((f) => `<button class="${(state.noteFormat || 'soap') === f ? 'on' : ''}" data-action="set:noteFormat:${f}" title="${esc(t(lang, 'fmt.' + f + 'Full'))}">${esc(t(lang, 'fmt.' + f))}</button>`).join('')}
        </div>
      </div>` : `<p class="fhint">${esc(L(lang, '한국어 임상 모드는 SOAP 형식을 씁니다.', 'The Korean clinical mode uses SOAP.'))}</p>`}

      <div class="sub"><span>${esc(t(lang, 'settings.transport'))}</span></div>
      <div class="field">
        <p class="conn-now ${instant ? 'on' : ''}">${icon(instant ? 'check' : 'gear', 'xs')} ${esc(connLabel)}</p>
        <details class="adv" id="adv-conn" ${instant ? '' : 'open'}>
          <summary>${esc(t(lang, 'settings.advanced'))}</summary>
          <div class="adv-body">
            <div class="seg wide three">
              <button class="${instant ? 'on' : ''}" data-action="set:transport:instant">${esc(t(lang, 'settings.instant'))}</button>
              <button class="${s.transport === 'byok' ? 'on' : ''}" data-action="set:transport:byok">${esc(t(lang, 'settings.byok'))}</button>
              <button class="${s.transport === 'proxy' ? 'on' : ''}" data-action="set:transport:proxy">${esc(t(lang, 'settings.proxy'))}</button>
            </div>
            <p class="fhint">${esc(hint)}</p>
            ${state.staticHost ? `<p class="fhint warn">${esc(L(lang, '이 주소는 정적 호스팅(GitHub Pages 등)입니다. 무로그인 즉시 모드와 내 키는 그대로 동작하고, 서버 프록시만 Vercel·Cloud Run처럼 API가 함께 배포된 곳에서 동작합니다.', 'This is a static host (GitHub Pages etc.). Instant mode and your own key work as-is; only the server proxy needs a deployed API such as Vercel or Cloud Run.'))}</p>` : ''}
            ${s.transport === 'byok' ? `<div class="field">
              <label for="set-engine">${esc(t(lang, 'settings.engine'))}</label>
              <select id="set-engine" data-action="set:engine">
                ${[['auto', t(lang, 'settings.engineAuto')], ['deepgram', t(lang, 'settings.engineDeepgram')], ['cloudflare', t(lang, 'settings.engineCloudflare')], ['openai', t(lang, 'settings.engineOpenai')]].map(([id, label]) => `<option value="${id}" ${(s.sttEngine || 'auto') === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}
              </select>
              <p class="fhint">${esc(t(lang, 'settings.engineHint'))}</p>
            </div>` : ''}
          </div>
        </details>      </div>

      ${instant ? `
      <div class="field">
        <label for="set-local-stt">${esc(L(lang, '이 기기 받아쓰기', 'On-device speech-to-text'))}</label>
        <select id="set-local-stt" data-action="set:localStt">
          ${[['base', L(lang, 'Whisper base — 정확도 우선 (처음 한 번 받음)', 'Whisper base — accuracy first (one download)')], ['tiny', L(lang, 'Whisper tiny — 빠름 (작은 파일)', 'Whisper tiny — faster (smaller file)')]].map(([id, label]) => `<option value="${id}" ${(s.localSttSize || 'base') === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}
        </select>
        <p class="fhint">${esc(L(lang, '올린 파일은 이 받아쓰기 파일로 글로 바꿉니다.', 'Uploaded files are turned into text with this file.'))}</p>
        ${engineSettingRow(state)}
      </div>` : ''}

      ${s.transport === 'byok' && ['auto', 'openai'].includes(s.sttEngine || 'auto') ? `
      <div class="field">
        <label for="set-key">${esc(t(lang, 'settings.key'))} <em>${esc(t(lang, 'settings.keyHint'))}</em></label>
        <input id="set-key" type="password" autocomplete="off" spellcheck="false" value="${esc(s.apiKey || '')}" placeholder="sk-...">
      </div>` : ''}

      ${s.transport === 'byok' && ['auto', 'deepgram'].includes(s.sttEngine || 'auto') ? `
      <div class="field">
        <label for="set-deepgram">${esc(t(lang, 'settings.deepgramKey'))} <em>${esc(t(lang, 'settings.keyHint'))}</em></label>
        <input id="set-deepgram" type="password" autocomplete="off" spellcheck="false" value="${esc(s.deepgramKey || '')}" placeholder="Deepgram API key">
      </div>` : ''}

      ${s.transport === 'byok' && ['auto', 'cloudflare'].includes(s.sttEngine || 'auto') ? `
      <div class="two">
        <div class="field">
          <label for="set-cf-account">${esc(t(lang, 'settings.cfAccount'))}</label>
          <input id="set-cf-account" type="text" autocomplete="off" spellcheck="false" value="${esc(s.cfAccountId || '')}" placeholder="Account ID">
        </div>
        <div class="field">
          <label for="set-cf-token">${esc(t(lang, 'settings.cfToken'))}</label>
          <input id="set-cf-token" type="password" autocomplete="off" spellcheck="false" value="${esc(s.cfToken || '')}" placeholder="API token">
        </div>
      </div>` : ''}

      ${s.transport === 'proxy' ? `
      <div class="field">
        <label for="set-proxy">${esc(t(lang, 'settings.proxyUrl'))} <em>${esc(t(lang, 'settings.proxyHint'))}</em></label>
        <input id="set-proxy" type="text" value="${esc(s.proxyBase || '/api')}" spellcheck="false">
      </div>` : ''}

      <div class="two">
        ${['auto', 'openai'].includes(s.sttEngine || 'auto') && s.transport === 'byok' ? `<div class="field">
          <label for="set-stt">${esc(t(lang, 'settings.stt'))}</label>
          <select id="set-stt">
            ${['gpt-4o-transcribe-diarize', 'gpt-4o-transcribe', 'gpt-4o-mini-transcribe*', 'whisper-1'].map((m) => `<option value="${m.replace('*', '')}" ${s.sttModel === m.replace('*', '') ? 'selected' : ''}>${m}</option>`).join('')}
          </select>
        </div>` : ''}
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
      </div>` : ''}

      <div class="sub"><span>${esc(L(lang, '보안', 'Security'))}</span></div>
      <div class="field row">
        <label for="set-autolock">${esc(t(lang, 'sec.autoLock'))}</label>
        <select id="set-autolock" data-action="set:autolock">
          ${[0, 1, 3, 5, 10].map((m) => `<option value="${m}" ${Number(s.autoLockMin) === m ? 'selected' : ''}>${m ? m + ' ' + t(lang, 'common.minutes') : t(lang, 'sec.idleOff')}</option>`).join('')}
        </select>
      </div>
      <div class="row-actions">
        <button class="mini" data-action="modal:security">${icon('lock', 'xs')} ${esc(L(lang, 'PIN · 자동 잠금 · 전체 삭제', 'PIN, auto-lock, erase all'))}</button>
        <button class="mini" data-action="lock">${icon('lock', 'xs')} ${esc(t(lang, 'nav.lock'))}</button>
        <button class="mini" data-action="modal:pricing">${icon('doc', 'xs')} ${esc(t(lang, 'nav.pricing'))}</button>
      </div>

      <div class="sub"><span>${esc(L(lang, '문의 수신', 'Inquiry delivery'))}</span></div>
      <div class="field">
        <label for="set-contact-form">${esc(L(lang, '폼 주소 (선택)', 'Form endpoint (optional)'))}</label>
        <input id="set-contact-form" type="url" value="${esc(s.contactFormUrl || '')}" placeholder="https://formspree.io/f/..." spellcheck="false" autocomplete="off">
      </div>
      <div class="field">
        <label for="set-operator-email">${esc(L(lang, '운영자 이메일 (선택)', 'Operator email (optional)'))}</label>
        <input id="set-operator-email" type="email" value="${esc(s.operatorEmail || '')}" placeholder="you@example.com" spellcheck="false" autocomplete="off">
      </div>

      <div class="note-box">
        <b>${icon('shield', 'xs')} ${esc(t(lang, 'mode.local'))}</b>
        <p>${esc(t(lang, 'settings.dataNote'))}</p>
      </div>

      ${typeof window !== 'undefined' && window.__SG_MINI__ ? `<div class="note-box soft">
        <p>${esc(t(lang, 'settings.sandbox'))}</p>
      </div>` : ''}
      ${state.testResult ? `<p class="test ${state.testResult.ok ? 'ok' : 'bad'}">${esc(state.testResult.message)}</p>` : ''}
      <div class="sub"><span>${esc(L(lang, '앱 정보', 'About'))}</span></div>
      <div class="beta-docs">
        <button class="beta-doc" data-action="modal:beta"><span>${esc(L(lang, '무료 베타 안내 · 버전', 'Free beta and version'))}</span></button>
        <button class="beta-doc" data-action="modal:install"><span>${esc(L(lang, '앱으로 설치', 'Install as an app'))}</span></button>
        <button class="beta-doc" data-action="modal:contact"><span>${esc(L(lang, '기관 도입 · 제휴 · Pro 문의', 'Pilot, partnership, Pro inquiry'))}</span></button>
      </div>
      ${legalFooter(state)}
    </div>
    <div class="m-foot">
      ${instant ? '' : `<button class="mini" data-action="settings:test" ${state.testing ? 'disabled' : ''}>${state.testing ? esc(t(lang, 'settings.testing')) : esc(t(lang, 'settings.test'))}</button>`}
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.cancel'))}</button>
      <button class="btn ink" data-action="settings:save">${esc(t(lang, 'common.save'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 도입 · 제휴 · Pro 문의 ───────────────────────────── */

function contactModal(state, lang) {
  const c = state.contact || {};
  const type = c.type || 'pilot';
  const formUrl = state.settings.contactFormUrl || '';
  const mail = state.settings.operatorEmail || OPERATOR_EMAIL;
  const row = CONTACT_TYPES.map((x) => `<button class="chip-btn ${type === x.id ? 'on' : ''}" data-action="contact:type:${x.id}">${esc(x[lang] || x.ko)}</button>`).join('');

  const body = `
    ${head(lang, L(lang, '기관 도입 · 사업 제휴 · Pro 문의', 'Pilot, partnership and Pro'), '')}
    <div class="m-body">
      <div class="sub"><span>${esc(L(lang, '문의 유형', 'Type of inquiry'))}</span></div>
      <div class="chips">${row}</div>

      <div class="grid-form contact-grid">
        <div class="field">
          <label for="inq-org">${esc(L(lang, '소속 · 기관명', 'Organization'))}</label>
          <input id="inq-org" type="text" value="${esc(c.org || '')}" placeholder="${esc(L(lang, '예: ○○상담센터, ○○고등학교', 'e.g. a counseling center or school'))}" spellcheck="false">
        </div>
        <div class="field">
          <label for="inq-scale">${esc(L(lang, '월 회기 규모', 'Sessions per month'))}</label>
          <select id="inq-scale">
            ${SCALES.map((x) => `<option value="${x}" ${c.scale === x ? 'selected' : ''}>${x}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="inq-contact">${esc(L(lang, '회신 연락처', 'Contact for reply'))}</label>
          <input id="inq-contact" type="text" value="${esc(c.contact || '')}" placeholder="${esc(L(lang, '이메일 또는 메신저 ID', 'Email or messenger ID'))}" spellcheck="false" autocomplete="off">
        </div>
      </div>
      <div class="field">
        <label for="inq-body">${esc(L(lang, '내용', 'Message'))}</label>
        <textarea id="inq-body" rows="5" placeholder="${esc(L(lang, '도입 규모, 필요한 기능, 일정 등을 적어 주세요.', 'Scale, features you need, timeline.'))}">${esc(c.body || '')}</textarea>
      </div>

      <div class="note-box soft contact-where">
        <b>${icon('mail', 'xs')} ${esc(L(lang, '보내는 곳', 'Where it goes'))}</b>
        ${formUrl
          ? `<p>${esc(L(lang, '등록된 문의 폼으로 전송됩니다.', 'Sent to the inquiry form.'))}</p>`
          : `<p>${esc(L(lang, `이메일(${mail})로 열립니다.`, `Opens an email to ${mail}.`))}</p>
             <p class="contact-mail">${icon('mail', 'xs')}<button class="linklike" data-action="contact:mail">${esc(mail)}</button></p>`}
      </div>
      ${c.status ? `<p class="test ${c.statusKind === 'bad' ? 'bad' : 'ok'}">${esc(c.status)}</p>` : ''}
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="contact:copy">${icon('copy', 'sm')} ${esc(L(lang, '복사', 'Copy'))}</button>
      <button class="btn" data-action="contact:github">${icon('github', 'sm')} ${esc(L(lang, 'GitHub 이슈', 'GitHub issue'))}</button>
      ${formUrl
        ? `<button class="btn ink" data-action="contact:send">${esc(L(lang, '문의 보내기', 'Send'))}</button>`
        : `<button class="btn ink" data-action="contact:mail">${icon('mail', 'sm')} ${esc(L(lang, '이메일로 보내기', 'Email it'))}</button>`}
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 비식별화 사전 ──────────────────────────────────────── */

function piiModal(state, lang) {
  const mode = state.session?.mode || state.mode;
  const labelPh = {
    research: L(lang, '[참여자]', '[PARTICIPANT]'),
    legal: L(lang, '[의뢰인]', '[CLIENT]'),
    hr: L(lang, '[대상자]', '[EMPLOYEE]'),
    edu: L(lang, '[학생]', '[STUDENT]'),
  }[mode] || L(lang, '[가림]', '[REDACTED]');
  const irbNote = {
    research: L(lang, 'IRB 기준: 소속기관·지역·직책을 먼저 가립니다. 이름은 [참여자], 소속은 [소속기관], 지역은 [지역], 직책은 [직책]으로 적으세요.', 'IRB: hide institution, location and job title first. Use [PARTICIPANT], [INSTITUTION], [LOCATION] and [ROLE].'),
    legal: L(lang, '이름·연락처·회사명·상대방 정보를 가립니다. 의뢰인은 [의뢰인], 상대방은 [상대방]으로 적으세요.', 'Hide names, contacts, employers and details of the other party: [CLIENT], [OPPOSING PARTY].'),
    hr: L(lang, '이름·부서·직책을 가립니다. 대상자는 [대상자]로 적으세요.', 'Hide names, teams and titles. Use [EMPLOYEE].'),
    edu: L(lang, '학생·학부모 이름, 학교·학원·지역을 가립니다. 학생은 [학생], 학부모는 [학부모]로 적으세요.', 'Hide student and parent names, schools, academies and districts: [STUDENT], [PARENT].'),
  }[mode];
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
      ${irbNote ? `<div class="note-box"><b>${icon('shield', 'xs')} ${esc(L(lang, '이 모드의 가림 기준', 'Redaction for this mode'))}</b><p>${esc(irbNote)}</p></div>` : ''}
      <div class="grid-form">
        <div class="field">
          <label for="pii-term">${esc(t(lang, 'pii.term'))}</label>
          <input id="pii-term" type="text" placeholder="${esc(t(lang, 'pii.termPh'))}" spellcheck="false">
        </div>
        <div class="field">
          <label for="pii-label">${esc(t(lang, 'pii.label'))}</label>
          <input id="pii-label" type="text" placeholder="${esc(labelPh)}" spellcheck="false">
        </div>
        <div class="field">
          <label for="pii-kind">${esc(t(lang, 'pii.kind'))}</label>
          <select id="pii-kind">
            ${['name', 'family', 'person', 'work', 'place', 'other'].map((k) => `<option value="${k}">${esc(L(lang, { name: '이름', family: '가족', person: '인물', work: '직장', place: '지역·기관', other: '기타' }[k], { name: 'Name', family: 'Family', person: 'Person', work: 'Employer', place: 'Place', other: 'Other' }[k]))}</option>`).join('')}
          </select>
        </div>
        <div class="field pii-add">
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

/** 전사 경로에 맞는 안내 — 기기 안에서 전사했으면 음성이 나갔다고 쓰지 않습니다. */
function auditAudioKey(state) {
  const s = state.session || {};
  const engine = String(s.engine || '');
  if (engine === 'paste' || s.source === 'paste') return 'audit.audioNotePaste';
  if (engine === 'local-whisper' || engine === 'browser-speech' || (state.settings && state.settings.transport === 'instant' && s.source !== 'proxy')) return 'audit.audioNoteLocal';
  return 'audit.audioNote';
}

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
        <p>${esc(t(lang, auditAudioKey(state)))}</p>
      </div>
      ${state.audio ? `<div class="note-box">
        <b>${icon('mic', 'xs')} ${esc(L(lang, '임시 오디오 — 이 탭에만', 'Temporary audio — this tab only'))}</b>
        <p>${esc(t(lang, 'audit.audioHold'))}</p>
      </div>` : ''}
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
  // 가격·플랜은 src/lib/plan.js 한곳에서만 고칩니다(수급 종료 후 스위치도 거기).
  const defs = PLANS.map((p) => ({
    id: p.id,
    name: t(lang, p.nameKey),
    price: p.price[lang],
    unit: t(lang, p.unitKey),
    feats: p.feats,
    per: p.per ? p.per[lang] : 0,
    featured: !!p.featured,
  }));

  const cards = defs
    .map(
      (p, i) => `
      <div class="plan ${p.featured ? 'feat' : ''}">
        <div class="p-name">${esc(p.name)}</div>
        <div class="p-price">${p.price === 0 ? '0' : money(p.price, lang)}<em>/${esc(p.unit)}</em></div>
        ${p.per ? `<div class="p-per">${esc(t(lang, 'plan.perSession'))} ${money(p.per, lang)}</div>` : '<div class="p-per">&nbsp;</div>'}
        <ul>${p.feats.map((f) => `<li>${icon('check', 'xs')}${esc(t(lang, f))}</li>`).join('')}</ul>
        <button class="btn ${p.featured ? 'ink' : ''}" data-action="plan:${i}">${esc(p.price === 0 ? t(lang, 'plan.current') : BILLING_ENABLED ? (lang === 'ko' ? '구매' : 'Buy') : t(lang, 'plan.choose'))}</button>
      </div>`
    )
    .join('');

  const body = `
    ${head(lang, t(lang, 'plan.title'), t(lang, 'plan.sub'))}
    <div class="m-body">
      <div class="plans">${cards}</div>
      <p class="fhint">${esc(t(lang, 'plan.note'))}</p>
      <button class="btn ink block" data-action="modal:contact">${icon('message', 'sm')} ${esc(L(lang, '기관 도입 · 제휴 · Pro 사전신청', 'Pilot, partnership, Pro early access'))}</button>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 수퍼비전 제출 준비 ──────────────────────────────────── */

/**
 * 수퍼비전 제출 양식에 들어갈 정보를 한 화면에서 채웁니다.
 * 여기서 넣은 값만 제출 양식·Word 파일에 들어가고, 빈 칸은 인쇄해서 손으로 채울 수 있게 남습니다.
 */
function supModal(state, lang) {
  const s = state.session;
  if (!s) return '';
  const ko = lang === 'ko';
  const sup = ensureSup(s);
  const field = (id, label, value, ph = '') => `
    <div class="field">
      <label for="${id}">${esc(label)}</label>
      <input id="${id}" type="text" value="${esc(value)}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false">
    </div>`;

  const questions = [0, 1, 2].map((i) => `
    <div class="field">
      <label for="sup-q${i}">${esc(ko ? `질문 ${i + 1}` : `Question ${i + 1}`)}</label>
      <input id="sup-q${i}" type="text" value="${esc((sup.questions || [])[i] || '')}" placeholder="${esc(ko ? '예: 상7에서 그 해석 대신 다른 선택이 있었을까요?' : 'e.g. At C7, what else could I have tried?')}" autocomplete="off">
    </div>`).join('');

  const perTurn = (s.turns || []).map((turn, i) => `
    <li class="sup-trow">
      <span class="sup-tno">${i + 1}<em>${esc(turn.t || '')}</em></span>
      <input data-sup-turn="${esc(turn.id)}" data-sup-field="intent" value="${esc(turn.intent || '')}" placeholder="${esc(ko ? '개입 의도' : 'intent')}" autocomplete="off">
      <input data-sup-turn="${esc(turn.id)}" data-sup-field="nv" value="${esc(turn.nv || '')}" placeholder="${esc(ko ? '비언어·침묵' : 'non-verbal')}" autocomplete="off">
      <input data-sup-turn="${esc(turn.id)}" data-sup-field="sup" value="${esc(turn.sup || '')}" placeholder="${esc(ko ? '수퍼비전 메모' : 'supervision note')}" autocomplete="off">
    </li>`).join('');

  const body = `
    ${head(lang, L(lang, '수퍼비전 제출 준비', 'Prepare a supervision submission'), L(lang, '여기서 넣은 값이 제출 양식과 Word 파일에 들어갑니다.', 'What you enter here goes into the form and the Word file.'))}
    <div class="m-body">
      <div class="two">
        ${field('sup-supervisor', L(lang, '수퍼바이저', 'Supervisor'), sup.supervisor, L(lang, '공개 발표 시 익명 권장', 'anonymise for public presentation'))}
        ${field('sup-program', L(lang, '소속 · 수련과정', 'Program'), sup.program, L(lang, '예: 상담대학원 1학차', 'e.g. MA counselling, year 1'))}
      </div>
      <div class="two">
        ${field('sup-approach', L(lang, '접근법', 'Approach'), sup.approach, L(lang, '예: 인지행동', 'e.g. CBT'))}
        ${field('sup-date', L(lang, '제출일', 'Submitted'), sup.submittedAt, 'YYYY-MM-DD')}
      </div>
      ${field('sup-goal', L(lang, '회기 목표', 'Session goal'), sup.goal)}
      ${field('sup-focus', L(lang, '수퍼비전 초점', 'Supervision focus'), sup.focus)}

      <div class="sub"><span>${esc(L(lang, '축어록 범위', 'Transcript scope'))}</span></div>
      <div class="two">
        <div class="field">
          <label for="sup-scope">${esc(L(lang, '범위', 'Scope'))}</label>
          <select id="sup-scope">
            <option value="full" ${sup.scope !== 'excerpt' ? 'selected' : ''}>${esc(L(lang, '전체 회기', 'Full session'))}</option>
            <option value="excerpt" ${sup.scope === 'excerpt' ? 'selected' : ''}>${esc(L(lang, '발췌 구간', 'Excerpt'))}</option>
          </select>
        </div>
        <div class="field">
          <label>${esc(L(lang, '발췌 구간 (분:초)', 'Excerpt range (m:ss)'))}</label>
          <div class="sup-range">
            <input id="sup-from" type="text" value="${esc(sup.from)}" placeholder="12:00" inputmode="numeric" autocomplete="off">
            <span>–</span>
            <input id="sup-to" type="text" value="${esc(sup.to)}" placeholder="31:00" inputmode="numeric" autocomplete="off">
          </div>
        </div>
      </div>
      <p class="fhint">${esc(L(lang, '정기 수퍼비전은 보통 20~30분을 발췌하고, 자격심사·공개사례발표는 한 회기 전체를 냅니다.', 'Regular supervision usually covers a 20–30 minute excerpt; certification and public case presentation require a full session.'))}</p>

      <label class="sw sup-consent">
        <input id="sup-consent" type="checkbox" ${sup.consent ? 'checked' : ''}>
        <span class="track"><span class="thumb"></span></span>
        <span class="sw-txt">${esc(L(lang, '녹음·전사·수퍼비전 활용 동의를 받았습니다.', 'Recording, transcription and supervision use were consented.'))}</span>
      </label>

      <div class="sub"><span>${esc(L(lang, '수퍼비전에서 다루고 싶은 점', 'What I want supervision on'))}</span></div>
      ${questions}
      <div class="field">
        <label for="sup-memo">${esc(L(lang, '메모 (선택)', 'Memo (optional)'))}</label>
        <textarea id="sup-memo" rows="3" placeholder="${esc(L(lang, '수퍼비전에서 나온 피드백을 적어 두면 다음 회기에 이어집니다.', 'Notes from supervision carry into the next session.'))}">${esc(sup.memo)}</textarea>
      </div>

      <details class="adv" ${perTurn ? '' : 'hidden'}>
        <summary>${esc(L(lang, '발화별 개입 의도 · 메모', 'Per-utterance intent and note'))}</summary>
        <div class="adv-body">
          <p class="fhint">${esc(L(lang, '발화 안에 (침묵 5초)·(웃음) 같은 괄호 표기를 쓰면 제출 양식의 비언어 칸으로 자동으로 모입니다.', 'Bracketed notes such as (silence 5s) or (laughs) are collected into the non-verbal column automatically.'))}</p>
          <ol class="sup-rows">${perTurn}</ol>
        </div>
      </details>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
      <button class="btn ink" data-action="sup:save">${esc(L(lang, '저장', 'Save'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 이전 회기 맥락 (v0.9.23) ─────────────────────────────── */

/**
 * 이전 1~3회기를 한눈에 — 요약·주제·과제·정서 흐름.
 * 여기서 바로 지난 회기를 열 수 있고, ‘풀패키지’에도 이 내용이 들어갑니다.
 */
function continuityModal(state, lang) {
  const ko = lang === 'ko';
  const ctx = state.continuity;
  if (!ctx || !ctx.has) {
    return backdrop(`<div class="modal" role="dialog" aria-modal="true">
      ${head(lang, L(lang, '이전 회기 맥락', 'Earlier sessions'), L(lang, '같은 이름으로 저장된 이전 회기가 있으면 여기서 이어집니다.', 'Earlier sessions saved under the same client appear here.'))}
      <div class="m-body"><p class="fhint">${esc(L(lang, '이 내담자의 이전 회기가 아직 없습니다.', 'There are no earlier sessions for this client yet.'))}</p></div>
      <div class="m-foot"><span class="grow"></span><button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button></div>
    </div>`);
  }

  const cards = ctx.prev.map((p) => `
    <section class="cont-card">
      <div class="cont-h">
        <b>${esc(ko ? `${p.no}회기` : `Session ${p.no}`)}</b>
        <em>${esc(p.date)}</em>
        <button class="mini" data-action="open:${esc(p.id)}">${esc(L(lang, '열기', 'Open'))}</button>
      </div>
      ${p.headline ? `<p class="cont-hl">${esc(p.headline)}</p>` : ''}
      ${p.themes.length ? `<div class="cont-tags">${p.themes.slice(0, 6).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''}
      ${p.tasks.length ? `<ul class="cont-list">${p.tasks.slice(0, 2).map((x) => `<li>${esc(L(lang, '과제', 'Task'))}: ${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.emotions.length ? `<p class="cont-f">${esc(p.emotions.map((e) => `${e.label} ${e.value}/10`).join(' · '))}</p>` : ''}
    </section>`).join('');

  const flowRows = ctx.emotionFlow.map((f) => `
    <li class="cont-flow-row">
      <span>${esc(f.label)}</span>
      <span class="cont-flow-bars">${f.points.map((p) => `<b style="height:${Math.max(6, Math.min(100, p.value * 10))}%" class="${p.current ? 'on' : ''}" title="${esc(`${p.no}${ko ? '회기' : ''} ${p.value}/10`)}"></b>`).join('')}</span>
      <em>${esc(f.points.map((p) => p.value).join(' → '))}</em>
    </li>`).join('');

  const lines = continuityDocLines(ctx, lang);

  const body = `
    ${head(lang, L(lang, '이전 회기 맥락', 'Earlier sessions'), L(lang, `같은 내담자의 최근 ${ctx.prev.length}회기${ctx.gapDays ? ` · ${ctx.gapDays}일 만의 회기` : ''}`, `The ${ctx.prev.length} most recent session${ctx.prev.length > 1 ? 's' : ''} with this client${ctx.gapDays ? ` · ${ctx.gapDays} days later` : ''}`))}
    <div class="m-body cont-body">
      ${ctx.repeated.length ? `<p class="cont-note">${icon('refresh', 'xs')} ${esc(L(lang, `이번 축어록에도 다시 나온 주제: ${ctx.repeated.join(' · ')}`, `Themes that returned in this transcript: ${ctx.repeated.join(' · ')}`))}</p>` : ''}
      ${cards}
      ${flowRows ? `<div class="sub"><span>${esc(L(lang, '정서 강도 흐름', 'Affect over sessions'))}</span></div><ul class="cont-flow">${flowRows}</ul>
        <p class="fhint">${esc(L(lang, '상담자가 일지에 적은 정서 강도(0~10)를 그대로 이어 붙인 값입니다. 진한 막대가 이번 회기입니다.', 'Taken from the intensities you wrote in each note (0–10). The darker bar is this session.'))}</p>` : ''}
      ${ctx.tasks.length ? `<div class="sub"><span>${esc(L(lang, '이전 회기 과제', 'Tasks from earlier sessions'))}</span></div>
        <ul class="cont-list wide">${ctx.tasks.slice(0, 4).map((x) => `<li>${esc(`${x.no}${ko ? '회기' : ''}`)} — ${esc(x.text)}</li>`).join('')}</ul>` : ''}
      <p class="fhint">${esc(L(lang, '이 맥락은 일지·사례개념화 초안과 수퍼비전 풀패키지에 함께 들어갑니다.', 'This context is used in the note, the conceptualization draft and the supervision package.'))}</p>
      <p class="cl-save">${icon('lock', 'xs')} ${esc(L(lang, '이 브라우저에 저장된 회기에서만 읽습니다', 'Read only from sessions saved in this browser'))}</p>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="export:packview">${icon('doc', 'sm')} ${esc(L(lang, '풀패키지 미리보기', 'Package preview'))}</button>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 비식별화 확인 (내보내기 전) ──────────────────────────── */

/**
 * 내보내기 전 가림 내역. 원본 값은 이 화면(이 기기)에서만 보고,
 * 내보내는 문서에는 종류·건수만 들어갑니다.
 */
function supMaskModal(state, lang) {
  const ko = lang === 'ko';
  const rows = state.redaction || [];
  const total = rows.reduce((n, r) => n + r.count, 0);
  const reveal = !!state.supMaskReveal;
  const list = rows.map((r) => `
    <li class="mask-row">
      <span class="mask-kind">${esc(r.note || r.kind)}</span>
      <span class="mask-arrow">→</span>
      <span class="mask-label">${esc(r.label)}</span>
      <span class="mask-count">${r.count}${ko ? '건' : ''}</span>
      ${reveal ? `<span class="mask-raw">${esc(r.values.slice(0, 6).join(', '))}${r.values.length > 6 ? ' …' : ''}</span>` : ''}
    </li>`).join('');

  const body = `
    ${head(lang, L(lang, '비식별화 확인', 'Check redaction'), L(lang, '내보내기 전에 무엇이 가려졌는지 확인하세요.', 'Check what was redacted before exporting.'))}
    <div class="m-body">
      <div class="audit-top">
        <div class="audit-num"><b>${total}</b><span>${esc(L(lang, '곳을 가렸습니다', 'items redacted'))}</span></div>
        <div class="audit-status ${total ? 'ok' : 'bad'}">${icon(total ? 'check' : 'alert', 'sm')} ${esc(total ? L(lang, `${rows.length}종`, `${rows.length} kinds`) : L(lang, '가린 항목 없음', 'Nothing redacted'))}</div>
      </div>
      ${rows.length ? `<ul class="mask-list">${list}</ul>` : ''}
      ${rows.length ? `<button class="mini" data-action="supmask:reveal">${icon(reveal ? 'eyeOff' : 'eye', 'xs')} ${esc(reveal ? L(lang, '원본 숨기기', 'Hide originals') : L(lang, '이 화면에서만 원본 보기', 'Show originals on this screen'))}</button>` : ''}
      <p class="fhint">${esc(L(lang, '원본은 이 화면에만 있고, 내보내는 문서에는 종류와 건수만 들어갑니다. 수퍼바이저에게 실명이 가지 않습니다.', 'Originals stay on this screen; the exported document carries only the kind and count, so no real name reaches your supervisor.'))}</p>
      <p class="cl-save">${icon('lock', 'xs')} ${esc(L(lang, '내담자 이름·기관·연락처는 비식별화 사전에서 직접 바꿀 수 있습니다', 'Change client, institution and contact terms in the de-identification list'))}</p>
    </div>
    <div class="m-foot">
      <button class="btn" data-action="modal:pii">${icon('shield', 'sm')} ${esc(t(lang, 'nav.pii'))}</button>
      <span class="grow"></span>
      <button class="btn" data-action="modal:sup">${esc(L(lang, '수퍼비전 정보', 'Supervision info'))}</button>
      <button class="btn ink" data-action="export:packdoc">${icon('download', 'sm')} ${esc(L(lang, '풀패키지 Word', 'Package Word'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 내보내기 ───────────────────────────────────────────── */

function exportModal(state, lang) {
  const mode = state.session?.mode || state.mode;
  const supOpen = proActive();
  const packOpen = featureAllowed('supPack');
  const contOpen = featureAllowed('continuity') && !!(state.continuity && state.continuity.has);
  const supBlock = mode === 'counseling' ? `
      <div class="sub"><span>${esc(L(lang, '수퍼비전 · 사례발표', 'Supervision · case presentation'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item" data-action="modal:sup">${icon('users', 'sm')}<span>${esc(L(lang, '회기 정보 · 범위', 'Session info · scope'))}</span></button>
        <button class="exp-item" data-action="export:supview">${icon('doc', 'sm')}<span>${esc(L(lang, '제출 양식 A4', 'Submission form A4'))}</span></button>
        <button class="exp-item" data-action="export:supdoc">${icon('download', 'sm')}<span>${esc(L(lang, '제출 양식 Word', 'Submission form Word'))}</span></button>
      </div>
      <div class="sub"><span>${esc(L(lang, '수퍼비전 풀패키지', 'Supervision package'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item${packOpen ? '' : ' locked'}" data-action="modal:supmask">${icon('shield', 'sm')}<span>${esc(L(lang, '가림 확인', 'Redaction check'))}</span></button>
        <button class="exp-item${packOpen ? '' : ' locked'}" data-action="export:packview">${icon('doc', 'sm')}<span>${esc(L(lang, '풀패키지 A4', 'Package A4'))}</span></button>
        <button class="exp-item${packOpen ? '' : ' locked'}" data-action="export:packdoc">${icon('download', 'sm')}<span>${esc(L(lang, '풀패키지 Word', 'Package Word'))}</span></button>
      </div>
      ${contOpen ? `<p class="fhint">${icon('clock', 'xs')} ${esc(L(lang, `이전 ${state.continuity.prev.length}회기 맥락까지 함께 들어갑니다.`, `Includes the last ${state.continuity.prev.length} session(s) of context.`))}</p>` : ''}
      ${supOpen ? '' : `<p class="fhint">${esc(L(lang, '수퍼비전 제출 양식과 풀패키지는 Pro 기능입니다.', 'Supervision forms and packages are Pro features.'))}</p>`}
    ` : '';
  const body = `
    ${head(lang, t(lang, 'exp.title'), '')}
    <div class="m-body">
      <div class="sub"><span>${esc(L(lang, '제출·보관용', 'To submit or keep'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item" data-action="export:docview">${icon('doc', 'sm')}<span>${esc(t(lang, 'exp.preview'))}</span></button>
        <button class="exp-item" data-action="export:print">${icon('print', 'sm')}<span>${esc(t(lang, 'exp.print'))}</span></button>
        <button class="exp-item" data-action="export:doc">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.word'))}</span></button>
        <button class="exp-item" data-action="export:copy">${icon('copy', 'sm')}<span>${esc(t(lang, 'exp.copy'))}</span></button>
      </div>
      ${supBlock}
      <div class="sub"><span>${esc(L(lang, '다른 프로그램으로', 'For other tools'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item" data-action="export:md">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.md'))}</span></button>
        <button class="exp-item" data-action="export:txt">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.txt'))}</span></button>
        ${mode !== 'counseling' ? `<button class="exp-item" data-action="export:csv">${icon('table', 'sm')}<span>${esc(mode === 'research' ? L(lang, 'CSV 코딩표', 'CSV codebook') : L(lang, 'CSV 표', 'CSV table'))}</span></button>` : ''}
        <button class="exp-item" data-action="export:json">${icon('doc', 'sm')}<span>${esc(L(lang, 'JSON (.json)', 'JSON (.json)'))}</span></button>
      </div>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

function docModal(state, lang) {
  const sup = state.docview === 'sup';
  const pack = state.docview === 'pkg';
  const title = pack ? L(lang, '수퍼비전 풀패키지', 'Supervision package') : sup ? L(lang, '수퍼비전 제출 양식', 'Supervision submission') : t(lang, 'doc.page');
  const printAction = pack ? 'export:packprint' : sup ? 'export:supprint' : 'export:print';
  const body = `
    <div class="m-head doc-head-bar">
      <div><h2>${esc(title)}</h2><p>${esc(t(lang, 'doc.aiNote'))}</p></div>
      <div class="row-btns">
        <button class="btn" data-action="${printAction}">${icon('print', 'sm')} ${esc(t(lang, 'exp.print'))}</button>
        <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
      </div>
    </div>
    <div class="m-body doc-body">${documentView(state)}</div>`;
  return backdrop(`<div class="modal full" role="dialog" aria-modal="true">${body}</div>`, 'doc-overlay');
}

function consentModal(state, lang) {
  const mode = state.session?.mode || state.mode;
  const m = modeConfig(mode);
  const who = mode === 'research' ? L(lang, '연구 참여 동의 안내문', 'Research consent script')
    : mode === 'legal' ? L(lang, '의뢰인 동의 안내문', 'Client consent script')
      : mode === 'hr' ? L(lang, '면담 기록 동의 안내문', 'Meeting consent script')
        : mode === 'edu' ? L(lang, '학생·학부모 동의 안내문', 'Student and parent consent script')
          : L(lang, '내담자 동의 안내문', 'Client consent script');
  const body = `
    ${head(lang, who, '')}
    <div class="m-body">
      <pre class="consent-text" id="consent-text">${esc(m.consent[lang])}</pre>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
      <button class="btn ink" data-action="consent:copy">${icon('copy', 'sm')} ${esc(t(lang, 'wb.consent.copy'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

function menuModal(state, lang) {
  // 첫 화면에서 걷어낸 링크를 모두 여기로 모았습니다 — 화면에는 동작만, 나머지는 이 메뉴에.
  const row = (action, label, ic) => `<button class="m-row" data-action="${action}">
      <span class="m-row-t">${icon(ic, 'sm')}${esc(label)}</span>
      ${icon('chevronRight', 'xs')}
    </button>`;
  const body = `
    ${head(lang, t(lang, 'nav.more'), '')}
    <div class="m-body menu-body">
      ${row('client:open', L(lang, '내담자 관리', 'Clients'), 'users')}
      ${row('start:sample', L(lang, '샘플 회기', 'Sample session'), 'play')}
      ${row('modal:engine', L(lang, '받아쓰기 준비', 'Speech-to-text'), 'download')}
      ${row('modal:pii', t(lang, 'nav.pii'), 'shield')}
      ${row('modal:consent', L(lang, '동의 안내문', 'Consent script'), 'copy')}

      <div class="sub"><span>${esc(L(lang, '앱', 'App'))}</span></div>
      ${row('modal:settings', t(lang, 'nav.settings'), 'gear')}
      ${row('modal:security', t(lang, 'nav.security'), 'lock')}
      ${row('modal:pricing', t(lang, 'nav.pricing'), 'doc')}
      ${row('share', L(lang, '동료에게 링크 보내기', 'Send the link'), 'message')}
      ${installHintHidden() ? '' : row('modal:install', L(lang, '앱으로 설치', 'Install app'), 'download')}
      ${row('modal:beta', L(lang, '무료 베타 안내', 'Free beta'), 'info')}
      ${row('modal:contact', L(lang, '도입 · 제휴 문의', 'Pilot & partnership'), 'mail')}
      ${row('lock', t(lang, 'nav.lock'), 'lock')}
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
