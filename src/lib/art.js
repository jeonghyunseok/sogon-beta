/**
 * 플랫 벡터 일러스트 — 토스 톤(단순한 면, 토스 블루 한 색)
 * 외부 이미지 없이 인라인 SVG로 그립니다. 미니앱·오프라인에서도 그대로 보입니다.
 */

/** 문서 + 방패(개인정보 보호) */
export function artShieldDoc(size = 132) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 132 132" fill="none" aria-hidden="true" focusable="false">
    <rect x="14" y="12" width="72" height="88" rx="18" fill="#E8F3FF"/>
    <rect x="30" y="34" width="40" height="7" rx="3.5" fill="#BBD9FF"/>
    <rect x="30" y="50" width="28" height="7" rx="3.5" fill="#BBD9FF"/>
    <rect x="30" y="66" width="34" height="7" rx="3.5" fill="#BBD9FF"/>
    <rect x="30" y="82" width="20" height="7" rx="3.5" fill="#BBD9FF"/>
    <circle cx="96" cy="88" r="30" fill="#3182F6"/>
    <path d="M96 72l12.5 4.6v9.2c0 7.2-5.1 12.6-12.5 14.9-7.4-2.3-12.5-7.7-12.5-14.9v-9.2L96 72Z" fill="#fff"/>
    <path d="M90 87.4l4.4 4.4 7.8-8.4" stroke="#3182F6" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

/** 빈 화면용 — 기록지 한 장 */
export function artSheet(size = 96) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 96 96" fill="none" aria-hidden="true" focusable="false">
    <rect x="16" y="10" width="56" height="70" rx="14" fill="#E8F3FF"/>
    <rect x="16" y="10" width="56" height="70" rx="14" stroke="#BBD9FF" stroke-width="2"/>
    <rect x="28" y="28" width="32" height="6" rx="3" fill="#3182F6" opacity="0.5"/>
    <rect x="28" y="42" width="24" height="6" rx="3" fill="#3182F6" opacity="0.3"/>
    <rect x="28" y="56" width="30" height="6" rx="3" fill="#3182F6" opacity="0.3"/>
    <circle cx="68" cy="70" r="14" fill="#3182F6"/>
    <path d="M62.5 70h11M68 64.5v11" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>
  </svg>`;
}
