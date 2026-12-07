/**
 * 브랜드 시스템 — 소곤(Sogon) 손그림 마크 · 워드마크 · 공유 문구
 * ------------------------------------------------------------------
 * 마크는 손으로 그린 말풍선 하나와 그 안의 쉼표(,)입니다.
 *   · 말풍선 = 상담(속삭임 · 경청 · 연결)
 *   · 쉼표   = 마음의 쉼표, 회기를 마치고 숨을 고르는 자리
 * 잉크 펜 질감을 그대로 살린 벡터 패스(src/lib/brand-path.js)를
 * 크림색 종이 타일 위에 얹어 16px에서도 실루엣이 남습니다.
 * 글자는 명조 계열 워드마크로 조용한 인상을 줍니다.
 */
import { MARK_D } from './brand-path.js';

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
 * 마크 한 개 — 크림 종이 타일 + 잉크 글리프.
 * @param {number} size px
 * @param {object} opt { flat: 한 색(모노) }
 */
export function brandMark(size = 30, opt = {}) {
  const n = ++uid;
  const gid = `sgm${n}`;
  const flat = opt.flat;
  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="${gid}" cx="30%" cy="12%" r="96%">
        <stop offset="0" stop-color="#FFFCF6"/>
        <stop offset="1" stop-color="#F7EAD4"/>
      </radialGradient>
    </defs>
    <rect width="100" height="100" rx="26" fill="${flat || `url(#${gid})`}"/>
    <path fill-rule="evenodd" fill="${flat ? '#FFFFFF' : '#26282F'}" d="${MARK_D}"/>
  </svg>`;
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
