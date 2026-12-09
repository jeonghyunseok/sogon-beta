/** 공통 필드 렌더러 — 읽기 전용 텍스트 · 연필(수정)·추가/삭제 버튼 */
import { t } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { renderMaskedHTML } from '../lib/masking.js';
import { esc } from './shell.js';

export const mSeg = (state, text) => {
  const res = state.masker ? state.masker.apply(text) : { segments: [{ text, rule: null }] };
  return renderMaskedHTML(res.segments, state.masked);
};

/**
 * 읽기 전용 텍스트 + 수정(연필) 버튼.
 *  · 본문을 눌러도 인풋이 열리지 않습니다 — 스크롤 중 오작동 방지.
 *  · 연필을 누른 그 자리에서만 편집이 시작되고, Enter·포커스 아웃·완료로 끝납니다.
 *  · opts.pencil === false 이면 연필 없이 텍스트만(행 단위 수정 버튼을 따로 두는 표에서 사용).
 */
export const ed = (state, path, text, cls = '', opts = {}) => {
  const body = `<div class="ed ${cls}" data-edit="${esc(path)}">${mSeg(state, text)}</div>`;
  if (opts.pencil === false) return body;
  const label = t(state.lang || 'ko', 'edit.edit');
  return `<div class="ed-wrap">${body}<button type="button" class="ed-btn" data-editstart="${esc(path)}" title="${esc(label)}" aria-label="${esc(label)}">${icon('pencil', 'xs')}</button></div>`;
};

/** 행 전체(시간·이름·설명 등)를 한 번에 고치는 연필 — 삭제 버튼 바로 옆에 */
export const rowEditBtn = (state, path) => {
  const label = t(state.lang || 'ko', 'edit.edit');
  return `<button type="button" class="ed-btn row-ed-btn" data-editrow="${esc(path)}" title="${esc(label)}" aria-label="${esc(label)}">${icon('pencil', 'xs')}</button>`;
};

export const addBtn = (lang, path, label) =>
  `<button class="add" data-add="${esc(path)}">${icon('plus', 'xs')} ${esc(label || t(lang, 'edit.add'))}</button>`;

export const delBtn = (lang, path) =>
  `<button class="del" data-del="${esc(path)}" title="${esc(t(lang, 'edit.delete'))}" aria-label="${esc(t(lang, 'edit.delete'))}">${icon('x', 'xs')}</button>`;
