/**
 * 회기 모델 — 샘플 로딩, 통계, 순번, 경로 접근, 일지 형식 정의
 */
import { clone, uid, todayISO, nowHM } from './store.js';

export const SPEAKER = {
  ko: { k: '상담자', c: '내담자', kShort: '상', cShort: '내' },
  en: { k: 'Clinician', c: 'Client', kShort: 'C', cShort: 'Cl' },
};

export function fromSample(sample) {
  const s = clone(sample);
  s.source = 'sample';
  s.turns = (s.turns || []).map((t) => ({ ...t, id: t.id || uid('t') }));
  s.note = withIds(s.note, ['s', 'o', 'a', 'p', 'response'], ['next']);
  s.concept = {
    ...s.concept,
    sections: (s.concept.sections || []).map((sec) => ({ ...sec, id: uid('c'), items: withIdItems(sec.items) })),
    questions: withIdItems(s.concept.questions),
  };
  s.pii = (s.pii || []).map((p) => ({ ...p, id: uid('p') }));
  s.createdAt = new Date().toISOString();
  return s;
}

export function blankSession(lang) {
  return {
    id: uid('s'),
    lang,
    source: 'live',
    title: lang === 'ko' ? '새 회기' : 'New session',
    headline: '',
    client: { label: lang === 'ko' ? '내담자' : 'Client', note: '' },
    sessionNo: 1,
    date: todayISO(),
    time: nowHM(),
    durationMin: 0,
    durationLabel: lang === 'ko' ? '—' : '—',
    setting: lang === 'ko' ? '대면 · 주 1회' : 'In person · weekly',
    counselor: lang === 'ko' ? '상담자' : 'Clinician',
    summary: '',
    pii: [],
    turns: [],
    note: withIds({ headline: '', chief: '', focus: '', s: [], o: [], a: [], p: [], response: [], emotions: [], interventions: [], risk: '', next: [], consentNote: '' }, ['s', 'o', 'a', 'p', 'response'], ['next']),
    concept: { headline: '', sections: [], questions: [] },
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
  const total = k + c || 1;
  return {
    k,
    c,
    total: k + c,
    kRatio: Math.round((k / total) * 100),
    cRatio: Math.round((c / total) * 100),
    chars: turns.reduce((n, t) => n + (t.text || '').length, 0),
  };
}

/** 수련 제출용 순번: 상1 / 내1 / 상2 … */
export function buildNumbering(session, lang) {
  const map = {};
  const counts = { k: 0, c: 0 };
  const sp = SPEAKER[lang] || SPEAKER.ko;
  (session.turns || []).forEach((t) => {
    counts[t.sp] = (counts[t.sp] || 0) + 1;
    map[t.id] = `${t.sp === 'k' ? sp.kShort : sp.cShort}${counts[t.sp]}`;
  });
  return map;
}

/* ── 일지 형식 ────────────────────────────────────────────── */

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

export function availableFormats(lang) {
  return lang === 'ko' ? ['soap'] : ['soap', 'dap', 'birp'];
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
  return out.filter(Boolean);
}
