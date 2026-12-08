/** 모달 · 잠금 화면 · 토스트 */
import { t, L, money } from '../i18n.js';
import { icon, mark } from '../lib/icons.js';
import { esc } from './shell.js';
import { BUILTIN, labelOf } from '../lib/masking.js';
import { documentView } from './work.js';
import { MODES, MODE_IDS, modeConfig } from '../lib/modes.js';
import { availableFormats } from '../model.js';
import { sogon, CHARACTERS } from '../lib/sogon.js';
import { CONTACT_TYPES, SCALES, typeLabel, buildInquiry, issueUrl, mailtoUrl, OPERATOR_EMAIL } from '../lib/contact.js';
import { betaModal, installModal, legalModal, legalFooter } from './beta.js';
import { clientsModal } from './clients.js';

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
    case 'export': return exportModal(state, lang);
    case 'docview': return docModal(state, lang);
    case 'consent': return consentModal(state, lang);
    case 'menu': return menuModal(state, lang);
    case 'dialog': return dialogModal(state, lang);
    case 'copy': return copyModal(state, lang);
    case 'beta': return betaModal(state);
    case 'install': return installModal(state);
    case 'legal': return legalModal(state);
    case 'clients': return backdrop(`<div class="modal clients" role="dialog" aria-modal="true">${clientsModal(state)}</div>`);
    default: return '';
  }
}

/* ── 모드 선택 ─────────────────────────────────────────── */

function modesModal(state, lang) {
  const rows = MODE_IDS.map((id) => {
    const m = MODES[id];
    const on = state.mode === id;
    const roles = m.roleOrder.map((sp) => m.roles[sp].label[lang]).join(' · ');
    return `
    <button class="mode-row ${on ? 'on' : ''}" data-action="mode:${id}" role="radio" aria-checked="${on}">
      <span class="mr-ic">${icon(m.icon, 'sm')}</span>
      <span class="mr-t">
        <b>${esc(m.name[lang])}</b>
        <i>${esc(m.tagline[lang])}</i>
        <em>${esc(roles)}</em>
      </span>
      <span class="mr-go">${on ? icon('check', 'sm') : icon('chevronRight', 'xs')}</span>
    </button>`;
  }).join('');

  const body = `
    ${head(lang, L(lang, '기록 모드', 'Record mode'), L(lang, '하는 일에 맞는 모드로 바꾸면, 첫 화면·샘플·결과 탭·AI 프롬프트가 함께 바뀝니다.', 'Switch to the mode that fits the work: the start screen, samples, result tabs and AI prompt all change with it.'))}
    <div class="m-body">
      <div class="mode-list" role="radiogroup" aria-label="${esc(L(lang, '기록 모드', 'Record mode'))}">${rows}</div>
      <p class="fhint">${esc(L(lang, '진행 중인 기록도 선택한 모드의 결과 구조로 바뀝니다. 상담 모드의 일지 데이터는 지워지지 않고 그대로 보관됩니다.', 'An open record switches to the chosen structure. Data from other modes is kept, not deleted.'))}</p>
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
    ? L(lang, '지금: 로그인 없이 즉시 모드 · 0원', 'Now: instant mode, no login · ₩0')
    : s.transport === 'byok'
      ? L(lang, '지금: 내 키로 연결 (로그인 없음)', 'Now: your own key (no login)')
      : L(lang, '지금: 자체 서버로 연결', 'Now: your own server');
  const fmts = availableFormats(lang);
  const themeDark = s.theme === 'dark';
  const charCard = (id) => {
    const c = CHARACTERS[id];
    return `<button class="char-card ${s.character === id || (!s.character && id === 'sparrow') ? 'on' : ''}" data-action="char:${id}" role="radio" aria-checked="${s.character === id}">
      ${sogon(54, 'blue', '', id)}
      <span class="cc-name">${esc(c.name[lang])}</span>
      <span class="cc-desc">${esc(c.desc[lang])}</span>
    </button>`;
  };

  const body = `
    ${head(lang, t(lang, 'settings.title'), t(lang, 'settings.sub'))}
    <div class="m-body">
      <div class="sub"><span>${esc(L(lang, '캐릭터', 'Character'))}</span></div>
      <div class="char-grid">${['sparrow', 'mole', 'trex'].map(charCard).join('')}</div>
      <p class="fhint">${esc(L(lang, '기록 화면·말풍선·아바타가 함께 바뀝니다. 캐릭터를 누르면 반응합니다.', 'The record screen, speech bubble and avatars all change. Tap the character for a reaction.'))}</p>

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
            ${['n', 'l', 'xl'].map((v) => `<button class="${(state.fontScale || 'n') === v ? 'on' : ''}" data-action="fs:${v}">${esc({ n: L(lang, '보통', 'M'), l: L(lang, '크게', 'L'), xl: L(lang, '아주 크게', 'XL') }[v])}</button>`).join('')}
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
            <p class="fhint">${esc(t(lang, 'settings.advancedHint'))}</p>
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
        </details>
      </div>

      ${instant ? `
      <div class="field">
        <label for="set-local-stt">${esc(L(lang, '이 기기 전사 엔진', 'On-device speech engine'))}</label>
        <select id="set-local-stt" data-action="set:localStt">
          ${[['base', L(lang, 'Whisper base — 정확도 우선 (처음 한 번 내려받음)', 'Whisper base — accuracy first (one download)')], ['tiny', L(lang, 'Whisper tiny — 빠름 (작은 모델)', 'Whisper tiny — faster (small model)')]].map(([id, label]) => `<option value="${id}" ${(s.localSttSize || 'base') === id ? 'selected' : ''}>${esc(label)}</option>`).join('')}
        </select>
        <p class="fhint">${esc(L(lang, '파일 업로드는 이 모델로 전사합니다. 마이크 녹음은 브라우저 받아쓰기가 되면 그 결과를 바로 씁니다(둘 다 기기 안에서만).', 'Uploaded files use this model. Live recording uses the browser’s built-in dictation when available. Both stay on this device.'))}</p>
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
        <p class="fhint">${esc(t(lang, 'settings.scopeHint'))}</p>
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
      <p class="fhint">${esc(L(lang, `비워 두면 기본 수신 주소 ${OPERATOR_EMAIL} 로 메일이 열립니다. 여기에 다른 주소를 넣으면 이 브라우저에서만 그 주소를 씁니다.`, `Left empty, the form opens an email to ${OPERATOR_EMAIL}. An address entered here is used only in this browser.`))}</p>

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
        <button class="beta-doc" data-action="modal:contact"><span>${esc(L(lang, '기관 도입 · 제휴 · Pro 문의', 'Pilot, partnership, Pro inquiry'))}</span>${icon('chevronRight', 'xs')}</button>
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

/* ── 도입 · 제휴 · Pro 문의 ───────────────────────────── */

function contactModal(state, lang) {
  const c = state.contact || {};
  const type = c.type || 'pilot';
  const formUrl = state.settings.contactFormUrl || '';
  const mail = state.settings.operatorEmail || OPERATOR_EMAIL;
  const row = CONTACT_TYPES.map((x) => `<button class="chip-btn ${type === x.id ? 'on' : ''}" data-action="contact:type:${x.id}">${esc(x[lang] || x.ko)}</button>`).join('');

  const body = `
    ${head(lang, L(lang, '기관 도입 · 사업 제휴 · Pro 문의', 'Pilot, partnership and Pro'), L(lang, '필요한 것만 적어 주세요. 연락처는 문의 응답에만 씁니다.', 'Fill in only what you need. Contact details are used only to reply.'))}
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
          ? `<p>${esc(L(lang, '등록된 문의 폼으로 바로 전송됩니다. 연락처는 응답에만 쓰고 다른 곳에 넘기지 않습니다.', 'Sent straight to the inquiry form. Your contact is used only to reply.'))}</p>`
          : `<p>${esc(L(lang, `이메일(${mail})로 바로 열립니다. 메일 앱이 없다면 ‘복사’로 내용을 가져가 보내 주세요.`, `Opens an email to ${mail}. If no mail app opens, use ‘Copy’ and send the text yourself.`))}</p>
             <p class="contact-mail">${icon('mail', 'xs')}<button class="linklike" data-action="contact:mail">${esc(mail)}</button></p>`}
        <p class="fhint">${esc(L(lang, 'GitHub 이슈는 공개 게시판입니다 — 연락처는 이슈에 쓰지 말고 복사한 내용으로 따로 보내 주세요.', 'A GitHub issue is public — keep contact details out of it and send them separately.'))}</p>
      </div>
      ${c.status ? `<p class="test ${c.statusKind === 'bad' ? 'bad' : 'ok'}">${esc(c.status)}</p>` : ''}
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="contact:copy">${icon('copy', 'sm')} ${esc(L(lang, '복사', 'Copy'))}</button>
      <button class="btn" data-action="contact:github">${icon('github', 'sm')} ${esc(L(lang, 'GitHub 이슈', 'GitHub issue'))}</button>
      ${formUrl
        ? `<button class="btn ink" data-action="contact:send">${icon('arrowRight', 'sm')} ${esc(L(lang, '문의 보내기', 'Send'))}</button>`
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
      <button class="btn ink block" data-action="modal:contact">${icon('message', 'sm')} ${esc(L(lang, '기관 도입 · 제휴 · Pro 사전신청', 'Pilot, partnership, Pro early access'))}</button>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 내보내기 ───────────────────────────────────────────── */

function exportModal(state, lang) {
  const mode = state.session?.mode || state.mode;
  const body = `
    ${head(lang, t(lang, 'exp.title'), '')}
    <div class="m-body">
      <div class="sub"><span>${esc(L(lang, '제출·보관용', 'To submit or keep'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item" data-action="export:docview">${icon('doc', 'sm')}<span>${esc(t(lang, 'exp.preview'))}<i>${esc(L(lang, '화면에서 먼저 확인', 'Check it on screen first'))}</i></span></button>
        <button class="exp-item" data-action="export:print">${icon('print', 'sm')}<span>${esc(t(lang, 'exp.print'))}<i>${esc(L(lang, '서명·종이 보관', 'Sign and file on paper'))}</i></span></button>
        <button class="exp-item" data-action="export:doc">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.word'))}<i>${esc(L(lang, '기관 양식에 붙여넣기', 'Paste into your agency form'))}</i></span></button>
        <button class="exp-item" data-action="export:copy">${icon('copy', 'sm')}<span>${esc(t(lang, 'exp.copy'))}<i>${esc(L(lang, '메일·메신저로 바로', 'Straight into mail or chat'))}</i></span></button>
      </div>

      <div class="sub"><span>${esc(L(lang, '다른 프로그램으로', 'For other tools'))}</span></div>
      <div class="exp-grid">
        <button class="exp-item" data-action="export:md">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.md'))}<i>${esc(L(lang, '노션·옵시디언', 'Notion · Obsidian'))}</i></span></button>
        <button class="exp-item" data-action="export:txt">${icon('download', 'sm')}<span>${esc(t(lang, 'exp.txt'))}<i>${esc(L(lang, '어디서나 열리는 글', 'Plain text anywhere'))}</i></span></button>
        ${mode !== 'counseling' ? `<button class="exp-item" data-action="export:csv">${icon('table', 'sm')}<span>${esc(mode === 'research' ? L(lang, 'CSV 코딩표', 'CSV codebook') : L(lang, 'CSV 표', 'CSV table'))}<i>${esc(L(lang, '엑셀에서 열기', 'Open in Excel'))}</i></span></button>` : ''}
        <button class="exp-item" data-action="export:json">${icon('doc', 'sm')}<span>${esc(L(lang, 'JSON (.json)', 'JSON (.json)'))}<i>${esc(L(lang, '백업·자동화', 'Backup · automation'))}</i></span></button>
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
  const mode = state.session?.mode || state.mode;
  const m = modeConfig(mode);
  const who = mode === 'research' ? L(lang, '연구 참여 동의 안내문', 'Research consent script')
    : mode === 'legal' ? L(lang, '의뢰인 동의 안내문', 'Client consent script')
      : mode === 'hr' ? L(lang, '면담 기록 동의 안내문', 'Meeting consent script')
        : mode === 'edu' ? L(lang, '학생·학부모 동의 안내문', 'Student and parent consent script')
          : L(lang, '내담자 동의 안내문', 'Client consent script');
  const body = `
    ${head(lang, who, L(lang, '그대로 읽거나 복사해 사용하세요.', 'Read it as written, or copy it.'))}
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
      <button class="m-row" data-action="modal:contact"><span>${esc(L(lang, '도입 · 제휴 문의', 'Pilot & partnership'))}</span></button>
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
