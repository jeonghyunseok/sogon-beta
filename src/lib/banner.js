/**
 * 첫 화면 배너 — '녹음 하나면 충분해요'
 * ------------------------------------------------------------------
 * 제목만 있던 자리를 배너 한 장으로 바꿉니다. 규칙은 세 가지입니다.
 *   · 배너는 '자리'입니다 — .home-banner 안의 .hb-copy 만 바꾸면
 *     공지·캠페인·핵심 메시지 배너로 그대로 쓸 수 있습니다.
 *   · 글자는 제목 하나만. (설명 문구를 넣지 않습니다)
 *   · 그림은 CSS 배경(따뜻한 크림·테라코타 일러스트)이라, 문구를 바꿔도
 *     그림이 글자를 방해하지 않도록 왼쪽에 크림 여백을 비워 둡니다.
 *
 * 라이트/다크 그림은 CSS 의 .home-banner 배경에서 바뀝니다.
 */
import { esc } from './html.js';

/**
 * 홈 배너 한 장.
 * @param {string} title 이미 번역된 제목
 */
export function heroBanner(title) {
  return `<section class="home-banner" data-banner="hero">
      <span class="hb-grain" aria-hidden="true"></span>
      <div class="hb-copy">
        <h1>${esc(title)}</h1>
      </div>
    </section>`;
}
