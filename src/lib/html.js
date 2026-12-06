/** HTML 이스케이프 — 화면 코드 전반에서 쓰는 작은 도구 */
const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => MAP[c]);
