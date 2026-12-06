/** 무료 베타 · 법적 문서 · 설치 안내 모달 */
import { t, L } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { BETA, snapshot, statusLine, installSteps, isStandalone } from '../lib/beta.js';
import { LEGAL, LEGAL_VERSION, LEGAL_EFFECTIVE } from '../lib/legal-text.js';
import { mdToHtml } from '../lib/md.js';

const DOCS = {
  privacy: { ko: '개인정보 처리방침', en: 'Privacy Policy' },
  terms: { ko: '이용약관', en: 'Terms of Service' },
  consent: { ko: '내담자 녹음·전사 동의서', en: 'Client Consent' },
};

const backdrop = (inner, cls = '') => `<div class="overlay ${cls}" data-action="modal:close">${inner}</div>`;

const head = (lang, title, sub) => `
  <div class="m-head">
    <div>
      <h2>${esc(title)}</h2>
      ${sub ? `<p>${esc(sub)}</p>` : ''}
    </div>
    <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
  </div>`;

/* ── 무료 베타 ───────────────────────────────────────────── */

export function betaPill(lang, compact = false) {
  return `<button class="beta-pill ${compact ? 'sm' : ''}" data-action="modal:beta" title="${esc(L(lang, '무료 베타 안내', 'Free beta details'))}">
    <span class="bp-dot"></span><b>${esc(L(lang, '무료 베타', 'Free beta'))}</b>${compact ? '' : `<span class="bp-out">${esc(L(lang, '0원', '0'))}</span>`}
  </button>`;
}

export function betaRow(state) {
  const lang = state.lang;
  const snap = snapshot({ mode: state.mode, hasKey: state.hasKey, transport: state.settings?.transport });
  return `<div class="beta-row">
    <span class="beta-tag">${esc(BETA.label)}</span>
    <span class="beta-note">${esc(statusLine(lang, snap))}</span>
    <button class="beta-link" data-action="modal:install">${icon('download', 'xs')} ${esc(L(lang, '앱으로 설치', 'Install app'))}</button>
  </div>`;
}

export function betaModal(state) {
  const lang = state.lang;
  const snap = snapshot({ mode: state.mode, hasKey: state.hasKey, transport: state.settings?.transport });
  const dots = Array.from({ length: snap.freeRuns }, (_, i) =>
    `<span class="bcr-dot ${i < snap.used ? 'used' : 'free'}"></span>`
  ).join('');

  const included = [
    [L(lang, '축어록 · 상담일지 · 사례개념화', 'Verbatim, progress note, conceptualization'), 'doc'],
    [L(lang, '비식별화 + 전송 전 점검', 'Redaction + pre-flight audit'), 'shield'],
    [L(lang, '기법 제안 · 다음 회기 계획', 'Technique cards and next-session plan'), 'message'],
    [L(lang, '인쇄 · PDF · Word · Markdown', 'Print, PDF, Word, Markdown'), 'download'],
  ];

  const body = `
    ${head(lang, L(lang, '무료 베타', 'Free open beta'), L(lang, '키도 결제도 없이 바로 씁니다', 'No key, no payment — just start'))}
    <div class="m-body">
      <div class="beta-hero">
        <div class="bh-l">
          <span class="beta-tag">${esc(BETA.label)}</span>
          <b class="bh-free">${esc(L(lang, '무료 AI', 'Free AI'))}</b>
          <p>${esc(L(lang, 'API 토큰을 발급받지 않아도 됩니다. 처음 한 번 무료 로그인만 하면, 누를 때마다 바로 정리됩니다.', 'No API token to issue. Sign in once for free, then every run is one tap.'))}</p>
        </div>
        <div class="bh-r">
          <span class="bh-v">v${esc(BETA.version)}</span>
          <span class="bh-d">${esc(BETA.since)}</span>
        </div>
      </div>

      <div class="beta-state">
        <div class="bs-top">
          <span class="bs-k">${esc(L(lang, '지금 상태', 'Right now'))}</span>
          <span class="chip sm ${snap.live ? 'on' : ''}"><span class="dot"></span>${esc(statusLine(lang, snap))}</span>
        </div>
        <div class="bs-credits">
          <div class="bcr ${snap.unlimited ? 'unlimited' : ''}">
            ${snap.unlimited
              ? `<b>${esc(L(lang, '무제한', 'Unlimited'))}</b><i>${snap.kind === 'puter'
                ? esc(L(lang, '무료 AI · 이용료 0원', 'Free AI · no fee'))
                : esc(L(lang, '내 키로 호출 · 요금은 OpenAI 계정', 'Calls with your key · billed by OpenAI'))}</i>`
              : `<b>${snap.left} / ${snap.freeRuns}</b><i>${esc(L(lang, '무료 실행 남음', 'free runs left'))}</i>`}
            <span class="bcr-dots">${dots}</span>
          </div>
          <p class="bs-hint">${esc(L(lang, '무료 AI를 쓰면 키를 넣지 않아도 됩니다. 무료 횟수는 서버 키(프록시)를 쓸 때만 셉니다.', 'The free AI needs no key. The free-run count applies only when the deployment uses its own server key.'))}</p>
        </div>
      </div>

      <div class="sub"><span>${esc(L(lang, '베타에 모두 들어 있어요', 'Everything in the beta'))}</span></div>
      <ul class="beta-inc">
        ${included.map(([label, ic]) => `<li>${icon(ic, 'sm')}<span>${esc(label)}</span></li>`).join('')}
      </ul>

      <div class="sub"><span>${esc(L(lang, '바로 하기', 'Get going'))}</span></div>
      <div class="beta-actions">
        <button class="btn ink" data-action="modal:install">${icon('download', 'sm')} ${esc(L(lang, '앱으로 설치', 'Install app'))}</button>
        <button class="btn" data-action="start:sample">${icon('play', 'sm')} ${esc(L(lang, '샘플 열기', 'Open a sample'))}</button>
        <button class="btn" data-action="modal:settings">${icon('key', 'sm')} ${esc(L(lang, '키 연결', 'Connect a key'))}</button>
      </div>

      <div class="sub"><span>${esc(L(lang, '문서', 'Documents'))}</span></div>
      <div class="beta-docs">
        ${BETA.docs.map((k) => `<button class="beta-doc" data-action="legal:${k}">
          <span>${esc(DOCS[k][lang] || DOCS[k].ko)}</span>${icon('chevronRight', 'xs')}
        </button>`).join('')}
      </div>

      <div class="note-box soft">
        <b>${icon('info', 'xs')} ${esc(L(lang, '베타라서 먼저 알려 드려요', 'What to know first'))}</b>
        <p>${esc(L(lang, '무료 AI(Puter.js)는 이용자 브라우저에서 무료로 호출되고, 한국어 전사·정리에 바로 씁니다. 내 OpenAI 키(BYOK)나 자체 서버를 고르면 그 경로로 나갑니다. 어느 쪽이든 회기 음성과 축어록을 우리 서버에 저장하지 않습니다.', 'The free AI (Puter.js) runs from your browser at no cost and handles Korean transcription and drafting. Choose your own OpenAI key or your own server to use those routes instead. Either way, session audio and transcripts are never stored on our server.'))}</p>
      </div>
    </div>
    <div class="m-foot">
      <span class="foot-ver">v${esc(BETA.version)} · ${esc(L(lang, '베타', 'beta'))}</span>
      <span class="grow"></span>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 설치 ────────────────────────────────────────────────── */

export function installModal(state) {
  const lang = state.lang;
  const steps = installSteps(lang);
  const installed = isStandalone();
  const canPrompt = !!state.installPrompt;

  const body = `
    ${head(lang, L(lang, '앱으로 설치', 'Install as an app'), L(lang, '브라우저 탭이 아니라 앱처럼 열립니다', 'Opens like an app, not a browser tab'))}
    <div class="m-body">
      <div class="install-top">
        <span class="install-ic">${icon('download', 'lg')}</span>
        <div>
          <b>${esc(L(lang, 'PC·휴대폰 모두 설치할 수 있어요', 'Installable on desktop and phone'))}</b>
          <p>${esc(L(lang, '주소창 없이 열리고, 오프라인에서도 화면이 뜹니다. 기록은 설치 전과 똑같이 이 기기에만 남습니다.', 'No address bar, and the shell still loads offline. Your notes stay on this device exactly as before.'))}</p>
        </div>
      </div>

      ${canPrompt ? `<button class="btn ink block" data-action="install:now">${icon('download', 'sm')} ${esc(L(lang, '지금 설치', 'Install now'))}</button>` : ''}
      ${installed ? `<div class="note-box"><b>${icon('check', 'xs')} ${esc(L(lang, '이미 앱으로 열려 있습니다', 'Already running as an app'))}</b></div>` : ''}

      <div class="sub"><span>${esc(L(lang, '설치 방법', 'How to install'))}</span></div>
      <ol class="install-steps">
        ${steps.map((s) => `<li>${esc(s)}</li>`).join('')}
      </ol>

      <div class="note-box soft">
        <b>${icon('info', 'xs')} ${esc(L(lang, '앱 안의 화면에서 열었다면', 'If you are inside the app'))}</b>
        <p>${esc(L(lang, '앱 안의 미니앱 화면은 설치 대상이 아닙니다. 내려받은 폴더의 index.html을 브라우저에서 열었거나, Vercel 주소로 연 상태에서 설치하세요.', 'The in-app mini-app screen cannot be installed. Install from the index.html you downloaded (opened in a browser) or from the deployed Vercel address.'))}</p>
      </div>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="beta:hideinstall">${esc(L(lang, '다시 보지 않기', 'Do not show again'))}</button>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal" role="dialog" aria-modal="true">${body}</div>`);
}

/* ── 법적 문서 ───────────────────────────────────────────── */

export function legalModal(state) {
  const lang = state.lang;
  const doc = BETA.docs.includes(state.legalDoc) ? state.legalDoc : 'privacy';
  const text = (LEGAL[doc] && (LEGAL[doc][lang] || LEGAL[doc].ko)) || '';
  const title = DOCS[doc][lang] || DOCS[doc].ko;

  const tabs = BETA.docs
    .map((k) => `<button class="legal-tab ${k === doc ? 'on' : ''}" data-action="legal:${k}">${esc(DOCS[k][lang] || DOCS[k].ko)}</button>`)
    .join('');

  const body = `
    <div class="m-head legal-head">
      <div>
        <h2>${esc(L(lang, '문서', 'Documents'))}</h2>
        <p>${esc(L(lang, `버전 ${LEGAL_VERSION} · 시행 ${LEGAL_EFFECTIVE}`, `Version ${LEGAL_VERSION} · effective ${LEGAL_EFFECTIVE}`))}</p>
      </div>
      <div class="legal-head-r">
        <div class="legal-lang" role="group" aria-label="Language">
          <button data-action="lang:ko" class="${lang === 'ko' ? 'on' : ''}" aria-pressed="${lang === 'ko'}">KR</button>
          <button data-action="lang:en" class="${lang === 'en' ? 'on' : ''}" aria-pressed="${lang === 'en'}">EN</button>
        </div>
        <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
      </div>
    </div>
    <div class="legal-tabs" role="tablist">${tabs}</div>
    <div class="m-body legal-body">
      <article class="legal-doc" aria-label="${esc(title)}">${mdToHtml(text)}</article>
    </div>
    <div class="m-foot">
      <span class="foot-ver">${esc(title)}</span>
      <span class="grow"></span>
      <button class="btn" data-action="legal:copy">${icon('copy', 'sm')} ${esc(L(lang, '본문 복사', 'Copy text'))}</button>
      <button class="btn ink" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return backdrop(`<div class="modal wide legal-modal" role="dialog" aria-modal="true">${body}</div>`, 'legal-overlay');
}

/* ── 푸터 (첫 화면 · 레일 · 설정) ─────────────────────────── */

export function legalFooter(state) {
  const lang = state.lang;
  return `<footer class="legal-foot">
    <span class="lf-links">
      ${BETA.docs.map((k) => `<button data-action="legal:${k}">${esc(DOCS[k][lang] || DOCS[k].ko)}</button>`).join('<i>·</i>')}
    </span>
    <span class="lf-meta">${esc(BETA.version)} · ${esc(L(lang, '이용료 0원 베타', 'free beta'))}</span>
  </footer>`;
}
