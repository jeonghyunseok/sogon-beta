/**
 * 아주 작은 마크다운 렌더러 — 법적 문서를 앱 안에서 읽기 좋게 보여 주기 위한 것입니다.
 * 외부 라이브러리를 쓰지 않습니다(미니앱·오프라인에서도 동작).
 *
 * 지원: 제목(#~####), 표, 목록(-, 1.), 인용(>), 구분선(---), **굵게**, `코드`
 * 모든 텍스트는 먼저 HTML 이스케이프한 뒤 변환합니다.
 */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHTML(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ESC[c]);
}

function inline(s) {
  return escapeHTML(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
}

const isTableSep = (line) => /^\|[\s:|-]+\|?\s*$/.test(line) && line.includes('-');

function cells(line) {
  return line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

export function mdToHtml(md = '') {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) { i += 1; continue; }

    // 구분선
    if (/^---+$/.test(line.trim())) { out.push('<hr>'); i += 1; continue; }

    // 제목
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) {
      const level = Math.min(4, h[1].length + 1); // 문서 안에서는 h2부터
      out.push(`<h${level}>${inline(h[2])}</h${level}>`);
      i += 1;
      continue;
    }

    // 표
    if (line.startsWith('|') && isTableSep(lines[i + 1] || '')) {
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) { rows.push(cells(lines[i])); i += 1; }
      out.push(
        `<div class="md-table"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>` +
        `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
      );
      continue;
    }

    // 목록
    if (/^\s*[-–]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-–]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*[-–]\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // 인용
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ''));
        i += 1;
      }
      out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }

    // 문단 — 빈 줄이나 다른 블록이 나올 때까지 이어 붙입니다.
    const para = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,4}\s|>\s?|\s*[-–]\s|\s*\d+\.\s|\||---+$)/.test(lines[i])
    ) {
      para.push(lines[i]);
      i += 1;
    }
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }

  return out.join('\n');
}

/** 목차용 — 문서의 제목 목록만 뽑습니다. */
export function headings(md = '') {
  return String(md)
    .split('\n')
    .map((l) => /^(#{1,3})\s+(.*)$/.exec(l))
    .filter(Boolean)
    .map((m) => ({ level: m[1].length, text: m[2] }));
}
