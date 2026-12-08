/**
 * 이 기기 전사 엔진 — 첫 화면 카드 · 설정 줄 · 상세 모달
 * ------------------------------------------------------------------
 * 처음 연 사람에게 한 번만 묻습니다: “미리 받아 둘까요?”
 * 지금 내려받기 / 나중에 받기 둘 다 있고, 어느 쪽이든 앱은 그대로 쓸 수 있습니다.
 * 내려받는 동안에는 퍼센트·바·문구가 흔들리지 않도록 자리를 고정합니다.
 */
import { L } from '../i18n.js';
import { icon } from '../lib/icons.js';
import { esc } from '../lib/html.js';
import { ENGINE_SIZE } from '../lib/engine.js';

const pctText = (n) => `${String(Math.max(0, Math.min(100, Math.round(n || 0)))).padStart(2, '0')}%`;

function bar(st) {
  const pct = st.status === 'ready' ? 100 : st.pct || 0;
  return `<div class="ec-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}">
      <i data-engine-bar style="transform:scaleX(${Math.max(0.02, pct / 100).toFixed(4)})"></i>
    </div>
    <span class="ec-pct" data-engine-pct>${pctText(pct)}</span>`;
}

const title = (lang, st) => {
  if (st.status === 'ready') return L(lang, '음성 인식 엔진 준비됨', 'Speech engine ready');
  if (st.status === 'downloading') return L(lang, '음성 인식 엔진 내려받는 중', 'Downloading the speech engine');
  if (st.status === 'error') return L(lang, '음성 인식 엔진을 받지 못했어요', 'The speech engine could not be downloaded');
  if (st.decision === 'later') return L(lang, '음성 인식 엔진은 아직 받지 않았어요', 'The speech engine is not downloaded yet');
  return L(lang, '이 기기에서 바로 전사하려면', 'To transcribe right on this device');
};

const desc = (lang, st) => {
  if (st.status === 'ready') return L(lang, '녹음 파일을 올리면 기다림 없이 바로 축어록을 만듭니다.', 'Uploaded recordings are transcribed straight away.');
  if (st.status === 'downloading') return L(lang, '창을 닫아도 계속 받습니다. 회기는 그대로 시작할 수 있어요.', 'It keeps downloading if you close this. You can start a session now.');
  if (st.status === 'error') return L(lang, '연결을 확인하고 다시 시도해 주세요. 파일 전사 대신 텍스트로 바로 시작할 수도 있습니다.', 'Check the connection and try again. You can also start from text instead.');
  return L(
    lang,
    `약 80MB를 한 번만 받습니다. 와이파이에서 미리 받아 두면 회기 중에 기다리지 않습니다.`,
    'About 80MB, downloaded once. On Wi-Fi it saves waiting mid-session.'
  ).replace('약 80MB', ENGINE_SIZE.ko);
};

/**
 * 첫 화면 카드.
 * status가 ready면 아무것도 그리지 않습니다(화면을 비워 두는 편이 조용합니다).
 */
export function engineCard(state) {
  const lang = state.lang;
  // 앱 안 화면(미니앱)은 외부 CDN이 막혀 모델을 받을 수 없습니다 — 안내 카드를 띄우지 않습니다.
  if (typeof window !== 'undefined' && window.__SG_MINI__) return '';
  const st = state.engine || { status: 'idle', decision: '', pct: 0 };
  if (st.status === 'ready') return '';

  const actions =
    st.status === 'downloading'
      ? `<span class="ec-note">${esc(L(lang, '잠시만요', 'One moment'))}</span>`
      : st.status === 'error'
        ? `<button class="btn sm" data-action="engine:retry">${esc(L(lang, '다시 시도', 'Try again'))}</button>
           <button class="mini" data-action="engine:later">${esc(L(lang, '나중에', 'Later'))}</button>`
        : st.decision === 'later'
          ? `<button class="btn sm" data-action="engine:yes">${esc(L(lang, '내려받기', 'Download'))}</button>`
          : `<button class="btn sm ink" data-action="engine:yes">${esc(L(lang, '내려받기', 'Download'))}</button>
             <button class="mini" data-action="engine:later">${esc(L(lang, '나중에 받기', 'Later'))}</button>`;

  return `<div class="engine-card ${st.status === 'error' ? 'is-error' : ''}" data-engine data-state="${esc(st.status)}">
    <span class="ec-ic" aria-hidden="true">${icon(st.status === 'downloading' ? 'download' : st.status === 'error' ? 'alert' : 'wave', 'sm')}</span>
    <div class="ec-t">
      <b>${esc(title(lang, st))}</b>
      <p>${esc(desc(lang, st))}</p>
      ${st.status === 'downloading' ? `<div class="ec-progress" data-engine-progress>${bar(st)}</div>` : ''}
    </div>
    <div class="ec-actions">${actions}</div>
  </div>`;
}

/** 파일·녹음 화면의 한 줄 — '나중에'를 골랐어도 여기서 다시 받을 수 있습니다. */
export function engineInline(state) {
  const lang = state.lang;
  if (typeof window !== 'undefined' && window.__SG_MINI__) return '';
  const st = state.engine || { status: 'idle', decision: '', pct: 0 };
  if (st.status === 'ready') {
    return `<p class="engine-inline ready">${icon('check', 'xs')}<span>${esc(L(lang, '이 기기 전사 엔진 준비됨', 'On-device engine ready'))}</span></p>`;
  }
  if (st.status === 'downloading') {
    return `<div class="engine-inline" data-engine data-state="downloading">
      <span class="ei-t">${esc(L(lang, '음성 인식 엔진 내려받는 중', 'Downloading the speech engine'))}</span>
      <div class="ec-progress">${bar(st)}</div>
    </div>`;
  }
  if (st.status === 'error') {
    return `<div class="engine-inline" data-engine data-state="error">
      <span class="ei-t">${esc(L(lang, '음성 인식 엔진을 받지 못했어요', 'The speech engine was not downloaded'))}</span>
      <button class="mini" data-action="engine:retry">${esc(L(lang, '다시 시도', 'Try again'))}</button>
    </div>`;
  }
  return `<div class="engine-inline" data-engine data-state="${esc(st.status)}">
    <span class="ei-t">${esc(L(lang, '음성 인식 엔진', 'Speech engine'))}</span>
    <span class="ei-sub">${esc(L(lang, '약 80MB · 한 번만', '80MB · once'))}</span>
    <button class="mini" data-action="engine:yes">${esc(L(lang, '미리 받기', 'Download'))}</button>
  </div>`;
}

/** 상세 모달 — 설정에서 열거나, 진행 상황을 크게 볼 때. */
export function engineBody(state) {
  const lang = state.lang;
  const st = state.engine || { status: 'idle', decision: '', pct: 0 };
  const rows = [
    [L(lang, '크기', 'Size'), L(lang, '약 80MB (한국어 기준, 영어는 약 40MB)', 'About 80MB for Korean, 40MB for English')],
    [L(lang, '어디에 쓰나요', 'What for'), L(lang, '녹음 파일(mp3·m4a·wav)을 이 기기 안에서 축어록으로 바꿉니다.', 'Turns uploaded audio (mp3, m4a, wav) into a transcript on this device.')],
    [L(lang, '음성은 어디로 가나요', 'Where audio goes'), L(lang, '내려받은 뒤에는 기기 밖으로 나가지 않습니다. 받을 때도 모델 파일만 받습니다.', 'After the download, audio never leaves the device. Only the model file is fetched.')],
  ];
  return `
    <div class="m-body">
      <div class="engine-state" data-engine data-state="${esc(st.status)}">
        <div class="es-top">
          <span class="es-k">${esc(title(lang, st))}</span>
          <span class="es-chip ${st.status === 'ready' ? 'ok' : st.status === 'error' ? 'bad' : st.status === 'downloading' ? 'on' : ''}">
            ${esc(st.status === 'ready' ? L(lang, '준비됨', 'Ready') : st.status === 'downloading' ? L(lang, '내려받는 중', 'Downloading') : st.status === 'error' ? L(lang, '받지 못함', 'Failed') : L(lang, '받지 않음', 'Not downloaded'))}
          </span>
        </div>
        ${st.status === 'downloading' || st.status === 'ready' ? `<div class="ec-progress lg">${bar(st)}</div>` : ''}
        <p class="es-p">${esc(desc(lang, st))}</p>
        <div class="es-actions">
          ${st.status === 'ready'
            ? `<span class="es-done">${icon('check', 'sm')}${esc(L(lang, '이 기기에서 바로 전사할 수 있습니다', 'This device can transcribe right away'))}</span>`
            : st.status === 'downloading'
              ? ''
              : `<button class="btn sm ink" data-action="engine:${st.status === 'error' ? 'retry' : 'yes'}">${esc(L(lang, '내려받기', 'Download'))}</button>`}
          ${st.status === 'ready' ? '' : `<button class="mini" data-action="modal:close">${esc(L(lang, '나중에', 'Later'))}</button>`}
        </div>
      </div>
      <dl class="engine-facts">
        ${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
      </dl>
    </div>`;
}

export function engineHead(lang) {
  return `<div class="m-head">
    <div>
      <h2>${esc(L(lang, '이 기기 전사 엔진', 'On-device speech engine'))}</h2>
      <p>${esc(L(lang, '파일 전사에 쓰는 음성 인식 모델을 미리 받아 둡니다.', 'Pre-download the speech model used for file uploads.'))}</p>
    </div>
    <button class="ibtn" data-action="modal:close" aria-label="${esc(L(lang, '닫기', 'Close'))}">${icon('x')}</button>
  </div>`;
}

/** 설정 안의 한 줄 — 모델 선택 아래에 붙습니다. */
export function engineSettingRow(state) {
  const lang = state.lang;
  const st = state.engine || { status: 'idle', decision: '', pct: 0 };
  if (st.status === 'downloading') {
    return `<div class="set-engine" data-engine data-state="downloading">
      <span class="se-l">${esc(L(lang, '내려받는 중', 'Downloading'))}</span>
      <div class="ec-progress">${bar(st)}</div>
    </div>`;
  }
  return `<div class="set-engine" data-engine data-state="${esc(st.status)}">
    <span class="se-l">${esc(st.status === 'ready' ? L(lang, '준비됨', 'Ready') : st.status === 'error' ? L(lang, '받지 못함', 'Failed') : L(lang, '아직 받지 않음', 'Not downloaded'))}</span>
    <span class="se-sub">${esc(L(lang, '약 80MB · 한 번만', '80MB · once'))}</span>
    <button class="mini" data-action="engine:${st.status === 'error' ? 'retry' : 'yes'}">${esc(st.status === 'ready' ? L(lang, '다시 확인', 'Check') : L(lang, '미리 받기', 'Download'))}</button>
    <button class="mini" data-action="modal:engine">${esc(L(lang, '자세히', 'Details'))}</button>
  </div>`;
}
