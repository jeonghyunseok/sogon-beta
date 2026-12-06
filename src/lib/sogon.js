/**
 * 소곤 (Sogon) — 브랜드 캐릭터
 * ------------------------------------------------------------------
 * 상담실의 '소곤소곤'에서 온 이름. 둥근 말풍선 실루엣에 두 눈만 남긴
 * 기하학적 2D 캐릭터입니다. 장식은 최소로, 숨쉬기와 눈 깜빡임만 CSS로 움직입니다.
 * 이모지·비트맵 없이 인라인 SVG라 미니앱·오프라인에서도 그대로 보입니다.
 */

const BODY = 'M20 6h24a14 14 0 0 1 14 14v14a14 14 0 0 1-14 14H31.5l-11 9.4 2.1-9.7H20A14 14 0 0 1 6 34V20A14 14 0 0 1 20 6Z';

/**
 * 캐릭터 본체.
 * @param {number} size px
 * @param {'blue'|'ink'} tone
 * @param {string} cls 추가 클래스
 */
export function sogon(size = 56, tone = 'blue', cls = '') {
  const fill = tone === 'ink' ? 'var(--sogon-ink, #191F28)' : 'var(--sogon-fill, #3182F6)';
  return `<span class="sogon ${cls}" style="--sogon-size:${size}px" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" focusable="false">
      <g class="sogon-body">
        <path d="${BODY}" fill="${fill}"/>
        <rect class="sogon-eye eye-l" x="21.5" y="27" width="7" height="10" rx="3.5" fill="#fff"/>
        <rect class="sogon-eye eye-r" x="35.5" y="27" width="7" height="10" rx="3.5" fill="#fff"/>
      </g>
    </svg>
  </span>`;
}

/** 로고용 — 같은 실루엣을 꽉 채운 작은 마크 */
export function sogonMark(size = 22) {
  return `<span class="sogon sogon-mark" style="--sogon-size:${size}px" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" focusable="false">
      <g class="sogon-body">
        <path d="${BODY}" fill="var(--sogon-fill, #3182F6)"/>
        <rect class="sogon-eye eye-l" x="21.5" y="27" width="7" height="10" rx="3.5" fill="#fff"/>
        <rect class="sogon-eye eye-r" x="35.5" y="27" width="7" height="10" rx="3.5" fill="#fff"/>
      </g>
    </svg>
  </span>`;
}

/**
 * 캐릭터 + 말풍선 한 줄.
 * @param {{name?:string, text:string, size?:number, tone?:string}} o
 */
export function sogonSays({ name = '소곤', text, size = 60, tone = 'blue' }) {
  return `<div class="says">
    ${sogon(size, tone)}
    <div class="says-b">
      <span class="says-name">${escapeHTML(name)}</span>
      <p>${escapeHTML(text)}</p>
    </div>
  </div>`;
}

/** 작은 대화 아바타 (기법 제안 스레드) */
export function sogonAvatar(size = 30) {
  return `<span class="msg-avatar">${sogon(size)}</span>`;
}

function escapeHTML(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
