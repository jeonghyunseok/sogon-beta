/**
 * 비식별화 엔진
 * ------------------------------------------------------------------
 * 1) 기본 규칙(형태가 정해진 값: 전화·이메일·주민번호/SSN·카드·계좌)
 * 2) 회기 사전(이 회기의 내담자·가족·직장·지역 등 고유명사)
 * 3) 사용자가 직접 추가한 단어(커스텀 단어장)
 *
 * 화면에서는 세그먼트 배열로 다루기 때문에, 마스킹 ON/OFF를 텍스트 재파싱 없이
 * 즉시 바꿀 수 있습니다. 내보내기·API 전송에는 maskText() 결과만 씁니다.
 */

export function escapeHTML(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 기본 규칙 — 언어별 */
export const BUILTIN = {
  ko: [
    { id: 'rrn', kind: 'id', label: { ko: '[주민번호]', en: '[SSN]' }, note: '주민등록번호', re: '\\b\\d{6}[-–]?[1-4]\\d{6}\\b' },
    { id: 'phone', kind: 'contact', label: { ko: '[연락처]', en: '[PHONE]' }, note: '전화번호', re: '(?:\\+?82[-.\\s]?)?0\\d{1,2}[-.\\s]?\\d{3,4}[-.\\s]?\\d{4}\\b' },
    { id: 'email', kind: 'contact', label: { ko: '[이메일]', en: '[EMAIL]' }, note: '이메일', re: '[\\w.+-]+@[\\w-]+\\.[\\w.]{2,}' },
    { id: 'card', kind: 'id', label: { ko: '[카드번호]', en: '[CARD]' }, note: '카드번호', re: '\\b(?:\\d{4}[- ]?){3}\\d{4}\\b' },
    { id: 'account', kind: 'id', label: { ko: '[계좌번호]', en: '[ACCOUNT]' }, note: '계좌번호', re: '\\b\\d{3,6}-\\d{2,6}-\\d{4,8}\\b' },
  ],
  en: [
    { id: 'ssn', kind: 'id', label: { ko: '[주민번호]', en: '[SSN]' }, note: 'Social Security number', re: '\\b\\d{3}-\\d{2}-\\d{4}\\b' },
    { id: 'phone', kind: 'contact', label: { ko: '[연락처]', en: '[PHONE]' }, note: 'Phone number', re: '(?:\\+?\\d{1,3}[-.\\s]?)?\\(?\\d{3}\\)?[-.\\s]?\\d{3}[-.\\s]?\\d{4}\\b' },
    { id: 'email', kind: 'contact', label: { ko: '[이메일]', en: '[EMAIL]' }, note: 'Email', re: '[\\w.+-]+@[\\w-]+\\.[\\w.]{2,}' },
    { id: 'card', kind: 'id', label: { ko: '[카드번호]', en: '[CARD]' }, note: 'Card number', re: '\\b(?:\\d{4}[- ]?){3}\\d{4}\\b' },
    { id: 'mrn', kind: 'id', label: { ko: '[식별번호]', en: '[MRN]' }, note: 'Record / policy number', re: '\\b(?:MRN|ID|POL)[- ]?\\d{5,10}\\b' },
  ],
};

/** 라벨은 {ko,en} 객체일 수도, 문자열일 수도 있습니다. */
export function labelOf(label, lang) {
  if (!label) return '';
  if (typeof label === 'string') return label;
  return label[lang] || label.ko || label.en || '';
}

/** 회기 사전 항목 → 규칙 */
export function sessionRules(session, lang) {
  if (!session || !session.pii) return [];
  return session.pii.map((p, i) => ({
    id: `s${i}`,
    kind: p.kind || 'name',
    label: p.label,
    note: p.note || labelOf(p.label, lang),
    builtin: false,
    re: p.re ? p.re : termToRe(p.term),
  }));
}

export function termToRe(term) {
  const core = escapeRe(String(term).trim());
  if (!core) return null;
  // 한글은 조사가 붙어도 같은 인물을 가리킵니다("홍길동도", "엄마한테").
  // 두 글자 이상 한글 고유명사는 뒤에 한글이 와도 매칭하고, 영문·숫자는 단어 경계를 지킵니다.
  const hangul = /[가-힣]/.test(String(term));
  const right = hangul && String(term).trim().length >= 2 ? '(?![0-9A-Za-z])' : '(?![0-9A-Za-z가-힣])';
  return `(?<![0-9A-Za-z가-힣])${core}${right}`;
}

export function customRules(terms, lang) {
  return (terms || [])
    .filter((x) => x && x.term && x.term.trim())
    .map((x, i) => ({
      id: `c${i}`,
      kind: x.kind || 'other',
      label: x.label && String(x.label).trim() ? x.label : lang === 'ko' ? '[가림]' : '[REDACTED]',
      note: x.term,
      builtin: false,
      re: termToRe(x.term),
    }))
    .filter((r) => r.re);
}

/** 언어에 맞는 전체 규칙 목록 (우선순위: 구체적 → 일반) */
export function buildRules(session, lang, custom, disabled) {
  const off = new Set(disabled || []);
  const rules = [...sessionRules(session, lang), ...customRules(custom, lang), ...(BUILTIN[lang] || BUILTIN.ko)]
    .filter((r) => !off.has(r.id) && r.re);
  return rules;
}

export function compileMasker(rules, lang) {
  const safe = (rules || []).filter((r) => {
    try { new RegExp(r.re); return true; } catch { return false; }
  });
  let combined = null;
  if (safe.length) {
    try {
      combined = new RegExp(safe.map((r, i) => `(?<g${i}>${r.re})`).join('|'), 'gd');
    } catch {
      combined = new RegExp(safe.map((r, i) => `(?<g${i}>${r.re})`).join('|'), 'g');
    }
  }

  function apply(text) {
    const src = String(text == null ? '' : text);
    if (!combined || !src) {
      return { segments: [{ text: src, rule: null }], stats: { total: 0, unique: 0, kinds: [], values: [] } };
    }
    combined.lastIndex = 0;
    const segments = [];
    const kinds = new Map();
    const values = new Set();
    let last = 0;
    let m;
    let guard = 0;

    while ((m = combined.exec(src)) !== null && guard++ < 20000) {
      if (m.index > last) segments.push({ text: src.slice(last, m.index), rule: null });
      let rule = null;
      if (m.groups) {
        for (let i = 0; i < safe.length; i += 1) {
          if (m.groups[`g${i}`] !== undefined) { rule = safe[i]; break; }
        }
      }
      rule = rule || safe[0];
      segments.push({ text: m[0], rule });
      const bucket = kinds.get(rule.kind) || { kind: rule.kind, label: labelOf(rule.label, lang), count: 0 };
      bucket.count += 1;
      kinds.set(rule.kind, bucket);
      values.add(m[0]);
      last = m.index + m[0].length;
      if (m[0].length === 0) combined.lastIndex += 1;
    }
    if (last < src.length) segments.push({ text: src.slice(last), rule: null });

    return {
      segments,
      stats: {
        total: segments.filter((s) => s.rule).length,
        unique: values.size,
        kinds: [...kinds.values()].sort((a, b) => b.count - a.count),
        values: [...values],
      },
    };
  }

  function maskText(text) {
    return apply(text)
      .segments.map((s) => (s.rule ? labelOf(s.rule.label, lang) : s.text))
      .join('');
  }

  return { apply, maskText, rules: safe };
}

/** 화면 렌더링: masked=true → 치환 표기, false → 원문 + 경고 하이라이트 */
export function renderMaskedHTML(segments, masked) {
  return segments
    .map((s) => {
      if (!s.rule) return escapeHTML(s.text);
      const kind = escapeHTML(s.rule.kind || 'other');
      const lang = s.rule.lang || 'ko';
      if (masked) {
        const label = labelOf(s.rule.label, lang);
        return `<mark class="pii" data-kind="${kind}" title="${escapeHTML((s.rule.note || '') + ' · ' + (lang === 'ko' ? '가림' : 'redacted'))}">${escapeHTML(label)}</mark>`;
      }
      return `<mark class="pii raw" data-kind="${kind}" title="${escapeHTML((s.rule.note || '') + ' · ' + (lang === 'ko' ? '이 화면에서만' : 'screen only'))}">${escapeHTML(s.text)}</mark>`;
    })
    .join('');
}

/** 값 하나를 마스킹 표기로 (편집 중 민감 구간 표시용) */
export function maskedHTMLFor(masker, text, masked, lang) {
  const res = masker.apply(text);
  res.segments.forEach((s) => { if (s.rule) s.rule.lang = lang; });
  return renderMaskedHTML(res.segments, masked);
}

/** 언어별 라벨을 쓰도록 래핑한 마스커를 만듭니다. */
export function maskerFor(session, lang, custom, disabled) {
  const rules = buildRules(session, lang, custom, disabled).map((r) => ({ ...r, lang }));
  const mk = compileMasker(rules, lang);
  const inner = mk.apply;
  return {
    apply(text) {
      const res = inner(text);
      // 라벨은 이미 언어별로 선택되지만, render 쪽에서 lang 을 알 수 있게 표시
      res.segments.forEach((s) => { if (s.rule) s.rule.lang = lang; });
      return res;
    },
    maskText: mk.maskText,
    rules,
  };
}

/**
 * 비식별화 치환 내역 — 종류별로 '무엇을 무엇으로 바꿨는지' 모읍니다.
 * 반환값 중 values 는 이 기기 화면에서만 보여 주고, 내보내는 문서에는 label·count 만
 * 넣습니다(원본을 다시 적으면 비식별화가 풀립니다).
 */
export function redactionSummary(masker, texts, lang) {
  const joined = (texts || []).filter(Boolean).join('\n');
  const res = masker.apply(joined);
  const map = new Map();
  res.segments.forEach((seg) => {
    if (!seg.rule) return;
    const kind = seg.rule.kind || 'other';
    const bucket = map.get(kind) || { kind, label: labelOf(seg.rule.label, lang), note: seg.rule.note || '', count: 0, values: [] };
    bucket.count += 1;
    if (seg.text && !bucket.values.includes(seg.text)) bucket.values.push(seg.text);
    map.set(kind, bucket);
  });
  return [...map.values()].sort((a, b) => b.count - a.count);
}

/** 전송 전 점검: 마스킹된 텍스트에 남은 규칙 일치 수 = 노출 의심 */
export function auditTexts(masker, texts) {
  const joined = (texts || []).join('\n');
  const result = masker.apply(joined);
  const masked = masker.maskText(joined);
  const leftover = masker.apply(masked);
  return {
    total: result.stats.total,
    unique: result.stats.unique,
    kinds: result.stats.kinds,
    values: result.stats.values,
    leaks: leftover.stats.total,
    leakedValues: leftover.stats.values,
    masked,
  };
}
