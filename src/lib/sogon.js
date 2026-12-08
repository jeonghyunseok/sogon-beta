/**
 * 브랜드 심볼 조각 — 헤더·아바타·아이콘에서 함께 쓰는 마크
 * ------------------------------------------------------------------
 * 캐릭터는 v0.9.4에서 걷어냈습니다. 남은 것은 기하학적 심볼 하나입니다.
 * (원본 도형: src/lib/mark.js)
 */
import { markSVG } from './mark.js';

/** 마크 한 개 — 타일형(파란 스퀘어 + 흰 파형). */
export function sogonMark(size = 26, opt = {}) {
  const tile = opt.tile !== false;
  return `<span class="sogon-mark" style="--smk:${size}px" aria-hidden="true">${markSVG(size, { tile, mono: opt.mono })}</span>`;
}

/** 작은 대화 아바타 (기법 제안 스레드) */
export function sogonAvatar(size = 30) {
  return `<span class="msg-avatar">${sogonMark(size)}</span>`;
}
