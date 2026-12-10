/**
 * 첫 화면 배너 — '녹음 시작' 히어로
 * ------------------------------------------------------------------
 * 배너 전체가 녹음 버튼입니다(v0.9.18). v0.9.19 에서 버튼만 다시 디자인했습니다.
 * 규칙은 그대로입니다.
 *   · 배너는 <button>(또는 미니앱에서는 <a>) — 누르면 바로 녹음 화면으로 갑니다.
 *     안에 또 다른 버튼을 두지 않고, 필 모양은 <span> 입니다.
 *   · 글자는 두 줄만 — 필(동작 이름) + 한 줄 안내. 설명은 늘리지 않습니다.
 *   · 그림은 CSS 배경(따뜻한 크림·테라코타 일러스트)이고, 필은 그림의 잉크와 같은
 *     다크 에스프레소 한 색입니다. 보라·파랑 큰 덩어리는 쓰지 않습니다.
 *
 * 라이트/다크 그림은 CSS 의 .home-banner 배경에서 바뀝니다.
 */
import { esc } from './html.js';
import { icon } from './icons.js';

/**
 * 홈 배너 한 장 — 그 자체가 '녹음 시작' 동작입니다.
 * @param {object} o
 * @param {string} o.cta   이미 번역된 동작 이름 (필 안의 글자)
 * @param {string} [o.hint] 이미 번역된 한 줄 (필 아래 작은 안내)
 * @param {boolean} [o.lock] 안내 앞에 자물쇠 아이콘 (기기 안에서만 처리된다는 뜻)
 * @param {string} [o.action] data-action (버튼일 때). 없으면 링크로 그립니다.
 * @param {string} [o.href] 링크 주소 (미니앱처럼 마이크가 막힌 화면 → 브라우저)
 * @param {string} [o.aria] 스크린리더용 설명 (없으면 cta + hint)
 */
export function heroBanner({ cta, hint = '', lock = false, action = '', href = '', aria = '' } = {}) {
  const label = esc(aria || (hint ? `${cta} — ${hint}` : cta));
  const hintLine = hint
    ? `<span class="hb-hint">${lock ? icon('lock', 'xs') : ''}<span>${esc(hint)}</span></span>`
    : '';
  const inner = `<span class="hb-grain" aria-hidden="true"></span>
      <span class="hb-copy">
        <span class="hb-cta">
          <span class="hb-cta-ic" aria-hidden="true">${icon('mic', 'sm')}</span>
          <span class="hb-cta-t">${esc(cta)}</span>
          <span class="hb-cta-go" aria-hidden="true">${icon('chevronRight', 'sm')}</span>
        </span>
        ${hintLine}
      </span>`;

  if (href) {
    return `<a class="home-banner hb-link" data-banner="hero" href="${esc(href)}" target="_blank" rel="noopener" aria-label="${label}">
      ${inner}
    </a>`;
  }
  return `<button class="home-banner" type="button" data-banner="hero" data-action="${esc(action)}" aria-label="${label}">
      ${inner}
    </button>`;
}
