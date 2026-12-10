/**
 * 넓은 화면(≥900px) 전용 오른쪽 기둥
 * ------------------------------------------------------------------
 * 폰 화면(v0.9.20)은 한 줄도 바꾸지 않습니다. 이 조각들은 CSS 가 900px 미만에서
 * display:none 으로 감추고, 900px 이상에서만 오른쪽 기둥에 붙습니다.
 *   · 홈        — 내담자 카드 격자 + 최근 회기(없으면 샘플 미리보기)
 *   · 새 회기    — 이번 회기 내담자 + 최근 회기
 *   · 회기 화면  — 회기 요약 + 빠른 동작 + 중요 순간
 * 설명 문구는 짧게, 실제로 눌러 쓸 수 있는 것만 둡니다.
 */
import { t, L, formatDate } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { clientGroups, NO_CLIENT, clientLabel, suggestName, sessionClientKey } from '../lib/clients.js';
import { modeConfig } from '../lib/modes.js';
import { speakerStats } from '../model.js';

const unit = (lang, mode) => modeConfig(mode || 'counseling').unit[lang];
const initial = (label, i) => esc(String(label || suggestName(i + 1)).slice(0, 1));
const shortWhen = (date, lang) => (date ? formatDate(date, lang) : '');
/** 카드 안에서는 연도를 빼고 '12. 4.' 만 — 두 칸 카드에서 잘리지 않게. */
const shortDay = (date, lang) => {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return lang === 'en'
    ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    : `${d.getMonth() + 1}. ${d.getDate()}.`;
};

/* ── 내담자 카드 격자 ─────────────────────────────────────── */

function clientGrid(state, lang) {
  const mode = state.mode;
  const groups = clientGroups(state.sessions, state.clients).filter((g) => g.key !== NO_CLIENT);
  const active = state.activeClient || '';
  const addTile = `<button class="hs-cl hs-add-tile" data-action="client:open">
      <span class="hs-cl-av">${icon('plus', 'sm')}</span>
      <span class="hs-cl-t"><b>${esc(L(lang, '새 ' + clientLabel(mode, lang), 'New client'))}</b>
        <i>${esc(L(lang, '가명·이니셜', 'Pseudonym'))}</i></span>
    </button>`;
  if (!groups.length) return `<div class="hs-grid">${addTile}</div>`;
  return `<div class="hs-grid">${groups.map((g, i) => `<button class="hs-cl ${g.key === active ? 'on' : ''}"
      data-action="client:pick:${encodeURIComponent(g.key)}"
      title="${esc(g.label || suggestName(i + 1))}">
      <span class="hs-cl-av">${initial(g.label, i)}</span>
      <span class="hs-cl-t">
        <b>${esc(g.label || suggestName(i + 1))}</b>
        <i>${g.count ? `${g.count}${esc(unit(lang, mode))} · ${esc(shortDay(g.last?.date, lang))}` : esc(L(lang, '회기 없음', 'No sessions'))}</i>
      </span>
    </button>`).join('')}${addTile}</div>`;
}

/* ── 회기 줄 ─────────────────────────────────────────────── */

function recentRows(state, limit = 5) {
  const lang = state.lang;
  const mode = state.mode;
  const list = (state.sessions || []).slice(0, limit);
  if (!list.length) return '';
  return `<ul class="hs-rows">${list.map((s) => `<li>
      <button class="hs-row" data-action="open:${esc(s.id)}">
        <span class="hs-row-t">
          <b>${esc(s.client?.label || L(lang, '미분류', 'Unassigned'))}</b>
          <i>${esc(shortWhen(s.date, lang))}${s.durationLabel && s.durationLabel !== '—' ? ` · ${esc(s.durationLabel)}` : ''}${s.turns?.length ? ` · ${s.turns.length}${esc(t(lang, 'sess.turns'))}` : ''}</i>
        </span>
        <span class="hs-row-no">${esc(unit(lang, s.mode || mode))} ${Number(s.sessionNo) || 1}</span>
      </button>
    </li>`).join('')}</ul>`;
}

function sampleCard(lang) {
  return `<button class="hs-sample" data-action="start:sample">
    <span class="hs-sample-ic">${icon('play', 'sm')}</span>
    <span class="hs-sample-t">
      <b>${esc(L(lang, '샘플 회기', 'Sample session'))}</b>
      <i>${esc(L(lang, '축어록·상담일지가 채워진 50분 회기', 'A 50-minute session with the note filled in'))}</i>
    </span>
    ${icon('chevronRight', 'sm')}
  </button>`;
}

/* ── 홈 오른쪽 기둥 ───────────────────────────────────────── */

export function homeSide(state) {
  const lang = state.lang;
  const mode = state.mode;
  const groups = clientGroups(state.sessions, state.clients).filter((g) => g.key !== NO_CLIENT);
  const total = (state.sessions || []).length;

  return `
  <aside class="hs" aria-label="${esc(L(lang, '내담자와 최근 회기', 'Clients and recent sessions'))}">
    <section class="hs-card">
      <div class="hs-h">
        <h2>${esc(clientLabel(mode, lang))}</h2>
        <em>${groups.length}</em>
        <button class="mini hs-new" data-action="client:open">${icon('plus', 'xs')} ${esc(L(lang, '새 ' + clientLabel(mode, lang), 'New client'))}</button>
      </div>
      ${clientGrid(state, lang)}
    </section>

    <section class="hs-card">
      <div class="hs-h">
        <h2>${esc(L(lang, '최근 회기', 'Recent sessions'))}</h2>
        <em>${total}</em>
      </div>
      ${total ? recentRows(state, 5) : ''}
      ${total ? `<button class="mini hs-more" data-action="client:open">${esc(L(lang, '전체 보기', 'See all'))} ${icon('chevronRight', 'xs')}</button>` : sampleCard(lang)}
    </section>
  </aside>`;
}

/* ── 새 회기 오른쪽 기둥 ──────────────────────────────────── */

export function workSide(state) {
  const lang = state.lang;
  const mode = state.mode;
  const role = clientLabel(mode, lang);
  const active = (state.clients || []).find((c) => c.id === state.activeClient) || null;
  const total = (state.sessions || []).length;

  return `
  <aside class="ws" aria-label="${esc(L(lang, '이번 회기', 'This session'))}">
    <section class="hs-card">
      <div class="hs-h"><h2>${esc(L(lang, '이번 회기', 'This session'))}</h2></div>
      <button class="ws-client ${active ? '' : 'empty'}" data-action="client:open">
        <span class="hs-cl-av">${active ? esc(String(active.label || '?').slice(0, 1)) : '?'}</span>
        <span class="hs-cl-t">
          <b>${esc(active ? active.label : L(lang, '미분류', 'Unassigned'))}</b>
          <i>${esc(active ? L(lang, `${role}를 바꾸려면 누르세요`, 'Tap to change') : L(lang, `${role}를 고르면 그 이름으로 쌓입니다`, `Pick a ${role.toLowerCase()} to file it under`))}</i>
        </span>
        ${icon('chevronRight', 'sm')}
      </button>
      <p class="ws-note">${icon('lock', 'xs')} ${esc(L(lang, '이 브라우저에만 저장됩니다', 'Saved in this browser only'))}</p>
    </section>

    <section class="hs-card">
      <div class="hs-h">
        <h2>${esc(L(lang, '최근 회기', 'Recent sessions'))}</h2>
        <em>${total}</em>
      </div>
      ${total ? recentRows(state, 4) : sampleCard(lang)}
    </section>
  </aside>`;
}

/* ── 회기 화면 오른쪽 기둥 ────────────────────────────────── */

export function sessionSide(state) {
  const lang = state.lang;
  const s = state.session;
  if (!s) return '';
  const mode = s.mode || state.mode;
  const m = modeConfig(mode);
  const st = speakerStats(s);
  const roles = m.roleOrder.map((sp) => ({ sp, label: m.roles[sp].label[lang], ratio: ({ k: st.kRatio, c: st.cRatio, x: st.xRatio })[sp] || 0 }));
  const marks = s.marks || [];
  const label = sessionClientKey(s) === NO_CLIENT ? L(lang, '미분류', 'Unassigned') : (s.client?.label || '');

  return `
  <aside class="ss" aria-label="${esc(L(lang, '회기 요약', 'Session summary'))}">
    <section class="hs-card">
      <div class="hs-h"><h2>${esc(L(lang, '회기 요약', 'Session'))}</h2></div>
      <dl class="ss-kv">
        <div><dt>${esc(clientLabel(mode, lang))}</dt><dd>${esc(label)}</dd></div>
        <div><dt>${esc(m.unit[lang])}</dt><dd>${Number(s.sessionNo) || 1}</dd></div>
        <div><dt>${esc(L(lang, '날짜', 'Date'))}</dt><dd>${esc(formatDate(s.date, lang))}${s.time ? ` ${esc(s.time)}` : ''}</dd></div>
        <div><dt>${esc(L(lang, '길이', 'Length'))}</dt><dd>${esc(s.durationLabel || '—')}</dd></div>
        <div><dt>${esc(L(lang, '발화', 'Turns'))}</dt><dd>${st.total}</dd></div>
      </dl>
      ${st.total ? `<div class="ss-spk" aria-hidden="true">
        ${roles.map((r) => `<span class="ss-spk-row"><em>${esc(r.label)}</em>
          <span class="ss-spk-bar"><i style="width:${Math.max(0, Math.min(100, r.ratio))}%"></i></span>
          <b>${r.ratio}%</b></span>`).join('')}
      </div>` : ''}
    </section>

    <section class="hs-card">
      <div class="hs-h"><h2>${esc(L(lang, '빠른 동작', 'Actions'))}</h2></div>
      <div class="ss-acts">
        <button class="ss-act" data-action="modal:pii">${icon('shield', 'sm')} ${esc(t(lang, 'nav.pii'))}</button>
        <button class="ss-act" data-action="modal:export">${icon('download', 'sm')} ${esc(t(lang, 'nav.export'))}</button>
        <button class="ss-act" data-action="copy">${icon('copy', 'sm')} ${esc(t(lang, 'exp.copy'))}</button>
        <button class="ss-act" data-action="modal:export">${icon('print', 'sm')} ${esc(t(lang, 'exp.print'))}</button>
        <button class="ss-act wide" data-action="reanalyze">${icon('refresh', 'sm')} ${esc(t(lang, 'toolbar.reanalyze'))}</button>
      </div>
    </section>

    ${marks.length ? `<section class="hs-card">
      <div class="hs-h"><h2>${esc(L(lang, '중요 순간', 'Key moments'))}</h2><em>${marks.length}</em></div>
      <div class="ss-marks">
        ${marks.map((mk) => `<button class="ss-mark" data-action="mark:goto:${esc(mk.id)}">${icon('bookmark', 'xs')} ${esc(mk.label || `${String(Math.floor((mk.t || 0) / 60)).padStart(2, '0')}:${String(Math.floor((mk.t || 0) % 60)).padStart(2, '0')}`)}</button>`).join('')}
      </div>
    </section>` : ''}
  </aside>`;
}
