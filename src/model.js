/**
 * 기록 모델 — 샘플 로딩, 통계, 순번, 경로 접근, 일지 형식 정의
 * 모드(임상·연구·법률·HR·입시)마다 화자 역할과 결과 구조가 다릅니다.
 */
import { clone, uid, todayISO, nowHM } from './store.js';
import { modeConfig, roleShort, speakerTag } from './lib/modes.js';

/** 하위 호환: 임상 상담 모드의 화자 이름 */
export const SPEAKER = {
  ko: { k: '상담자', c: '내담자', kShort: '상', cShort: '내' },
  en: { k: 'Clinician', c: 'Client', kShort: 'C', cShort: 'Cl' },
};

export function sessionMode(session) {
  return (session && session.mode) || 'counseling';
}

/** 화면에 쓰는 화자 표기 — 모드에 따라 [참여자 P01] / [의뢰인] / 상담자 */
export function speakerName(mode, lang, sp, session) {
  return speakerTag(mode, lang, sp, session);
}

export function blankSession(lang, mode = 'counseling') {
  const m = modeConfig(mode);
  const code = m.code ? 'P01' : '';
  const primary = m.roles.c.label[lang] + (code ? ` ${code}` : '');
  return {
    id: uid('s'),
    mode,
    lang,
    source: 'live',
    title: lang === 'ko' ? (mode === 'counseling' ? '새 회기' : `새 ${m.unit.ko}`) : `New ${m.unit.en.toLowerCase()}`,
    headline: '',
    client: {
      label: m.bracket ? `[${primary}]` : primary,
      note: '',
      code,
    },
    sessionNo: 1,
    date: todayISO(),
    time: nowHM(),
    durationMin: 0,
    durationLabel: '—',
    setting: lang === 'ko' ? '대면 · 주 1회' : 'In person · weekly',
    counselor: m.roles.k.label[lang],
    summary: '',
    pii: [],
    // 녹음 중 ‘중요 순간’ 표시 — { id, t(초), label('MM:SS') }
    marks: [],
    turns: [],
    note: withIds({ headline: '', chief: '', focus: '', s: [], o: [], a: [], p: [], response: [], emotions: [], interventions: [], risk: '', next: [], consentNote: '' }, ['s', 'o', 'a', 'p', 'response'], ['next']),
    concept: { headline: '', sections: [], questions: [] },
    research: emptyResearch(),
    structured: emptyStructured(),
    analysis: { done: false, source: '' },
  };
}

export function emptyResearch() {
  return {
    summary: '',
    profile: { context: '', sampling: '', note: '' },
    themes: [],
    categories: { headline: '', sections: [] },
    probes: [],
  };
}

export function emptyStructured() {
  return {
    headline: '',
    summary: '',
    issues: [],
    timeline: [],
    checklist: [],
    letter: '',
    curriculum: [],
    questions: [],
  };
}

export function fromSample(sample) {
  const s = clone(sample);
  s.mode = s.mode || 'counseling';
  s.source = 'sample';
  s.turns = (s.turns || []).map((t) => ({
    ...t,
    id: t.id || uid('t'),
    codes: Array.isArray(t.codes) ? [...t.codes] : [],
  }));
  s.note = withIds(s.note || {}, ['s', 'o', 'a', 'p', 'response'], ['next']);
  s.concept = {
    ...(s.concept || {}),
    sections: ((s.concept && s.concept.sections) || []).map((sec) => ({ ...sec, id: uid('c'), items: withIdItems(sec.items) })),
    questions: withIdItems((s.concept && s.concept.questions) || []),
  };
  s.research = normalizeResearch(s.research);
  (s.research.themes || []).forEach((th) => (th.quotes || []).forEach((q) => {
    if (!q.t && s.turns[q.i]) q.t = s.turns[q.i].t || '';
  }));
  s.structured = normalizeStructured(s.structured);
  s.pii = (s.pii || []).map((p) => ({ ...p, id: uid('p') }));
  s.analysis = { done: !!(s.research && (s.research.themes || []).length) || !!(s.structured && (s.structured.timeline || []).length), source: 'sample' };
  s.createdAt = new Date().toISOString();
  return s;
}

export function normalizeResearch(r) {
  const base = emptyResearch();
  if (!r) return base;
  return {
    summary: r.summary || '',
    profile: { ...base.profile, ...(r.profile || {}) },
    themes: (r.themes || []).map((t) => ({
      id: t.id || uid('th'),
      title: t.title || '',
      definition: t.definition || '',
      codes: Array.isArray(t.codes) ? [...t.codes] : [],
      quotes: (t.quotes || []).map((q) => ({ id: q.id || uid('q'), i: Number(q.i) || 0, t: q.t || '', text: q.text || '' })),
    })),
    categories: {
      headline: (r.categories && r.categories.headline) || '',
      sections: (((r.categories && r.categories.sections) || [])).map((sec) => ({
        id: sec.id || uid('cat'),
        title: sec.title || '',
        kind: sec.kind || '',
        items: withIdItems(sec.items),
      })),
    },
    probes: (r.probes || []).map((p) => ({ id: p.id || uid('pr'), text: p.text || '', why: p.why || '', theme: p.theme || '' })),
  };
}

export function normalizeStructured(v) {
  const base = emptyStructured();
  if (!v) return base;
  return {
    headline: v.headline || '',
    summary: v.summary || '',
    issues: (v.issues || []).map((x) => (typeof x === 'string' ? { id: uid('n'), text: x, kind: '' } : { id: x.id || uid('n'), text: x.text || '', kind: x.kind || '' })),
    timeline: (v.timeline || []).map((x) => ({ id: x.id || uid('tl'), time: x.time || '', text: x.text || '', source: x.source || '' })),
    checklist: withIdItems(v.checklist),
    letter: v.letter || '',
    curriculum: (v.curriculum || []).map((x) => ({ id: x.id || uid('cu'), title: x.title || '', text: x.text || '' })),
    questions: withIdItems(v.questions),
  };
}

function withIdItems(list) {
  return (list || []).map((x) => (typeof x === 'string' ? { id: uid('n'), text: x } : { id: x.id || uid('n'), text: x.text || '' }));
}

function withIds(note, lists, strLists) {
  const out = { ...note };
  lists.forEach((k) => { out[k] = withIdItems(note[k]); });
  (strLists || []).forEach((k) => { out[k] = withIdItems(note[k]); });
  out.emotions = (note.emotions || []).map((e) => ({ ...e, id: e.id || uid('e') }));
  out.interventions = (note.interventions || []).map((e) => ({ ...e, id: e.id || uid('x') }));
  return out;
}

/* ── 통계 ─────────────────────────────────────────────────── */

export function speakerStats(session) {
  const turns = (session && session.turns) || [];
  const k = turns.filter((t) => t.sp === 'k').length;
  const c = turns.filter((t) => t.sp === 'c').length;
  const x = turns.filter((t) => t.sp !== 'k' && t.sp !== 'c').length;
  const total = turns.length || 1;
  return {
    k,
    c,
    x,
    total: turns.length,
    kRatio: Math.round((k / total) * 100),
    cRatio: Math.round((c / total) * 100),
    xRatio: Math.round((x / total) * 100),
    chars: turns.reduce((n, t) => n + (t.text || '').length, 0),
  };
}

/** 수련 제출용 순번: 상1 / 내1 / 상2 … (연구 모드는 연1 / 참1, 추가 참여자는 참2…) */
export function buildNumbering(session, lang) {
  const map = {};
  const mode = sessionMode(session);
  const turns = session.turns || [];
  const counts = {};
  const extras = [];
  turns.forEach((t) => {
    const sp = String(t.sp || 'c');
    if (sp !== 'k' && sp !== 'c' && sp !== 'u' && !extras.includes(sp)) extras.push(sp);
  });
  turns.forEach((t) => {
    const sp = String(t.sp || 'c');
    if (sp === 'u') { map[t.id] = ''; return; }
    counts[sp] = (counts[sp] || 0) + 1;
    if (extras.includes(sp)) {
      // 상담자·내담자와 숫자가 겹치지 않게: 참2-1 = 참여자 2의 첫 발화
      map[t.id] = `${roleShort(mode, lang, sp)}${extras.indexOf(sp) + 2}-${counts[sp]}`;
      return;
    }
    map[t.id] = `${roleShort(mode, lang, sp)}${counts[sp]}`;
  });
  return map;
}

/* ── 일지 형식 (임상 모드) ────────────────────────────────── */

export function formatSections(format) {
  if (format === 'dap') {
    return [
      { key: 'data', title: 'note.data', groups: [{ key: 's', sub: 'note.sub.reported' }, { key: 'o', sub: 'note.sub.observed' }] },
      { key: 'a', title: 'note.a', groups: [{ key: 'a' }] },
      { key: 'p', title: 'note.p', groups: [{ key: 'p' }] },
    ];
  }
  if (format === 'birp') {
    return [
      { key: 'behavior', title: 'note.behavior', groups: [{ key: 's', sub: 'note.sub.reported' }, { key: 'o', sub: 'note.sub.observed' }] },
      { key: 'intervention', title: 'note.intervention', special: 'interventions' },
      { key: 'response', title: 'note.response', groups: [{ key: 'response' }] },
      { key: 'plan', title: 'note.p', groups: [{ key: 'p' }] },
    ];
  }
  return [
    { key: 's', title: 'note.s', groups: [{ key: 's' }] },
    { key: 'o', title: 'note.o', groups: [{ key: 'o' }] },
    { key: 'a', title: 'note.a', groups: [{ key: 'a' }] },
    { key: 'p', title: 'note.p', groups: [{ key: 'p' }] },
  ];
}

export function availableFormats() {
  return ['soap', 'dap', 'birp'];
}

/* ── 경로 접근 (인라인 편집용) ─────────────────────────────── */

export function getByPath(obj, path) {
  const parts = String(path).split('/');
  let cur = obj;
  for (let i = 0; i < parts.length; i += 1) {
    if (cur == null) return '';
    const p = parts[i];
    if (Array.isArray(cur)) {
      const hit = cur.find((x) => x && (x.id === p || String(x.id) === p));
      cur = hit || null;
    } else {
      cur = cur[p];
    }
  }
  if (cur == null) return '';
  if (typeof cur === 'object') return cur.text != null ? cur.text : '';
  return cur;
}

export function setByPath(obj, path, value) {
  const parts = String(path).split('/');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const p = parts[i];
    if (Array.isArray(cur)) {
      cur = cur.find((x) => x && String(x.id) === p);
    } else {
      cur = cur[p];
    }
    if (cur == null) return false;
  }
  const last = parts[parts.length - 1];
  if (Array.isArray(cur)) {
    const hit = cur.find((x) => x && String(x.id) === last);
    if (hit) hit.text = value;
  } else if (cur && typeof cur === 'object') {
    cur[last] = value;
  }
  return true;
}

export function removeByPath(session, path) {
  const parts = String(path).split('/');
  const idx = parts.length - 1;
  const id = parts[idx];
  let cur = session;
  for (let i = 0; i < idx; i += 1) {
    const p = parts[i];
    cur = Array.isArray(cur) ? cur.find((x) => x && String(x.id) === p) : cur && cur[p];
    if (!cur) return false;
  }
  if (Array.isArray(cur)) {
    const at = cur.findIndex((x) => x && String(x.id) === id);
    if (at >= 0) { cur.splice(at, 1); return true; }
  }
  return false;
}

export function addByPath(session, path, makeItem) {
  const cur = path.split('/').reduce((acc, p) => {
    if (acc == null) return null;
    return Array.isArray(acc) ? acc.find((x) => x && String(x.id) === p) : acc[p];
  }, session);
  if (Array.isArray(cur)) {
    const item = makeItem();
    cur.push(item);
    return item;
  }
  return null;
}

/* ── 전체 텍스트 (감사·내보내기 공통) ─────────────────────── */

export function allTexts(session) {
  const out = [];
  (session.turns || []).forEach((t) => out.push(t.text || ''));
  const n = session.note || {};
  ['s', 'o', 'a', 'p', 'response'].forEach((k) => (n[k] || []).forEach((i) => out.push(i.text || '')));
  out.push(n.headline || '', n.chief || '', n.focus || '', n.risk || '', n.consentNote || '');
  (n.emotions || []).forEach((e) => out.push(e.note || '', e.label || ''));
  (n.interventions || []).forEach((e) => out.push(e.note || '', e.name || ''));
  (session.concept?.sections || []).forEach((sec) => {
    out.push(sec.title || '');
    (sec.items || []).forEach((i) => out.push(i.text || ''));
  });
  (session.concept?.questions || []).forEach((q) => out.push(q.text || ''));

  const r = session.research || {};
  out.push(r.summary || '', r.profile?.context || '', r.profile?.sampling || '', r.profile?.note || '');
  (r.themes || []).forEach((th) => {
    out.push(th.title || '', th.definition || '');
    (th.quotes || []).forEach((q) => out.push(q.text || ''));
  });
  out.push(r.categories?.headline || '');
  (r.categories?.sections || []).forEach((sec) => {
    out.push(sec.title || '');
    (sec.items || []).forEach((i) => out.push(i.text || ''));
  });
  (r.probes || []).forEach((p) => out.push(p.text || '', p.why || ''));

  const st = session.structured || {};
  out.push(st.headline || '', st.summary || '', st.letter || '');
  (st.issues || []).forEach((i) => out.push(i.text || ''));
  (st.timeline || []).forEach((i) => out.push(i.text || ''));
  (st.checklist || []).forEach((i) => out.push(i.text || ''));
  (st.curriculum || []).forEach((i) => out.push(i.title || '', i.text || ''));
  (st.questions || []).forEach((i) => out.push(i.text || ''));
  return out.filter(Boolean);
}
