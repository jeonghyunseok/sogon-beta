/**
 * 도입 · 제휴 · Pro 문의 — 개인정보를 코드에 남기지 않는 전달 경로
 * ------------------------------------------------------------------
 * 1) 폼 URL(Formspree/Tally/Google Form)이 설정에 있으면 JSON POST 로 전송합니다.
 * 2) 없으면 GitHub 이슈 작성 화면을 엽니다(공개 게시임을 화면에서 먼저 알립니다).
 * 3) 운영자 이메일을 설정에 넣어 두면 mailto 로 열 수 있습니다.
 * 4) 언제나 '복사'로 내용을 가져갈 수 있습니다.
 *
 * 기본값에는 전화번호·개인 이메일이 들어 있지 않습니다.
 */

export const CONTACT_TYPES = [
  { id: 'pilot', ko: '기관 · 센터 파일럿 도입', en: 'Pilot for an organization' },
  { id: 'pro', ko: 'Pro 유료 사전신청', en: 'Pro early access' },
  { id: 'partner', ko: '사업 제휴 · 투자', en: 'Partnership or investment' },
  { id: 'feature', ko: '맞춤 기능 요청', en: 'Custom feature request' },
];

export const ISSUE_BASE = 'https://github.com/jeonghyunseok/sogon-beta/issues/new';

/**
 * 기본 수신 메일 — 폼 서버 없이도 문의가 실제로 도착하는 유일한 경로입니다.
 * (전화번호·집 주소 같은 개인정보는 넣지 않습니다. 사업용 주소만 씁니다.)
 */
export const OPERATOR_EMAIL = 'jhs92043@gmail.com';

const SCALES = ['1', '2-5', '6-20', '21-100', '100+'];

export function typeLabel(id, lang) {
  const t = CONTACT_TYPES.find((x) => x.id === id) || CONTACT_TYPES[0];
  return t[lang] || t.ko;
}

/** 문의 내용을 사람이 읽기 좋은 한 덩어리로. */
export function buildInquiry({ type, org, scale, contact, body }, lang) {
  const L = (ko, en) => (lang === 'ko' ? ko : en);
  return [
    L('[소곤 도입·제휴 문의]', '[Sogon inquiry]'),
    '',
    `${L('문의 유형', 'Type')}: ${typeLabel(type, lang)}`,
    `${L('소속·기관', 'Organization')}: ${org || '-'}`,
    `${L('회기 규모', 'Sessions per month')}: ${scale || '-'}`,
    `${L('회신 연락처', 'Contact')}: ${contact || '-'}`,
    '',
    L('내용', 'Message'),
    body || '-',
    '',
    L('— 소곤 웹앱 문의 양식에서 보냄', '— Sent from the Sogon inquiry form'),
  ].join('\n');
}

export function issueUrl(inquiry, lang) {
  const title = `${lang === 'ko' ? '[문의]' : '[Inquiry]'} ${typeLabel(inquiry.type, lang)}`;
  const body = buildInquiry(inquiry, lang) +
    `\n\n${lang === 'ko' ? '※ 이 이슈는 공개됩니다. 연락처는 복사한 내용으로 따로 보내 주세요.' : 'Note: this issue is public. Send contact details separately using the copied text.'}`;
  return `${ISSUE_BASE}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}&labels=inquiry`;
}

export function mailtoUrl(inquiry, lang, email = OPERATOR_EMAIL) {
  if (!email) return '';
  const subject = `${lang === 'ko' ? '[소곤 문의]' : '[Sogon inquiry]'} ${typeLabel(inquiry.type, lang)}`;
  return `mailto:${String(email).trim()}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(buildInquiry(inquiry, lang))}`;
}

/** 폼 엔드포인트가 있으면 JSON POST. 실패하면 이유를 돌려줍니다. */
export async function sendToForm(endpoint, inquiry, lang) {
  if (!endpoint) return { ok: false, code: 'no_endpoint' };
  try {
    const url = String(endpoint);
    if (!/^https:\/\//i.test(url)) return { ok: false, code: 'bad_endpoint' };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        type: typeLabel(inquiry.type, 'en'),
        organization: inquiry.org || '',
        scale: inquiry.scale || '',
        contact: inquiry.contact || '',
        message: inquiry.body || '',
        text: buildInquiry(inquiry, 'en'),
        source: 'sogon-web',
      }),
    });
    if (!res.ok) return { ok: false, code: `http_${res.status}` };
    return { ok: true };
  } catch {
    return { ok: false, code: 'network' };
  }
}

export function defaultScaleIndex(scale) {
  return Math.max(0, SCALES.indexOf(scale));
}

export { SCALES };
