/**
 * 내보내기 — Markdown / 텍스트 / Word(.doc) / 클립보드
 * 화면 인쇄는 @media print 를 쓰고, 여기서는 파일 형식만 만듭니다.
 */
import { t, formatDate } from '../i18n.js';
import { SPEAKER, formatSections, buildNumbering } from '../model.js';

export function fileName(session, part, lang) {
  const date = String(session.date || '').replace(/-/g, '');
  const who = String(session.client?.label || '').replace(/[[\]\s]/g, '') || (lang === 'ko' ? '내담자' : 'client');
  const s = lang === 'ko' ? `${session.sessionNo}회기` : `session${session.sessionNo}`;
  return `${date}_${who}_${s}_${part}`;
}

function header(session, lang, kind) {
  const sp = SPEAKER[lang] || SPEAKER.ko;
  const lines = [
    `# ${session.client?.label || ''} · ${t(lang, 'sess.no')} ${session.sessionNo} — ${kind}`,
    '',
    `- ${t(lang, 'sess.date') || (lang === 'ko' ? '일시' : 'Date')}: ${formatDate(session.date, lang)} ${session.time || ''}`.trim(),
    `- ${sp.k}: ${session.counselor || ''}`,
    `- ${t(lang, 'sess.duration')}: ${session.durationLabel || ''} · ${session.setting || ''}`,
    `- ${t(lang, 'doc.redacted')}`,
    '',
  ];
  return lines;
}

export function toMarkdown(session, { lang = 'ko', mask = (x) => x, format = 'soap', numbering = false, scope = 'all' } = {}) {
  const sp = SPEAKER[lang] || SPEAKER.ko;
  const num = numbering ? buildNumbering(session, lang) : {};
  const out = [];
  const M = (x) => (x == null ? '' : mask(String(x)));

  if (scope === 'all' || scope === 'verbatim') {
    out.push(...header(session, lang, t(lang, 'tabs.verbatim')));
    (session.turns || []).forEach((turn) => {
      const who = turn.sp === 'k' ? sp.k : sp.c;
      const tag = turn.tech ? ` 〔${turn.tech}〕` : '';
      const n = num[turn.id] ? `${num[turn.id]} ` : '';
      out.push(`**${n}${turn.t} · ${who}**${tag}`);
      out.push(M(turn.text));
      out.push('');
    });
    out.push('---', '');
  }

  if (scope === 'all' || scope === 'note') {
    const n = session.note || {};
    out.push(...header(session, lang, t(lang, 'tabs.note')));
    if (n.headline) out.push(`**${M(n.headline)}**`, '');
    if (n.chief) out.push(`### ${t(lang, 'note.chief')}`, M(n.chief), '');
    if (n.focus) out.push(`### ${t(lang, 'note.focus')}`, M(n.focus), '');
    formatSections(format).forEach((sec) => {
      out.push(`### ${t(lang, sec.title)}`);
      if (sec.special === 'interventions') {
        (n.interventions || []).forEach((i) => out.push(`- ${i.t || ''} ${i.name || ''} — ${M(i.note)}`.trim()));
      } else {
        (sec.groups || []).forEach((g) => {
          const items = n[g.key] || [];
          if (!items.length) return;
          if (g.sub) out.push(`**${t(lang, g.sub)}**`);
          items.forEach((i) => out.push(`- ${M(i.text)}`));
        });
      }
      out.push('');
    });
    if ((n.emotions || []).length) {
      out.push(`### ${t(lang, 'note.emotions')}`);
      n.emotions.forEach((e) => out.push(`- ${e.label} ${e.intensity}/10 — ${M(e.note)}`.trim()));
      out.push('');
    }
    if ((n.interventions || []).length) {
      out.push(`### ${t(lang, 'note.interventions')}`);
      n.interventions.forEach((i) => out.push(`- ${i.t || ''} ${i.name || ''} — ${M(i.note)}`.trim()));
      out.push('');
    }
    if (n.risk) out.push(`### ${t(lang, 'note.risk')}`, M(n.risk), '');
    if ((n.next || []).length) {
      out.push(`### ${t(lang, 'note.next')}`);
      n.next.forEach((x, i) => out.push(`${i + 1}. ${M(x.text)}`));
      out.push('');
    }
    if (n.consentNote) out.push(`> ${M(n.consentNote)}`, '');
    out.push('---', '');
  }

  if (scope === 'all' || scope === 'concept') {
    const c = session.concept || {};
    out.push(...header(session, lang, t(lang, 'tabs.concept')));
    if (c.headline) out.push(`**${M(c.headline)}**`, '');
    (c.sections || []).forEach((sec) => {
      out.push(`### ${sec.title}`);
      (sec.items || []).forEach((i) => out.push(`- ${M(i.text)}`));
      if (sec.hypothesis) out.push('', `> ${t(lang, 'concept.hypothesis')}`);
      if (sec.caution) out.push('', `> ${t(lang, 'concept.caution')}`);
      out.push('');
    });
    if ((c.questions || []).length) {
      out.push(`### ${t(lang, 'concept.questions')}`);
      c.questions.forEach((q, i) => out.push(`${i + 1}. ${M(q.text)}`));
      out.push('');
    }
  }

  out.push('', `> ${t(lang, 'doc.aiNote')}`);
  return out.join('\n');
}

export function toText(session, opts) {
  return toMarkdown(session, opts)
    .replace(/^#{1,3} /gm, '')
    .replace(/\*\*/g, '')
    .replace(/^> /gm, '    ')
    .replace(/〔|〕/g, '');
}

export function toWordHTML(session, opts) {
  const md = toMarkdown(session, opts);
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const body = md
    .split('\n')
    .map((line) => {
      if (/^### /.test(line)) return `<h3>${esc(line.slice(4))}</h3>`;
      if (/^# /.test(line)) return `<h1>${esc(line.slice(2))}</h1>`;
      if (/^> /.test(line)) return `<p class="note">${esc(line.slice(2))}</p>`;
      if (/^- /.test(line)) return `<p class="bullet">· ${esc(line.slice(2))}</p>`;
      if (/^\d+\. /.test(line)) return `<p class="bullet">${esc(line)}</p>`;
      if (/^---$/.test(line)) return '<hr/>';
      if (/^\*\*(.+)\*\*$/.test(line)) return `<p><b>${esc(line.slice(2, -2))}</b></p>`;
      if (!line.trim()) return '<p class="gap">&nbsp;</p>';
      return `<p>${esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${esc(session.client?.label || '')} ${session.sessionNo}</title>
<style>
  @page { size: A4; margin: 2.2cm; }
  body { font-family: 'Malgun Gothic','Apple SD Gothic Neo',sans-serif; font-size: 10.5pt; line-height: 1.7; color: #111; }
  h1 { font-size: 15pt; border-bottom: 1pt solid #999; padding-bottom: 6pt; }
  h3 { font-size: 11pt; margin-top: 14pt; }
  p { margin: 3pt 0; } .bullet { margin-left: 10pt; }
  .note { color: #666; font-size: 9pt; border-left: 2pt solid #ccc; padding-left: 8pt; }
  hr { border: none; border-top: 0.5pt solid #ddd; margin: 12pt 0; }
</style></head>
<body>${body}</body></html>`;
}

export function downloadFile(name, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function copyText(text) {
  const clip = navigator.clipboard;
  if (!clip || typeof clip.writeText !== 'function') return false;
  try {
    await clip.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
