/** 상단 바 · 좌측 레일 · 토스트 */
import { t, L, formatDate } from '../i18n.js';
import { icon, mark } from '../lib/icons.js';
import { SPEAKER } from '../model.js';
import { modeConfig } from '../lib/modes.js';
import { esc } from '../lib/html.js';
import { betaPill, legalFooter } from './beta.js';

export function topbar(state) {
  const lang = state.lang;
  const m = modeConfig(state.mode);
  const live = state.link === 'live';
  const freeAi = live && state.settings?.transport === 'puter';
  const chipLabel = freeAi ? t(lang, 'mode.puter') : live ? t(lang, 'mode.live') : t(lang, 'mode.demo');
  const chipTitle = freeAi ? t(lang, 'settings.puterNote') : live ? t(lang, 'mode.live') : t(lang, 'mode.demoHint');
  const fs = state.fontScale || 'n';
  const sizes = [
    ['n', '13px', t(lang, 'fs.normal')],
    ['l', '16px', t(lang, 'fs.large')],
    ['xl', '19px', t(lang, 'fs.xl')],
  ];
  return `
  <header class="top">
    <div class="top-l">
      <button class="brand" data-action="new" title="${esc(t(lang, 'nav.new'))}">
        <span class="mark">${mark(22)}</span>
        <span class="brand-txt">
          <b>${esc(t(lang, 'app.brand'))}</b>
          <i>${esc(t(lang, 'app.brandSub'))}</i>
        </span>
      </button>
      ${betaPill(lang)}
    </div>
    <div class="top-r">
      <button class="mode-chip" data-action="modal:modes" title="${esc(L(lang, '기록 모드 바꾸기', 'Change record mode'))}">
        ${icon(m.icon, 'sm')}<span class="mc-t">${esc(m.label[lang])}</span>${icon('chevron', 'xs')}
      </button>
      <div class="fs" role="group" aria-label="${esc(t(lang, 'fs.label'))}">
        ${sizes.map(([id, px, title], i) => `<button data-action="fs:${id}" class="${fs === id ? 'on' : ''}" aria-pressed="${fs === id}" title="${esc(title)}" style="font-size:${px}">${esc(lang === 'ko' ? '가' : ['M', 'L', 'XL'][i])}</button>`).join('')}
      </div>
      <span class="chip ${live ? 'on' : ''}" data-action="modal:settings" title="${esc(chipTitle)}">
        <span class="dot"></span>${esc(chipLabel)}
      </span>
      <div class="lang" role="group" aria-label="Language">
        <button data-action="lang:ko" class="${lang === 'ko' ? 'on' : ''}" aria-pressed="${lang === 'ko'}">KR</button>
        <button data-action="lang:en" class="${lang === 'en' ? 'on' : ''}" aria-pressed="${lang === 'en'}">EN</button>
      </div>
      <button class="ibtn" data-action="theme:toggle" title="${esc(state.settings?.theme === 'dark' ? L(lang, '라이트 모드로', 'Light mode') : L(lang, '다크 모드로', 'Dark mode'))}">${icon(state.settings?.theme === 'dark' ? 'sun' : 'moon')}</button>
      <button class="ibtn hide-sm" data-action="modal:settings" title="${esc(t(lang, 'nav.settings'))}">${icon('gear')}</button>
      <button class="ibtn hide-sm" data-action="lock" title="${esc(t(lang, 'nav.lock'))}">${icon('lock')}</button>
      <button class="ibtn only-sm" data-action="modal:menu" title="${esc(t(lang, 'nav.more'))}">${icon('more')}</button>
      <button class="ibtn hide-sm" data-action="modal:pricing" title="${esc(t(lang, 'nav.pricing'))}">${icon('doc')}</button>
    </div>
  </header>`;
}

export function rail(state) {
  const lang = state.lang;
  const sessions = state.sessions || [];
  const cur = state.session;
  const items = sessions.length
    ? sessions
        .map((s) => {
          const active = cur && s.id === cur.id;
          return `
        <li>
          <button class="r-item ${active ? 'on' : ''}" data-action="open:${esc(s.id)}">
            <span class="r-top">
              <b>${esc(s.client?.label || '')}</b>
              <span class="r-no">${esc(modeConfig(s.mode).unit[lang])} ${s.sessionNo}</span>
            </span>
            <span class="r-meta">${esc(formatDate(s.date, lang))} · ${esc(s.durationLabel || '')}</span>
          </button>
        </li>`;
        })
        .join('')
    : `<li class="r-empty">${esc(lang === 'ko' ? '아직 회기가 없습니다' : 'No sessions yet')}</li>`;

  return `
  <aside class="rail">
    <button class="btn ink block" data-action="new">${icon('plus', 'sm')} ${esc(t(lang, 'nav.new'))}</button>

    <div class="rail-label"><span>${esc(t(lang, 'nav.sessions'))}</span><em>${sessions.length}</em></div>
    <ul class="r-list">${items}</ul>

    <div class="rail-label"><span>${esc(t(lang, 'nav.tools'))}</span></div>
    <button class="r-link" data-action="modal:pii">${icon('shield', 'sm')} ${esc(t(lang, 'nav.pii'))}
      <em>${(state.settings.customPii?.[lang] || []).length + (state.session?.pii?.length || 0)}</em></button>
    <button class="r-link" data-action="modal:settings">${icon('key', 'sm')} ${esc(t(lang, 'nav.settings'))}</button>
    <button class="r-link" data-action="modal:security">${icon('lock', 'sm')} ${esc(t(lang, 'nav.security'))}</button>
    <button class="r-link" data-action="modal:pricing">${icon('doc', 'sm')} ${esc(t(lang, 'nav.pricing'))}</button>
    <button class="r-link" data-action="modal:contact">${icon('message', 'sm')} ${esc(L(lang, '도입 · 제휴 문의', 'Pilot & partnership'))}</button>

    <div class="rail-foot">
      ${icon('shield', 'xs')}
      <span>${esc(lang === 'ko' ? '서버 저장 없음 · 이 탭에서만' : 'No server storage · this tab only')}</span>
    </div>
    ${legalFooter(state)}
  </aside>`;
}

export function toast(state) {
  if (!state.toast) return '';
  const kind = state.toast.kind || 'info';
  return `<div class="toast ${kind}" role="status">${icon(kind === 'ok' ? 'check' : kind === 'warn' ? 'alert' : 'info', 'sm')}<span>${esc(state.toast.message)}</span></div>`;
}

export { esc };
