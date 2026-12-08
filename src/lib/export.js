/**
 * 내보내기 — Markdown / 텍스트 / Word(.doc) / CSV / 클립보드
 * 모드마다 문서 구조가 다릅니다(임상 일지 / 연구 코딩표 / 사건·조서 표).
 * 모든 셀은 CSV 수식 인젝션·마크다운 표 깨짐을 막도록 safe.js 를 거칩니다.
 */
import { t, L, formatDate } from '../i18n.js';
import { formatSections, buildNumbering } from '../model.js';
import { modeConfig, roleLabel, speakerTag, buildSpeakerLabels } from './modes.js';
import { csvRow, mdCell, mdText } from './safe.js';

const BOM = '\ufeff';

export function fileName(session, part, lang) {
  const m = modeConfig(session.mode);
  const date = String(session.date || '').replace(/-/g, '');
  const who = String(session.client?.label || '').replace(/[[\]\s]/g, '') || (lang === 'ko' ? '기록' : 'record');
  const unit = lang === 'ko' ? `${session.sessionNo}${m.unit.ko}` : `${m.unit.en.toLowerCase()}${session.sessionNo}`;
  return `${date}_${who}_${unit}_${part}`;
}

function header(session, lang, kind) {
  const mode = session.mode || 'counseling';
  const m = modeConfig(mode);
  const lines = [
    `# ${session.client?.label || ''} · ${m.unit[lang]} ${session.sessionNo} — ${kind}`,
    '',
    `- ${lang === 'ko' ? '일시' : 'Date'}: ${formatDate(session.date, lang)} ${session.time || ''}`.trim(),
    `- ${roleLabel(mode, lang, 'k')}: ${session.counselor || ''}`,
    `- ${t(lang, 'sess.duration')}: ${session.durationLabel || ''} · ${session.setting || ''}`,
    `- ${t(lang, 'doc.redacted')}`,
    '',
  ];
  return lines;
}

/* ── 임상 상담 ──────────────────────────────────────────── */

export function toMarkdown(session, { lang = 'ko', mask = (x) => x, format = 'soap', numbering = false, scope = 'all' } = {}) {
  const mode = session.mode || 'counseling';
  const num = numbering ? buildNumbering(session, lang) : {};
  const out = [];
  const M = (x) => mdText(x == null ? '' : mask(String(x)));

  if (scope === 'all' || scope === 'verbatim') {
    out.push(...header(session, lang, t(lang, 'tabs.verbatim')));
    (session.turns || []).forEach((turn) => {
      const who = speakerTag(mode, lang, turn.sp, session);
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

/* ── 연구 인터뷰 ────────────────────────────────────────── */

export function toResearchMarkdown(session, { lang = 'ko', mask = (x) => x, numbering = false } = {}) {
  const M = (x) => mdText(x == null ? '' : mask(String(x)));
  const r = session.research || {};
  const num = numbering ? buildNumbering(session, lang) : {};
  const who = (sp) => speakerTag('research', lang, sp, session);
  const out = [];
  out.push(...header(session, lang, L(lang, '인터뷰 분석', 'Interview analysis')));
  out.push(`- ${L(lang, '참여자 코드', 'Participant code')}: ${session.client?.code || 'P01'}`, '');

  out.push(`## ${L(lang, '인터뷰 요약', 'Interview summary')}`, M(r.summary), '');
  out.push(`## ${L(lang, '참여자 프로필 (비식별)', 'Participant profile (de-identified)')}`);
  out.push(`- ${L(lang, '맥락', 'Context')}: ${M(r.profile?.context)}`);
  out.push(`- ${L(lang, '표집', 'Sampling')}: ${M(r.profile?.sampling)}`);
  out.push(`- ${L(lang, '메모', 'Note')}: ${M(r.profile?.note)}`, '');

  out.push(`## ${L(lang, '연구 축어록', 'Research verbatim')}`);
  (session.turns || []).forEach((turn) => {
    const n = num[turn.id] ? `${num[turn.id]} ` : '';
    const codes = (turn.codes || []).length ? ` 〔${turn.codes.join(' · ')}〕` : '';
    out.push(`**${n}${turn.t} · ${who(turn.sp)}**${codes}`);
    out.push(M(turn.text));
    out.push('');
  });

  out.push(`## ${L(lang, '테마 매트릭스', 'Theme matrix')}`);
  const themes = r.themes || [];
  if (themes.length) {
    out.push(`| ${L(lang, '주제', 'Theme')} | ${L(lang, '정의', 'Definition')} | ${L(lang, '코드', 'Codes')} | ${L(lang, '인용구', 'Quote')} | ${L(lang, '시간', 'Time')} |`);
    out.push('| --- | --- | --- | --- | --- |');
    themes.forEach((th) => {
      const quotes = th.quotes || [];
      if (!quotes.length) {
        out.push(`| ${mdCell(th.title)} | ${mdCell(th.definition)} | ${mdCell((th.codes || []).join(', '))} |  |  |`);
      } else {
        quotes.forEach((q) => {
          out.push(`| ${mdCell(th.title)} | ${mdCell(th.definition)} | ${mdCell((th.codes || []).join(', '))} | ${mdCell(`“${M(q.text)}”`)} | ${mdCell(q.t || '')} |`);
        });
      }
    });
  } else {
    out.push(L(lang, '(테마 없음)', '(no themes)'));
  }
  out.push('');

  out.push(`## ${L(lang, '질적 분석 · 범주화 초안', 'Qualitative analysis · category draft')}`);
  out.push(`**${M(r.categories?.headline)}**`, '');
  (r.categories?.sections || []).forEach((sec) => {
    out.push(`### ${M(sec.title)}${sec.kind ? ` · ${sec.kind}` : ''}`);
    (sec.items || []).forEach((i) => out.push(`- ${M(i.text)}`));
    out.push('');
  });

  out.push(`## ${L(lang, '탐침 질문', 'Probing questions')}`);
  (r.probes || []).forEach((q, i) => out.push(`${i + 1}. ${M(q.text)}${q.why ? ` — ${M(q.why)}` : ''}`));
  out.push('', `> ${L(lang, 'IRB 기준으로 비식별화한 전사본입니다. 인용 전에 참여자 동의 범위를 확인하세요.', 'De-identified to IRB standards. Check the participant’s consent scope before quoting.')}`);
  out.push('', `> ${t(lang, 'doc.aiNote')}`);
  return out.join('\n');
}

/* ── 법률 · HR · 입시 ──────────────────────────────────── */

const SOURCE_LABEL = (mode, lang, src) => {
  if (src === 'client') return modeConfig(mode).roles.c.label[lang];
  if (src === 'other') return roleLabel(mode, lang, 'x').replace(/^\[|\]$/g, '');
  if (src === 'counselor') return modeConfig(mode).roles.k.label[lang];
  return '';
};

export function toStructuredMarkdown(session, { lang = 'ko', mask = (x) => x } = {}) {
  const M = (x) => mdText(x == null ? '' : mask(String(x)));
  const mode = session.mode;
  const m = modeConfig(mode);
  const st = session.structured || {};
  const out = [];
  out.push(...header(session, lang, m.name[lang]));
  if (st.headline) out.push(`**${M(st.headline)}**`, '');

  const titles = {
    legal: { summary: L(lang, '사건 요지', 'Case summary'), issues: L(lang, '핵심 쟁점', 'Key issues'), timeline: L(lang, '사실 타임라인', 'Fact timeline'), checklist: L(lang, '필요 증거 체크리스트', 'Evidence checklist'), questions: L(lang, '추가 확인 질문', 'Follow-up questions') },
    hr: { summary: L(lang, '진술 요약', 'Statement summary'), issues: L(lang, '확인된 내용', 'What the statement shows'), timeline: L(lang, '객관적 사실 타임라인', 'Objective fact timeline'), checklist: L(lang, '후속 조치', 'Follow-up actions'), questions: L(lang, '추가 확인', 'To verify') },
    edu: { summary: L(lang, '종합 소견', 'Overall read'), issues: L(lang, '강점과 보완점', 'Strengths and gaps'), timeline: L(lang, '상담 타임라인', 'Timeline'), checklist: L(lang, '과제', 'Tasks'), questions: L(lang, '추가로 확인할 것', 'To confirm'), letter: L(lang, '학부모 안내용 요약문', 'Parent summary'), curriculum: L(lang, '맞춤 커리큘럼', 'Tailored curriculum') },
  }[mode] || {};

  if (st.summary) out.push(`## ${titles.summary || 'Summary'}`, M(st.summary), '');
  if ((st.issues || []).length) {
    out.push(`## ${titles.issues || 'Issues'}`);
    st.issues.forEach((i) => {
      const k = i.kind ? `[${i.kind === 'strength' ? L(lang, '강점', 'strength') : i.kind === 'weakness' ? L(lang, '보완', 'gap') : i.kind}] ` : '';
      out.push(`- ${k}${M(i.text)}`);
    });
    out.push('');
  }
  if ((st.timeline || []).length) {
    out.push(`## ${titles.timeline || 'Timeline'}`);
    out.push(`| ${L(lang, '시간', 'Time')} | ${L(lang, '사실', 'Fact')} | ${L(lang, '출처', 'Source')} |`);
    out.push('| --- | --- | --- |');
    st.timeline.forEach((x) => out.push(`| ${mdCell(x.time)} | ${mdCell(M(x.text))} | ${mdCell(SOURCE_LABEL(mode, lang, x.source))} |`));
    out.push('');
  }
  if ((st.checklist || []).length) {
    out.push(`## ${titles.checklist || 'Checklist'}`);
    st.checklist.forEach((x) => out.push(`- [ ] ${M(x.text)}`));
    out.push('');
  }
  if (st.letter) out.push(`## ${titles.letter || 'Parent note'}`, `> ${M(st.letter).replace(/\n/g, '\n> ')}`, '');
  if ((st.curriculum || []).length) {
    out.push(`## ${titles.curriculum || 'Curriculum'}`);
    st.curriculum.forEach((x, i) => out.push(`${i + 1}. **${M(x.title)}** — ${M(x.text)}`));
    out.push('');
  }
  if ((st.questions || []).length) {
    out.push(`## ${titles.questions || 'Questions'}`);
    st.questions.forEach((q, i) => out.push(`${i + 1}. ${M(q.text)}`));
    out.push('');
  }

  const foot = mode === 'legal'
    ? L(lang, '이 기록은 상담 내용을 정리한 것이며 법률 자문이 아닙니다. 제출 전에 자격 있는 전문가의 검토를 받으세요.', 'This record organizes the consultation and is not legal advice. Have a qualified professional review it before use.')
    : mode === 'hr'
      ? L(lang, '평가와 사실을 구분해 기록했습니다. 인사 조치 전에 당사자에게 확인할 내용을 남겨 두세요.', 'Facts and evaluation are kept separate. Leave the points to verify with the employee before any HR action.')
      : L(lang, '합격을 보장하지 않는 상담 초안입니다. 학생·학부모와 함께 확인한 뒤 사용하세요.', 'A consultation draft that promises no admission outcome. Review it with the student and parent.');
  out.push(`> ${foot}`, '', `> ${t(lang, 'doc.aiNote')}`);
  return out.join('\n');
}

/* ── CSV ───────────────────────────────────────────────── */

export function toCodingCSV(session, { lang = 'ko', mask = (x) => x } = {}) {
  const M = (x) => mdText(x == null ? '' : mask(String(x)));
  const r = session.research || {};
  const themeOf = {};
  (r.themes || []).forEach((th) => (th.codes || []).forEach((c) => { themeOf[c] = th.title; }));
  const rows = [
    csvRow([L(lang, '발화', 'turn'), L(lang, '시간', 'time'), L(lang, '화자', 'speaker'), L(lang, '코드', 'code'), L(lang, '테마', 'theme'), L(lang, '발화문', 'segment')]),
  ];
  (session.turns || []).forEach((turn, i) => {
    const codes = (turn.codes || []).length ? turn.codes : [''];
    codes.forEach((code) => {
      rows.push(csvRow([i + 1, turn.t || '', speakerTag('research', lang, turn.sp, session), code, code ? themeOf[code] || '' : '', M(turn.text)]));
    });
  });
  return BOM + rows.join('\r\n') + '\r\n';
}

export function toStructuredCSV(session, { lang = 'ko', mask = (x) => x, mode } = {}) {
  const M = (x) => mdText(x == null ? '' : mask(String(x)));
  const st = session.structured || {};
  const m = mode || session.mode;
  const rows = [csvRow([L(lang, '구분', 'section'), L(lang, '시간', 'time'), L(lang, '항목', 'item'), L(lang, '출처', 'source')])];
  (st.issues || []).forEach((i) => rows.push(csvRow([L(lang, '쟁점', 'issue'), '', M(i.text), i.kind || ''])));
  (st.timeline || []).forEach((x) => rows.push(csvRow([L(lang, '타임라인', 'timeline'), x.time || '', M(x.text), SOURCE_LABEL(m, lang, x.source)])));
  (st.checklist || []).forEach((x) => rows.push(csvRow([L(lang, '체크리스트', 'checklist'), '', M(x.text), ''])));
  (st.curriculum || []).forEach((x) => rows.push(csvRow([L(lang, '커리큘럼', 'curriculum'), x.title || '', M(x.text), ''])));
  (st.questions || []).forEach((x) => rows.push(csvRow([L(lang, '질문', 'question'), '', M(x.text), ''])));
  return BOM + rows.join('\r\n') + '\r\n';
}

/* ── 텍스트 · Word ─────────────────────────────────────── */

export function toText(session, opts = {}) {
  const md = opts.markdown || (session.mode === 'research' ? toResearchMarkdown(session, opts) : session.mode === 'counseling' || !session.mode ? toMarkdown(session, opts) : toStructuredMarkdown(session, opts));
  return md
    .replace(/^#{1,4} /gm, '')
    .replace(/\*\*/g, '')
    .replace(/^> /gm, '    ')
    .replace(/〔|〕/g, '')
    .replace(/^\| ---.*$/gm, '')
    .replace(/^\| (.+) \|$/gm, (line) => line.slice(2, -2).split(' | ').join('\t'))
    .replace(/^- \[ \] /gm, '[ ] ');
}

function mdToHtml(md) {
  const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const lines = String(md).split('\n');
  const out = [];
  let table = null;

  const flush = () => {
    if (!table) return;
    const [head, ...body] = table;
    out.push(`<table><thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    table = null;
  };

  lines.forEach((line) => {
    if (/^\|.*\|$/.test(line.trim())) {
      const cells = line.trim().slice(1, -1).split('|').map((c) => c.trim().replace(/\\\|/g, '|'));
      if (/^[-: ]+$/.test(cells.join(''))) return;
      if (!table) table = [];
      table.push(cells);
      return;
    }
    flush();
    if (/^#### /.test(line)) out.push(`<h4>${esc(line.slice(5))}</h4>`);
    else if (/^### /.test(line)) out.push(`<h3>${esc(line.slice(4))}</h3>`);
    else if (/^## /.test(line)) out.push(`<h2>${esc(line.slice(3))}</h2>`);
    else if (/^# /.test(line)) out.push(`<h1>${esc(line.slice(2))}</h1>`);
    else if (/^> /.test(line)) out.push(`<p class="note">${esc(line.slice(2))}</p>`);
    else if (/^- \[ \] /.test(line)) out.push(`<p class="bullet">[ ] ${esc(line.slice(6))}</p>`);
    else if (/^- /.test(line)) out.push(`<p class="bullet">· ${esc(line.slice(2))}</p>`);
    else if (/^\d+\. /.test(line)) out.push(`<p class="bullet">${esc(line)}</p>`);
    else if (/^---$/.test(line)) out.push('<hr/>');
    else if (/^\*\*(.+)\*\*$/.test(line)) out.push(`<p><b>${esc(line.slice(2, -2))}</b></p>`);
    else if (!line.trim()) out.push('<p class="gap">&nbsp;</p>');
    else out.push(`<p>${esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>`);
  });
  flush();
  return out.join('\n');
}

export function toWordHTML(session, opts = {}) {
  const md = opts.markdown || (session.mode === 'research' ? toResearchMarkdown(session, opts) : session.mode === 'counseling' || !session.mode ? toMarkdown(session, opts) : toStructuredMarkdown(session, opts));
  const body = mdToHtml(md);
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word">
<head><meta charset="utf-8"><title>${esc(session.client?.label || '')} ${session.sessionNo}</title>
<style>
  @page { size: A4; margin: 2.2cm; }
  body { font-family: 'Malgun Gothic','Apple SD Gothic Neo',sans-serif; font-size: 10.5pt; line-height: 1.7; color: #111; }
  h1 { font-size: 15pt; border-bottom: 1pt solid #999; padding-bottom: 6pt; }
  h2 { font-size: 13pt; margin-top: 16pt; }
  h3 { font-size: 11pt; margin-top: 14pt; }
  p { margin: 3pt 0; } .bullet { margin-left: 10pt; }
  .note { color: #666; font-size: 9pt; border-left: 2pt solid #ccc; padding-left: 8pt; }
  table { border-collapse: collapse; width: 100%; margin: 8pt 0; }
  th, td { border: 0.5pt solid #999; padding: 4pt 6pt; font-size: 9.5pt; vertical-align: top; }
  th { background: #f4f6f8; text-align: left; }
  hr { border: none; border-top: 0.5pt solid #ddd; margin: 12pt 0; }
</style></head>
<body>${body}</body></html>`;
}


/** 구조를 그대로 옮기는 JSON — 연구·분석 도구로 넘길 때. 값은 모두 마스킹합니다. */
export function toJSON(session, { lang = 'ko', mask = (x) => x } = {}) {
  const M = (x) => mdText(x == null ? '' : mask(String(x)));
  const mode = session.mode || 'counseling';
  const m = modeConfig(mode);
  const out = {
    app: 'sogon',
    format: 'sogon-session/v1',
    exportedAt: new Date().toISOString(),
    mode,
    modeName: m.name[lang],
    lang: session.lang || lang,
    unit: m.unit[lang],
    sessionNo: session.sessionNo,
    date: session.date,
    time: session.time,
    duration: session.durationLabel,
    setting: session.setting,
    redaction: {
      applied: true,
      roles: Object.fromEntries(m.roleOrder.map((sp) => [sp, roleLabel(mode, lang, sp)])),
      // 다자 화자: 기록에 등장한 모든 화자 id → 표시 이름 (k/c/x 외 s4, P02 …)
      speakers: buildSpeakerLabels(mode, lang, session),
    },
    participant: { code: session.client?.code || '', label: session.client?.label || '', note: session.client?.note || '' },
    turns: (session.turns || []).map((t, i) => ({
      i,
      time: t.t,
      speaker: t.sp,
      speakerLabel: speakerTag(mode, lang, t.sp, session),
      codes: t.codes || [],
      text: M(t.text),
    })),
  };
  if (mode === 'research') {
    const r = session.research || {};
    out.research = {
      summary: M(r.summary),
      profile: { context: M(r.profile?.context), sampling: M(r.profile?.sampling), note: M(r.profile?.note) },
      themes: (r.themes || []).map((th) => ({ title: M(th.title), definition: M(th.definition), codes: th.codes || [], quotes: (th.quotes || []).map((q) => ({ i: q.i, time: q.t, text: M(q.text) })) })),
      categories: { headline: M(r.categories?.headline), sections: (r.categories?.sections || []).map((sec) => ({ title: M(sec.title), kind: sec.kind || '', items: (sec.items || []).map((i) => M(i.text)) })) },
      probes: (r.probes || []).map((q) => ({ text: M(q.text), why: M(q.why), theme: M(q.theme) })),
    };
  } else if (mode === 'counseling') {
    const n = session.note || {};
    out.note = {
      headline: M(n.headline), chief: M(n.chief), focus: M(n.focus),
      s: (n.s || []).map((i) => M(i.text)), o: (n.o || []).map((i) => M(i.text)),
      a: (n.a || []).map((i) => M(i.text)), p: (n.p || []).map((i) => M(i.text)),
      emotions: (n.emotions || []).map((e) => ({ label: M(e.label), intensity: e.intensity, note: M(e.note) })),
      risk: M(n.risk), next: (n.next || []).map((x) => M(x.text)),
    };
    out.concept = { headline: M(session.concept?.headline), sections: (session.concept?.sections || []).map((sec) => ({ title: M(sec.title), items: (sec.items || []).map((i) => M(i.text)) })), questions: (session.concept?.questions || []).map((q) => M(q.text)) };
  } else {
    const st = session.structured || {};
    out.structured = {
      headline: M(st.headline), summary: M(st.summary),
      issues: (st.issues || []).map((i) => ({ text: M(i.text), kind: i.kind || '' })),
      timeline: (st.timeline || []).map((x) => ({ time: M(x.time), text: M(x.text), source: x.source || '' })),
      checklist: (st.checklist || []).map((x) => M(x.text)),
      letter: M(st.letter),
      curriculum: (st.curriculum || []).map((x) => ({ title: M(x.title), text: M(x.text) })),
      questions: (st.questions || []).map((x) => M(x.text)),
    };
  }
  return JSON.stringify(out, null, 2);
}

/* ── 파일 내려받기 · 복사 ──────────────────────────────── */

export function downloadFile(name, content, mime = 'text/plain;charset=utf-8') {
  const safe = String(name || 'download').replace(/[\u0000-\u001f<>:"|?*\\/]/g, '_').slice(0, 120);
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = /\.(md|txt|doc|csv|json)$/i.test(safe) ? safe : `${safe}.txt`;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export async function copyText(text) {
  // 미니앱 화면에는 clipboard API 가 없거나 거절되므로 예전 방식부터 시도합니다.
  if (typeof window !== 'undefined' && window.__SG_MINI__) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.top = '-1000px';
      document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove();
      return ok;
    } catch { return false; }
  }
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
