/**
 * 브랜드 시스템 — 소곤(Sogon) 마크 · 락업 · 공유 문구
 * ------------------------------------------------------------------
 * 마크는 '말풍선 + 목소리'입니다. 속삭이듯 살짝 기울어진 말풍선 안에
 * 세 개의 목소리 막대와 작은 쉼표 점을 두었습니다. 대화(상담)와 기록(축어록)이
 * 한 형태 안에 있고, 16px 파비톤에서도 실루엣이 남습니다.
 *
 * 네온·과한 그라데이션 없이 한 방향의 빛만 씁니다(토스 톤 유지).
 */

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
 * 마크 한 개.
 * @param {number} size px
 * @param {object} opt { flat: 한 색(모노) }
 */
export function brandMark(size = 30, opt = {}) {
  const n = ++uid;
  const gid = `sgm${n}`;
  const flat = opt.flat;
  const tile = flat ? flat : `url(#${gid})`;
  const glyph = flat ? '#FFFFFF' : '#FFFFFF';
  const inner = flat ? 'none' : `#2160E8`;

  return `<svg class="brand-mark" width="${size}" height="${size}" viewBox="0 0 512 512" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="${gid}" x1="0.12" y1="0" x2="0.88" y2="1">
        <stop offset="0" stop-color="#3A78F5"/>
        <stop offset="0.55" stop-color="#2160E8"/>
        <stop offset="1" stop-color="#1B4BCB"/>
      </linearGradient>
      <radialGradient id="${gid}g" cx="28%" cy="10%" r="72%">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.20"/>
        <stop offset="0.7" stop-color="#FFFFFF" stop-opacity="0.02"/>
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" rx="118" fill="${tile}"/>
    ${flat ? '' : `<rect width="512" height="512" rx="118" fill="url(#${gid}g)"/>`}
    <g transform="rotate(-6 256 256)">
      <path d="M178 138h206c36 0 65 29 65 65v92c0 36-29 65-65 65H246l-34 46c-6 8-19 6-21-4l-9-42c-30-11-52-40-52-72v-85c0-36 29-65 65-65Z" fill="${glyph}"/>
      <g fill="${inner}">
        <rect x="204" y="222" width="26" height="64" rx="13"/>
        <rect x="248" y="200" width="26" height="108" rx="13"/>
        <rect x="292" y="218" width="26" height="72" rx="13"/>
        <circle cx="356" cy="256" r="12" opacity="0.5"/>
      </g>
    </g>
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
    <span class="sogon-mark">${brandMark(size)}</span>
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
