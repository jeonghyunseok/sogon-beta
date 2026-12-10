/** 상단 바 · 좌측 레일 · 토스트 */
import { t, L, formatDate } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { brandLockup } from '../lib/brand.js';
import { SPEAKER } from '../model.js';
import { modeConfig } from '../lib/modes.js';
import { esc } from '../lib/html.js';
import { legalFooter } from './beta.js';
import { railClientList } from './clients.js';
import { clientGroups, NO_CLIENT, clientLabel } from '../lib/clients.js';

export function topbar(state) {
  const lang = state.lang;
  const m = modeConfig(state.mode);
  return `
  <header class="top">
    <div class="top-l">
      <button class="brand" data-action="new" title="${esc(t(lang, 'nav.new'))}" aria-label="${esc(t(lang, 'app.brand'))}">
        ${brandLockup({ lang, size: 30, sub: false })}
      </button>
    </div>
    <div class="top-r">
      <button class="ibtn cl-top" data-action="client:open" title="${esc(L(lang, '내담자 관리', 'Clients'))}" aria-label="${esc(L(lang, '내담자 관리', 'Clients'))}">${icon('users')}</button>
      <button class="mode-chip" data-action="modal:modes" title="${esc(L(lang, '기록 모드', 'Record mode'))}">
        ${icon(m.icon, 'sm')}<span class="mc-t"><span class="mc-long">${esc(m.label[lang])}</span><span class="mc-short">${esc((m.shortLabel || m.label)[lang])}</span></span>${icon('chevron', 'xs')}
      </button>
      <div class="lang" role="group" aria-label="Language">
        <button data-action="lang:ko" class="${lang === 'ko' ? 'on' : ''}" aria-pressed="${lang === 'ko'}">KR</button>
        <button data-action="lang:en" class="${lang === 'en' ? 'on' : ''}" aria-pressed="${lang === 'en'}">EN</button>
      </div>
      <button class="ibtn" data-action="modal:menu" title="${esc(t(lang, 'nav.more'))}" aria-label="${esc(t(lang, 'nav.more'))}">${icon('more')}</button>
    </div>
  </header>`;
}

export function rail(state) {
  const lang = state.lang;
  const sessions = state.sessions || [];
  const groups = clientGroups(sessions, state.clients).filter((g) => g.key !== NO_CLIENT);
  const unassigned = sessions.filter((s) => !s.clientId && !(s.client && s.client.label)).length;

  return `
  <aside class="rail">
    <button class="btn ink block" data-action="new">${icon('plus', 'sm')} ${esc(t(lang, 'nav.new'))}</button>

    <div class="rail-label"><span>${esc(clientLabel(state.mode, lang))}</span><em>${groups.length}</em></div>
    <button class="r-link cl-open" data-action="client:open">${icon('users', 'sm')} ${esc(L(lang, '내담자별로 보기', 'Group by client'))}
      <em>${sessions.length}</em></button>
    <ul class="r-list cl-rail">${railClientList(state)}</ul>

    <div class="rail-label"><span>${esc(t(lang, 'nav.tools'))}</span></div>
    <button class="r-link" data-action="modal:pii">${icon('shield', 'sm')} ${esc(t(lang, 'nav.pii'))}
      <em>${(state.settings.customPii?.[lang] || []).length + (state.session?.pii?.length || 0)}</em></button>
    <button class="r-link" data-action="modal:settings">${icon('key', 'sm')} ${esc(t(lang, 'nav.settings'))}</button>
    <button class="r-link" data-action="modal:security">${icon('lock', 'sm')} ${esc(t(lang, 'nav.security'))}</button>
    <button class="r-link" data-action="modal:pricing">${icon('doc', 'sm')} ${esc(t(lang, 'nav.pricing'))}</button>
    <button class="r-link" data-action="modal:contact">${icon('message', 'sm')} ${esc(L(lang, '도입 · 제휴 문의', 'Pilot & partnership'))}</button>

    ${legalFooter(state)}
  </aside>`;
}

export function toast(state) {
  if (!state.toast) return '';
  const kind = state.toast.kind || 'info';
  return `<div class="toast ${kind}" role="status">${icon(kind === 'ok' ? 'check' : kind === 'warn' ? 'alert' : 'info', 'sm')}<span>${esc(state.toast.message)}</span></div>`;
}

export { esc };
