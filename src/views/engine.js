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
import { engineMB, engineSpeed, humanEta } from '../lib/engine.js';
import { modelFor } from '../lib/model-files.js';

const pctText = (n) => `${String(Math.max(0, Math.min(100, Math.round(n || 0)))).padStart(2, '0')}%`;
const mb = (b) => `${(Number(b || 0) / 1048576).toFixed(1)} MB`;

function bar(st) {
  const pct = st.status === 'ready' ? 100 : st.pct || 0;
  return `<div class="ec-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}">
      <i data-engine-bar style="transform:scaleX(${Math.max(0.02, pct / 100).toFixed(4)})"></i>
    </div>
    <span class="ec-pct" data-engine-pct>${pctText(pct)}</span>`;
}

const busy = (st) => st.status === 'downloading' || st.status === 'warming' || st.status === 'checking';

const title = (lang, st) => {
  if (st.status === 'ready') return L(lang, '음성 인식 엔진 준비됨', 'Speech engine ready');
  if (st.status === 'warming') return L(lang, '엔진 마무리 중', 'Finishing the engine');
  if (st.status === 'checking') return L(lang, '엔진 확인 중', 'Checking the engine');
  if (st.status === 'downloading') return L(lang, '엔진 내려받는 중', 'Downloading the engine');
  if (st.status === 'error') return L(lang, '엔진을 받지 못했어요(녹음과 정리는 그대로 됩니다)', 'The engine could not be downloaded (recording and drafting still work)');
  if (st.decision === 'later') return L(lang, '파일 전사 엔진은 아직 안 받았어요(선택)', 'File engine not downloaded yet (optional)');
  return L(lang, '녹음은 바로 됩니다 — 파일 전사만 미리 받아 둘까요?', 'Recording works now — pre-download the file engine?');
};

const errorText = (lang, st) => {
  switch (st.errorCode) {
    case 'network':
      return L(lang, '연결이 끊겼어요. 와이파이·데이터를 확인하고 다시 시도해 주세요.', 'The connection dropped. Check Wi-Fi or data and try again.');
    case 'timeout':
      return L(lang, '내려받기가 멈췄어요(30초 넘게 응답 없음). 다시 시도하면 받던 곳부터 이어집니다.', 'The download stalled (30s without data). Trying again resumes where it stopped.');
    case 'missing':
    case 'denied':
      return L(lang, '모델 서버가 파일을 주지 않았어요. 잠시 뒤 다시 시도해 주세요.', 'The model server refused the file. Try again in a moment.');
    case 'busy':
      return L(lang, '모델 서버가 붐벼요. 1~2분 뒤 다시 시도해 주세요.', 'The model server is busy. Try again in a minute or two.');
    case 'quota':
      return L(lang, '브라우저 저장 공간이 부족해요. 사파리는 설정 › 저장 공간에서 정리하거나, 가벼운 모델(42MB)로 받아 보세요.', 'The browser is out of storage. Free some space, or use the lighter 42MB model.');
    case 'cache':
      return L(lang, '받은 파일을 브라우저에 저장하지 못했어요. 시크릿 창이 아닌지 확인해 주세요.', 'The downloaded file could not be stored. Check that this is not a private window.');
    case 'evicted':
      return L(lang, '내려받아 둔 모델이 브라우저에서 지워졌어요. 다시 받아 주세요.', 'The saved model was cleared by the browser. Please download it again.');
    case 'cdn':
      return L(lang, '엔진 코드(CDN)를 불러오지 못했어요. 연결을 확인해 주세요.', 'Could not load the engine code from the CDN. Check the connection.');
    case 'model':
      return L(lang, '파일은 받았지만 이 기기에서 모델을 열지 못했어요. 가벼운 모델로 다시 시도해 보세요.', 'The files arrived but this device could not open the model. Try the lighter model.');
    case 'abort':
      return L(lang, '멈췄어요. 받은 만큼은 저장되어 있어요.', 'Stopped. What was downloaded is kept.');
    default:
      return L(lang, '연결을 확인하고 다시 시도해 주세요. 파일 전사 대신 텍스트로 바로 시작할 수도 있습니다.', 'Check the connection and try again. You can also start from text instead.');
  }
};

const desc = (lang, st) => {
  if (st.status === 'ready') return L(lang, '녹음 파일을 올리면 기다림 없이 바로 축어록을 만듭니다.', 'Uploaded recordings are transcribed straight away.');
  if (st.status === 'downloading') {
    return L(lang, '받는 동안에도 회기는 그대로 시작할 수 있어요. 창을 닫으면 다음에 이어서 받습니다.', 'You can start a session while it downloads. If you close this, it resumes next time.');
  }
  if (st.status === 'warming') return L(lang, '받은 모델을 이 기기에서 여는 중이에요. 거의 다 됐어요.', 'Opening the model on this device. Almost there.');
  if (st.status === 'checking') return L(lang, '이 기기에 모델이 있는지 보는 중이에요.', 'Looking for the model on this device.');
  if (st.status === 'error') return errorText(lang, st);
  const size = st.size === 'tiny' ? '약 42MB' : '약 76MB';
  return L(lang,
    `${size} · 한 번만 · 올린 녹음 파일을 이 기기에서 받아쓰는 데만 씁니다`,
    st.size === 'tiny' ? 'About 42MB, once — only for transcribing uploaded audio on this device' : 'About 76MB, once — only for transcribing uploaded audio on this device');
};

function subline(lang, st) {
  if (st.status === 'downloading' && st.file) {
    const file = String(st.file).split('/').pop().replace(/\.(onnx|json)$/i, '');
    const name = /decoder/i.test(file) ? 'decoder' : /encoder/i.test(file) ? 'encoder' : file;
    const speed = engineSpeed(st);
    const eta = st.pct > 6 ? humanEta(st.eta, lang) : '';
    return L(
      lang,
      `파일 ${Math.max(1, st.filesDone)}/${st.filesTotal} · ${name}${speed ? ` · ${speed}` : ''}${eta ? ` · ${eta} 남음` : ''}`,
      `File ${Math.max(1, st.filesDone)}/${st.filesTotal} · ${name}${speed ? ` · ${speed}` : ''}${eta ? ` · ${eta}` : ''}`
    );
  }
  if (st.status === 'downloading') return L(lang, '받는 중이에요', 'Downloading');
  if (st.status === 'warming' || st.status === 'checking') return L(lang, '잠시만요 — 이 화면은 그대로 쓸 수 있어요.', 'One moment — you can keep using this screen.');
  return '';
}

function progressBlock(lang, st) {
  return `<div class="ec-progress">${bar(st)}</div>
    <div class="ec-meta" data-engine-meta>
      <span data-engine-mb>${esc(engineMB(st))}</span>
      <span data-engine-sub>${esc(subline(lang, st))}</span>
    </div>`;
}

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
      ? `<button class="mini" data-action="engine:cancel">${esc(L(lang, '중지', 'Stop'))}</button>`
      : st.status === 'warming' || st.status === 'checking'
        ? `<span class="ec-note">${esc(L(lang, '잠시만요', 'One moment'))}</span>`
        : st.status === 'error'
          ? `<button class="btn sm" data-action="engine:retry">${esc(L(lang, '다시 시도', 'Try again'))}</button>
             ${st.size === 'tiny' ? '' : `<button class="mini" data-action="engine:tiny">${esc(L(lang, '가벼운 모델', 'Lighter'))}</button>`}
             <button class="mini" data-action="engine:later">${esc(L(lang, '나중에', 'Later'))}</button>`
          : `<button class="btn sm ink" data-action="engine:yes">${esc(L(lang, '내려받기', 'Download'))}</button>
             <button class="mini" data-action="engine:later">${esc(L(lang, '나중에 받기', 'Later'))}</button>`;

  return `<div class="engine-card ${st.status === 'error' ? 'is-error' : ''}" data-engine data-state="${esc(st.status)}">
    <span class="ec-ic" aria-hidden="true">${icon(st.status === 'downloading' || st.status === 'warming' ? 'download' : st.status === 'error' ? 'alert' : 'wave', 'sm')}</span>
    <div class="ec-t">
      <b>${esc(title(lang, st))}</b>
      <p>${esc(desc(lang, st))}</p>
      ${busy(st) ? progressBlock(lang, st) : ''}
      ${!busy(st) && st.status === 'error' && st.errorCode === 'quota' ? `<p class="ec-tip">${esc(L(lang, '가벼운 모델은 42MB예요.', 'The lighter model is 42MB.'))}</p>` : ''}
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
  if (busy(st)) {
    return `<div class="engine-inline is-busy" data-engine data-state="${esc(st.status)}">
      <span class="ei-t">${esc(st.status === 'warming' ? L(lang, '엔진 마무리 중', 'Finishing the engine') : st.status === 'checking' ? L(lang, '엔진 확인 중', 'Checking the engine') : L(lang, '엔진 내려받는 중', 'Downloading the engine'))}</span>
      ${st.status === 'downloading' ? `<div class="ec-progress">${bar(st)}</div><span class="ei-mb" data-engine-mb>${esc(engineMB(st))}</span>` : ''}
      <button class="mini" data-action="engine:cancel">${esc(L(lang, '중지', 'Stop'))}</button>
    </div>`;
  }
  if (st.status === 'error') {
    return `<div class="engine-inline is-error" data-engine data-state="error">
      <span class="ei-t">${esc(L(lang, '음성 인식 엔진을 받지 못했어요', 'The speech engine was not downloaded'))}</span>
      <span class="ei-sub" data-engine-sub>${esc(errorText(lang, st))}</span>
      <button class="mini" data-action="engine:retry">${esc(L(lang, '다시 시도', 'Try again'))}</button>
      ${st.size === 'tiny' ? '' : `<button class="mini" data-action="engine:tiny">${esc(L(lang, '가벼운 모델(42MB)', 'Lighter (42MB)'))}</button>`}
    </div>`;
  }
  return `<div class="engine-inline" data-engine data-state="${esc(st.status)}">
    <span class="ei-t">${esc(L(lang, '음성 인식 엔진', 'Speech engine'))}</span>
    <span class="ei-sub">${esc(st.size === 'tiny' ? L(lang, '약 42MB · 한 번만', '42MB · once') : L(lang, '약 76MB · 한 번만', '76MB · once'))}</span>
    <button class="mini" data-action="engine:yes">${esc(L(lang, '미리 받기', 'Download'))}</button>
  </div>`;
}

/** 상세 모달 — 설정에서 열거나, 진행 상황을 크게 볼 때. */
export function engineBody(state) {
  const lang = state.lang;
  const st = state.engine || { status: 'idle', decision: '', pct: 0 };
  const model = modelFor(st.size === 'tiny' ? 'tiny' : 'base');
  const rows = [
    [L(lang, '모델', 'Model'), st.size === 'tiny' ? 'Whisper tiny · 42MB' : 'Whisper base · 76MB'],
    [L(lang, '어디에 쓰나요', 'What for'), L(lang, '녹음 파일(mp3·m4a·wav)을 이 기기 안에서 축어록으로 바꿉니다.', 'Turns uploaded audio (mp3, m4a, wav) into a transcript on this device.')],
    [L(lang, '음성은 어디로 가나요', 'Where audio goes'), L(lang, '내려받은 뒤에는 기기 밖으로 나가지 않습니다. 받을 때도 모델 파일만 받습니다.', 'After the download, audio never leaves the device. Only the model file is fetched.')],
  ];
  return `
    <div class="m-body">
      <div class="engine-state" data-engine data-state="${esc(st.status)}">
        <div class="es-top">
          <span class="es-k">${esc(title(lang, st))}</span>
          <span class="es-chip ${st.status === 'ready' ? 'ok' : st.status === 'error' ? 'bad' : busy(st) ? 'on' : ''}">
            ${esc(st.status === 'ready' ? L(lang, '준비됨', 'Ready') : busy(st) ? L(lang, '내려받는 중', 'Downloading') : st.status === 'error' ? L(lang, '받지 못함', 'Failed') : L(lang, '받지 않음', 'Not downloaded'))}
          </span>
        </div>
        ${busy(st) || st.status === 'ready' ? `<div class="ec-progress lg">${bar(st)}</div>
          <div class="ec-meta" data-engine-meta>
            <span data-engine-mb>${esc(engineMB(st))}</span>
            <span data-engine-sub>${esc(subline(lang, st))}</span>
          </div>` : ''}
        <p class="es-p">${esc(desc(lang, st))}</p>
        <div class="es-actions">
          ${st.status === 'ready'
            ? `<span class="es-done">${icon('check', 'sm')}${esc(L(lang, '이 기기에서 바로 전사할 수 있습니다', 'This device can transcribe right away'))}</span>`
            : busy(st)
              ? `<button class="mini" data-action="engine:cancel">${esc(L(lang, '중지', 'Stop'))}</button>`
              : `<button class="btn sm ink" data-action="engine:${st.status === 'error' ? 'retry' : 'yes'}">${esc(L(lang, '내려받기', 'Download'))}</button>
                 <button class="mini" data-action="engine:tiny">${esc(L(lang, '가벼운 모델(42MB)', 'Lighter model (42MB)'))}</button>`}
          ${st.status === 'ready' ? '' : `<button class="mini" data-action="modal:close">${esc(L(lang, '닫기', 'Close'))}</button>`}
        </div>
      </div>
      <dl class="engine-facts">
        ${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
        <div><dt>${esc(L(lang, '받는 파일', 'Files'))}</dt><dd>${esc(L(lang, '설정·토크나이저 5개 + encoder·decoder 모델 2개', '5 settings/tokenizer files + encoder and decoder models'))}</dd></div>
      </dl>
      ${st.status === 'ready' ? `<button class="mini es-clear" data-action="engine:clear">${esc(L(lang, '내려받은 모델 지우기(저장 공간 회수)', 'Delete the downloaded model (frees space)'))}</button>` : ''}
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
  if (busy(st)) {
    return `<div class="set-engine" data-engine data-state="${esc(st.status)}">
      <span class="se-l">${esc(st.status === 'warming' ? L(lang, '마무리 중', 'Finishing') : st.status === 'checking' ? L(lang, '확인 중', 'Checking') : L(lang, '내려받는 중', 'Downloading'))}</span>
      ${st.status === 'downloading' ? `<div class="ec-progress">${bar(st)}</div><span class="ei-mb" data-engine-mb>${esc(engineMB(st))}</span>` : ''}
      <button class="mini" data-action="engine:cancel">${esc(L(lang, '중지', 'Stop'))}</button>
    </div>`;
  }
  const label = st.status === 'ready'
    ? L(lang, '준비됨', 'Ready')
    : st.status === 'error'
      ? L(lang, '받지 못함', 'Failed')
      : L(lang, '아직 받지 않음', 'Not downloaded');
  return `<div class="set-engine" data-engine data-state="${esc(st.status)}">
    <span class="se-l">${esc(label)}</span>
    <span class="se-sub">${esc(st.status === 'ready' ? (st.size === 'tiny' ? 'Whisper tiny · 42MB' : 'Whisper base · 76MB') : L(lang, '약 76MB · 한 번만', '76MB · once'))}</span>
    <button class="mini" data-action="engine:${st.status === 'error' ? 'retry' : 'yes'}">${esc(st.status === 'ready' ? L(lang, '다시 확인', 'Check') : L(lang, '미리 받기', 'Download'))}</button>
    <button class="mini" data-action="modal:engine">${esc(L(lang, '자세히', 'Details'))}</button>
  </div>`;
}
