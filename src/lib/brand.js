/**
 * 브랜드 시스템 — 소곤(Sogon) 심볼 · 워드마크 · 공유 문구
 * ------------------------------------------------------------------
 * 심볼은 목소리의 결을 세 개의 둥근 바로 줄인 기하학 마크입니다.
 * 파란 스퀘어 타일 위 흰 파형 — 16px에서도 형태가 남고, 512px에서도 정교합니다.
 * 원본 도형은 src/lib/mark.js 하나뿐입니다.
 */
import { markSVG } from './mark.js';

let uid = 0;

export const BRAND = {
  ko: '소곤',
  en: 'Sogon',
  tagline: { ko: '상담 축어록 · 수퍼비전 노트', en: 'Session notes, quietly' },
  short: { ko: '상담 기록', en: 'Session notes' },
  url: 'https://jeonghyunseok.github.io/sogon-beta/',
};

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * 마크 한 개 — 파란 스퀘어 타일 + 흰 파형.
 * @param {number} size px
 * @param {object} opt { mono: 한 색(잉크)으로 }
 */
export function brandMark(size = 30, opt = {}) {
  uid += 1;
  return `<span class="brand-mark" aria-hidden="true">${markSVG(size, { tile: opt.tile !== false, mono: opt.mono })}</span>`;
}

/** 단어 로고 — 소곤 (Sogon). 헤더·푸터·공유 카드 공통 */
export function brandWord(lang = 'ko', size = 20) {
  const en = lang === 'en';
  return `<span class="brand-word" style="--bw:${size}px">
    <b>${esc(en ? 'Sogon' : '소곤')}</b>${en ? `<i>${esc('소곤')}</i>` : `<i>Sogon</i>`}
  </span>`;
}

/**
 * 헤더용 락업 — 마크 + 이름 + (선택) 한 줄 설명.
 * 좁은 화면에서는 설명이 숨습니다(CSS).
 */
export function brandLockup({ lang = 'ko', size = 30, sub = true, cls = '' } = {}) {
  return `<span class="brand-lock ${cls}">
    <span class="sogon-mark-wrap">${brandMark(size)}</span>
    ${brandWord(lang, 19)}
    ${sub ? `<span class="brand-rule" aria-hidden="true"></span><span class="brand-sub">${esc(BRAND.tagline[lang] || BRAND.tagline.ko)}</span>` : ''}
  </span>`;
}

/** 공유 문구 — 메신저·블로그에 붙여 넣을 때 그대로 읽히는 두 줄 */
export function shareText(lang = 'ko') {
  return lang === 'ko'
    ? `소곤 — 상담 회기 녹음 하나로 축어록·상담일지·사례개념화까지.\n로그인 없이, 음성은 기기 안에서, 지금은 무료 베타.\n${BRAND.url}`
    : `Sogon — one session recording becomes a verbatim, a progress note and a case formulation.\nNo login, audio stays on your device, free while in beta.\n${BRAND.url}`;
}
