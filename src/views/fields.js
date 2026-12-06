/** 공통 필드 렌더러 — 마스킹된 인라인 편집 · 추가/삭제 버튼 */
import { t } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { renderMaskedHTML } from '../lib/masking.js';
import { esc } from './shell.js';

export const mSeg = (state, text) => {
  const res = state.masker ? state.masker.apply(text) : { segments: [{ text, rule: null }] };
  return renderMaskedHTML(res.segments, state.masked);
};

export const ed = (state, path, text, cls = '') =>
  `<div class="ed ${cls}" data-edit="${esc(path)}">${mSeg(state, text)}</div>`;

export const addBtn = (lang, path, label) =>
  `<button class="add" data-add="${esc(path)}">${icon('plus', 'xs')} ${esc(label || t(lang, 'edit.add'))}</button>`;

export const delBtn = (lang, path) =>
  `<button class="del" data-del="${esc(path)}" title="${esc(t(lang, 'edit.delete'))}" aria-label="${esc(t(lang, 'edit.delete'))}">${icon('x', 'xs')}</button>`;
