/**
 * 내담자(대상자)별 회기 정리
 * ------------------------------------------------------------------
 * 회기는 '누구의 회기인지'로 묶입니다. 모드에 따라 부르는 이름이 다릅니다.
 *   임상 상담 → 내담자 · 연구 → 참여자 · 법률 → 의뢰인 · HR → 후보자 · 입시 → 학생
 *
 * 저장 위치는 회기와 같습니다 — 이 브라우저(세션 초안)뿐. 실명 대신
 * 가명·이니셜을 쓰도록 화면에서 안내합니다.
 */
import { modeConfig } from './modes.js';

export const NO_CLIENT = '__none__';

/** 이 회기가 속한 내담자 키 — 저장된 id → 이름 → 미분류 순으로 봅니다. */
export function sessionClientKey(s) {
  if (!s) return NO_CLIENT;
  if (s.clientId) return s.clientId;
  const label = s.client && s.client.label ? String(s.client.label).trim() : '';
  return label ? `lbl:${label}` : NO_CLIENT;
}

export function clientLabel(mode, lang) {
  const m = modeConfig(mode || 'counseling');
  return (m.roles && m.roles.c && m.roles.c.label[lang]) || (lang === 'ko' ? '내담자' : 'Client');
}

/** A, B, C … Z, AA … — 새 내담자 기본 가명 제안 */
export function suggestName(n) {
  let s = '';
  let x = n;
  do {
    s = String.fromCharCode(65 + (x % 26)) + s;
    x = Math.floor(x / 26) - 1;
  } while (x >= 0);
  return s;
}

/**
 * 내담자 목록 + 회기 묶음.
 * @returns {Array<{key,label,note,count,sessions,last}>} 최근 회기가 위로
 */
export function clientGroups(sessions, clients = []) {
  const map = new Map();
  (clients || []).forEach((c) => {
    if (!c || !c.id) return;
    map.set(c.id, { key: c.id, label: c.label || '', note: c.note || '', sessions: [], createdAt: c.createdAt || '' });
  });
  (sessions || []).forEach((s) => {
    const key = sessionClientKey(s);
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: key === NO_CLIENT ? '' : (s.client && s.client.label) || '',
        note: (s.client && s.client.note) || '',
        sessions: [],
        createdAt: '',
      });
    }
    map.get(key).sessions.push(s);
  });
  const list = [...map.values()].map((g) => {
    g.sessions.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.sessionNo || 0) - (a.sessionNo || 0));
    g.count = g.sessions.length;
    g.last = g.sessions[0] || null;
    return g;
  });
  list.sort((a, b) => {
    if ((a.key === NO_CLIENT) !== (b.key === NO_CLIENT)) return a.key === NO_CLIENT ? 1 : -1;
    return String(b.last?.date || b.createdAt || '').localeCompare(String(a.last?.date || a.createdAt || ''));
  });
  return list;
}

/** 같은 내담자의 다음 회기 번호 */
export function nextSessionNo(sessions, key, exceptId) {
  const used = (sessions || [])
    .filter((s) => sessionClientKey(s) === key && s.id !== exceptId)
    .map((s) => Number(s.sessionNo) || 0);
  return (used.length ? Math.max(...used) : 0) + 1;
}

/**
 * 회기에 내담자를 붙입니다(회기 번호 자동).
 * client = {id,label,note} | null
 */
export function assignClient(session, client, sessions, lang = 'ko') {
  if (!session) return session;
  if (!client || !client.id) {
    session.clientId = '';
    session.client = { ...(session.client || {}), label: '', note: '', code: '' };
    session.sessionNo = 1;
    return session;
  }
  session.clientId = client.id;
  session.client = {
    ...(session.client || {}),
    label: client.label || '',
    note: client.note || '',
    code: client.label || '',
  };
  session.sessionNo = nextSessionNo(sessions, client.id, session.id);
  return session;
}
