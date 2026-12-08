/**
 * 내담자(대상자) 화면 조각 — 첫 화면 스트립 · 세션 머리 · 레일 목록 · 모달
 * ------------------------------------------------------------------
 * "내담자별로 어떻게 정리하지?"에 한 화면으로 답합니다.
 *   · 첫 화면: 이번 회기의 내담자를 고르거나 새로 만듭니다.
 *   · 회기 화면: 머리에 '내담자 · N회기'가 항상 보이고, 눌러서 바꿉니다.
 *   · 내담자 목록: 이름별로 회기가 1·2·3… 쌓여 한눈에 보입니다.
 */
import { t, L, formatDate } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { NO_CLIENT, clientGroups, clientLabel, sessionClientKey, suggestName } from '../lib/clients.js';
import { modeConfig } from '../lib/modes.js';

const unit = (lang, mode) => modeConfig(mode || 'counseling').unit[lang];

/** 미분류 표기 */
const noneLabel = (lang) => L(lang, '미분류', 'Unassigned');

/** 내담자 한 명의 회기 줄 (모달·레일 공용) */
function sessionRow(s, lang, mode, activeId) {
  return `<button class="cl-s ${s.id === activeId ? 'on' : ''}" data-action="open:${esc(s.id)}">
    <span class="cl-s-no">${esc(unit(lang, s.mode || mode))} ${Number(s.sessionNo) || 1}</span>
    <span class="cl-s-meta">${esc(formatDate(s.date, lang))}${s.durationLabel && s.durationLabel !== '—' ? ` · ${esc(s.durationLabel)}` : ''}</span>
    ${s.turns && s.turns.length ? `<span class="cl-s-n">${s.turns.length}</span>` : '<span class="cl-s-n">0</span>'}
  </button>`;
}

/* ── 첫 화면: 이번 회기 내담자 ─────────────────────────────── */

export function clientStrip(state) {
  const lang = state.lang;
  const mode = state.mode;
  const groups = clientGroups(state.sessions, state.clients).filter((g) => g.key !== NO_CLIENT);
  const active = state.activeClient || '';
  const activeGroup = groups.find((g) => g.key === active);
  const nextNo = activeGroup ? activeGroup.count + 1 : 0;
  const hint = activeGroup
    ? L(lang, `${activeGroup.label} · ${nextNo}${unit(lang, mode)}로 저장됩니다`, `Saved as ${activeGroup.label} · session ${nextNo}`)
    : L(lang, '정하지 않으면 미분류로 저장되고, 나중에 언제든 지정할 수 있어요', 'If you skip this, it is saved as unassigned — you can set it later');

  const chips = groups.slice(0, 6).map((g) => `<button class="cl-chip ${g.key === active ? 'on' : ''}" data-action="client:pick:${encodeURIComponent(g.key)}">
      <b>${esc(g.label || suggestName(groups.indexOf(g) + 1))}</b><em>${g.count}</em>
    </button>`).join('');

  return `<div class="cl-strip" data-clients>
    <div class="cl-strip-h">
      <span class="cl-lbl">${icon('users', 'xs')}${esc(clientLabel(mode, lang))}</span>
      <span class="cl-hint">${esc(L(lang, '가명·이니셜로 적어 주세요', 'Use a pseudonym or initials'))}</span>
    </div>
    <div class="cl-strip-row">
      ${chips}
      ${active ? '' : `<button class="cl-chip on dashed" data-action="client:pick:${encodeURIComponent(NO_CLIENT)}">${esc(noneLabel(lang))}</button>`}
      <button class="cl-chip add" data-action="client:open">${icon('plus', 'xs')} ${esc(L(lang, `새 ${clientLabel(mode, lang)}`, 'New client'))}</button>
    </div>
    <p class="cl-note">${esc(hint)}</p>
  </div>`;
}

/* ── 회기 머리: 내담자 · N회기 (눌러서 바꾸기) ──────────────── */

export function clientBar(state) {
  const lang = state.lang;
  const s = state.session;
  if (!s) return '';
  const mode = s.mode || state.mode;
  const key = sessionClientKey(s);
  const role = clientLabel(mode, lang);
  const raw = key === NO_CLIENT ? '' : (s.client?.label || '');
  // 샘플처럼 라벨이 역할명으로 시작하면('내담자 A') 역할 표기와 겹치지 않게 이름만 보여 줍니다.
  const name = key === NO_CLIENT ? noneLabel(lang) : (raw.startsWith(role) ? raw.slice(role.length).trim() || raw : raw);
  return `<button class="cl-bar ${key === NO_CLIENT ? 'empty' : ''}" data-action="client:open:assign" title="${esc(L(lang, '내담자 바꾸기', 'Change client'))}">
    <span class="cl-bar-k">${esc(clientLabel(mode, lang))}</span>
    <b>${esc(name)}</b>
    <span class="cl-bar-no">${esc(unit(lang, mode))} ${Number(s.sessionNo) || 1}</span>
    ${icon('chevron', 'xs')}
  </button>`;
}

/* ── 좌측 레일: 내담자 → 회기 ──────────────────────────────── */

export function railClientList(state) {
  const lang = state.lang;
  const mode = state.mode;
  const groups = clientGroups(state.sessions, state.clients);
  if (!state.sessions.length) return `<li class="r-empty">${esc(L(lang, '아직 회기가 없습니다', 'No sessions yet'))}</li>`;
  return groups.map((g) => {
    const isNone = g.key === NO_CLIENT;
    return `<li class="cl-grp">
      <div class="cl-grp-h">
        <b>${esc(isNone ? noneLabel(lang) : g.label)}</b>
        <em>${g.count}${esc(unit(lang, mode))}</em>
      </div>
      ${g.sessions.slice(0, 4).map((s) => `<button class="r-item ${state.session && s.id === state.session.id ? 'on' : ''}" data-action="open:${esc(s.id)}">
        <span class="r-top"><b>${esc(unit(lang, s.mode || mode))} ${Number(s.sessionNo) || 1}</b><span class="r-no">${esc(formatDate(s.date, lang))}</span></span>
        <span class="r-meta">${esc(s.durationLabel || '')}${s.turns && s.turns.length ? ` · ${s.turns.length} ${esc(t(lang, 'sess.turns'))}` : ''}</span>
      </button>`).join('')}
      ${g.sessions.length > 4 ? `<div class="cl-more">+${g.sessions.length - 4}</div>` : ''}
    </li>`;
  }).join('');
}

/* ── 내담자 모달: 고르기 + 새로 만들기 + 회기 목록 ─────────── */

export function clientsModal(state) {
  const lang = state.lang;
  const mode = state.mode;
  const groups = clientGroups(state.sessions, state.clients);
  const assignMode = state.clientMode === 'assign' && !!state.session;
  const curKey = state.session ? sessionClientKey(state.session) : '';
  const pickBtn = (key, label) => `<button class="btn sm ${curKey === key ? 'on' : ''}" data-action="client:pick:${encodeURIComponent(key)}">${icon('check', 'xs')} ${esc(label)}</button>`;
  const newBtn = (key) => `<button class="btn sm" data-action="client:new-session:${encodeURIComponent(key)}">${icon('plus', 'xs')} ${esc(L(lang, '새 회기', 'New session'))}</button>`;
  const named = groups.filter((g) => g.key !== NO_CLIENT);
  const none = groups.find((g) => g.key === NO_CLIENT);
  const total = (state.sessions || []).length;
  const nextSuggestion = suggestName(named.length + 1);

  const editing = (g) => state.clientEdit === g.key;
  const rows = named.map((g) => `<section class="cl-card ${editing(g) ? 'editing' : ''}">
    <div class="cl-card-h">
      <span class="cl-av">${esc((g.label || '?').slice(0, 1))}</span>
      <span class="cl-t">
        ${editing(g)
          ? `<input id="cl-edit" class="input cl-edit" type="text" maxlength="24" value="${esc(g.label)}" autocomplete="off" spellcheck="false" aria-label="${esc(L(lang, '이름 수정', 'Rename'))}">`
          : `<b>${esc(g.label)}</b>`}
        <i>${g.count ? `${esc(unit(lang, mode))} ${g.count}` : L(lang, '아직 회기 없음', 'No sessions yet')}${g.last ? ` · ${esc(L(lang, '최근', 'last'))} ${esc(formatDate(g.last.date, lang))}` : ''}</i>
      </span>
      <span class="cl-tools">
        ${editing(g)
          ? `<button class="btn sm ink" data-action="client:rename-save:${encodeURIComponent(g.key)}">${esc(L(lang, '저장', 'Save'))}</button>
             <button class="btn sm" data-action="client:rename-cancel:${encodeURIComponent(g.key)}">${esc(L(lang, '취소', 'Cancel'))}</button>`
          : `<button class="mini" data-action="client:rename:${encodeURIComponent(g.key)}" title="${esc(L(lang, '이름 수정', 'Rename'))}">${esc(L(lang, '이름 수정', 'Rename'))}</button>
             <button class="ibtn del-cl" data-action="client:delete:${encodeURIComponent(g.key)}" title="${esc(L(lang, '지우기', 'Remove'))}" aria-label="${esc(L(lang, '지우기', 'Remove'))}">${icon('trash', 'sm')}</button>`}
        ${assignMode && !editing(g) ? pickBtn(g.key, L(lang, '이 회기로', 'Use for this')) : (!editing(g) ? newBtn(g.key) : '')}
      </span>
    </div>
    ${g.sessions.length ? `<div class="cl-list">${g.sessions.map((s) => sessionRow(s, lang, mode, state.session && state.session.id)).join('')}</div>` : ''}
  </section>`).join('');

  const body = `
    ${head(lang, L(lang, `${clientLabel(mode, lang)}별 회기`, `Sessions by ${clientLabel(mode, lang).toLowerCase()}`),
      L(lang, `회기를 만들 때 ${clientLabel(mode, lang)}를 고르면 1·2·3회기로 차례로 쌓입니다. 가명·이니셜이면 충분해요 — 기록은 이 브라우저에만 남습니다.`,
        'Pick a client when you start a session and it stacks up as session 1, 2, 3. A pseudonym is enough — records stay in this browser.'))}
    <div class="m-body cl-body">
      ${assignMode ? `<p class="cl-now">${icon('swap', 'xs')} ${esc(L(lang, `지금 ${state.session.client && state.session.client.label ? state.session.client.label : '미분류'} · ${Number(state.session.sessionNo) || 1}${unit(lang, state.session.mode || mode)} — 옮길 ${clientLabel(mode, lang)}를 고르세요`, `Now ${state.session.client && state.session.client.label ? state.session.client.label : 'unassigned'} · session ${Number(state.session.sessionNo) || 1} — pick the client to move it to`))}</p>` : ''}
      ${total > 1 ? `<div class="cl-search">
        <label class="cl-search-l" for="cl-search">${icon('search', 'xs')}
          <input id="cl-search" class="input" type="search" autocomplete="off" spellcheck="false"
            placeholder="${esc(L(lang, '이름이나 날짜로 회기 찾기 (예: 김○○, 12월)', 'Find a session by name or date (e.g. J.K., Dec)'))}" />
        </label>
        <span class="cl-search-n" id="cl-search-n">${esc(L(lang, `회기 ${total}`, `${total} sessions`))}</span>
      </div>` : ''}
      <div class="cl-new">
        <label class="cl-new-l" for="cl-name">${esc(L(lang, `새 ${clientLabel(mode, lang)}`, 'New client'))}</label>
        <div class="cl-new-row">
          <input id="cl-name" class="input" type="text" maxlength="24" autocomplete="off" spellcheck="false"
            placeholder="${esc(L(lang, `가명 또는 이니셜 (예: ${nextSuggestion}, 김○○)`, `Pseudonym or initials (e.g. ${nextSuggestion}, J.K.)`))}" />
          <button class="btn ink" data-action="client:create">${icon('plus', 'xs')} ${esc(L(lang, '추가', 'Add'))}</button>
        </div>
        <p class="fhint">${esc(L(lang, '실명 대신 가명을 쓰면 축어록·일지·내보내기까지 같은 이름으로 정리됩니다.', 'A pseudonym carries through the verbatim, the note and every export.'))}</p>
      </div>

      ${rows || `<p class="cl-empty">${esc(L(lang, `아직 ${clientLabel(mode, lang)}가 없습니다. 위에 가명을 하나 적으면 첫 회기가 그 이름으로 쌓입니다.`, `No ${clientLabel(mode, lang).toLowerCase()} yet. Add a name above and your first session will stack under it.`))}</p>`}

      ${assignMode || (none && none.count) ? `<section class="cl-card none">
        <div class="cl-card-h">
          <span class="cl-av ghost">?</span>
          <span class="cl-t"><b>${esc(noneLabel(lang))}</b><i>${esc(none && none.count ? L(lang, `내담자를 정하지 않은 회기 ${none.count}개`, `${none.count} session(s) without a client`) : L(lang, '내담자를 정하지 않은 회기', 'Sessions without a client'))}</i></span>
          ${assignMode ? pickBtn(NO_CLIENT, L(lang, '미분류로', 'Unassigned')) : ''}
        </div>
        ${none && none.sessions.length ? `<div class="cl-list">${none.sessions.map((s) => sessionRow(s, lang, mode, state.session && state.session.id)).join('')}</div>` : ''}
      </section>` : ''}

      <p class="cl-save">${icon('lock', 'xs')} ${esc(L(lang, '이 목록은 이 브라우저의 이 탭에만 있습니다 · PIN·패닉 와이프로 함께 지워집니다', 'This list lives only in this tab · cleared with PIN lock and panic wipe'))}</p>
    </div>
    <div class="m-foot">
      <span class="grow"></span>
      <button class="btn" data-action="modal:close">${esc(t(lang, 'common.close'))}</button>
    </div>`;
  return body;
}

function head(lang, title, sub) {
  return `
  <div class="m-head">
    <div>
      <h2>${esc(title)}</h2>
      ${sub ? `<p>${esc(sub)}</p>` : ''}
    </div>
    <button class="ibtn" data-action="modal:close" aria-label="${esc(t(lang, 'common.close'))}">${icon('x')}</button>
  </div>`;
}

export { head };
