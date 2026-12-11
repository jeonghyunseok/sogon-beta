/** 작업 화면 — 대화형 시작 + 입력 카드 + 에디터 시트 (모드별 결과물) */
import { t, L, formatDate } from '../i18n.js';
import { icon, mark } from '../lib/icons.js';
import { renderMaskedHTML } from '../lib/masking.js';
import { speakerStats, buildNumbering, formatSections, availableFormats } from '../model.js';
import { modeConfig, roleLabel, speakerTag, modeTabs, MODE_IDS } from '../lib/modes.js';
import { esc } from './shell.js';
import { coachPanel } from './coach.js';
import { researchSummary, researchAnalysis, researchProbes, researchPrint } from './research.js';
import { structuredPanel, structuredPrint } from './structured.js';
import { ed, addBtn, delBtn, mSeg, rowEditBtn } from './fields.js';
import { HOTLINES, SAFETY_CHECKLIST } from '../lib/crisis.js';
import { legalFooter } from './beta.js';
import { clientStrip, clientBar } from './clients.js';
import { homeSide, workSide, sessionSide } from './desktop.js';
import { supervisionSheet, supervisionPackageSheets } from '../lib/supervision.js';
import { engineInline } from './engine.js';
import { BRAND } from '../lib/brand.js';
import { heroBanner } from '../lib/banner.js';


/* 화면 클래스용 화자 키 — k/c/u 만 그대로, 그 밖의 등장인물은 x */
const speakerKey = (sp) => (sp === 'k' || sp === 'c' || sp === 'u' ? sp : 'x');

/* ── 첫 화면: 대화형 시작 ───────────────────────────────── */

/**
 * 첫 화면 — 세 덩이만 둡니다: 내담자 카드 줄 · 주 행동 · 법적 푸터.
 * 설명 문구는 화면에 두지 않습니다. 필요한 안내는 그 동작을 눌렀을 때 나옵니다.
 */
export function onboarding(state) {
  const lang = state.lang;
  const m = modeConfig(state.mode);
  const recent = (state.sessions || []).slice(0, 3);
  // 앱 안의 화면(미니앱)은 마이크가 막히고 외부 CDN(전사 모델)도 차단됩니다.
  const mini = !!(typeof window !== 'undefined' && window.__SG_MINI__);
  const first = !(state.sessions || []).length;
  // 배너가 곧 '녹음 시작' 버튼입니다. 미니앱(마이크 차단)에서만 브라우저로 보냅니다.
  const banner = mini
    ? heroBanner({
      cta: L(lang, '브라우저로 녹음', 'Record in browser'),
      hint: L(lang, '앱 화면은 마이크를 쓸 수 없어요', 'This screen blocks the mic'),
      href: BRAND.url,
    })
    : heroBanner({
      cta: L(lang, '녹음 시작', 'Start recording'),
      hint: L(lang, '이 기기 안에서만', 'Stays on this device'),
      lock: true,
      action: 'start:mic',
    });

  return `
  <section class="start start-wide">
    <div class="start-inner">
      <h1 class="sr-only">${esc(L(lang, '소곤 — 상담 회기 녹음과 축어록', 'Sogon — session recording and verbatim notes'))}</h1>
      ${banner}

      ${pendingRecCard(state)}

      ${clientStrip(state)}

      <div class="start-actions">
        ${mini ? `<button class="act" data-action="start:text">
          ${icon('doc', 'sm')}<span>${esc(L(lang, '텍스트 붙여넣기', 'Paste text'))}</span>
        </button>` : `<div class="act-row">
          <button class="act" data-action="start:file">
            ${icon('upload', 'sm')}<span>${esc(L(lang, '파일 올리기', 'Upload a file'))}</span>
          </button>
          <button class="act" data-action="start:text">
            ${icon('doc', 'sm')}<span>${esc(L(lang, '텍스트 붙여넣기', 'Paste text'))}</span>
          </button>
        </div>`}
        ${first ? `<button class="act-quiet" data-action="start:sample">
          ${icon('play', 'xs')} ${esc(L(lang, '샘플 회기 보기', 'See a sample session'))}
        </button>` : ''}
      </div>

      ${recent.length ? `<div class="start-recent">
        <div class="start-recent-h">${esc(L(lang, '최근 회기', 'Recent'))}</div>
        ${recent.map((s) => `<button class="r-item r-one" data-action="open:${esc(s.id)}">
          <b>${esc(s.client?.label || esc(L(lang, '미분류', 'Unassigned')))}</b>
          <span class="r-meta">${esc(formatDate(s.date, lang))} · ${esc(s.durationLabel || '')}</span>
          <em class="r-no">${esc(modeConfig(s.mode).unit[lang])} ${s.sessionNo}</em>
        </button>`).join('')}
      </div>` : ''}
    </div>

    ${homeSide(state)}

    <div class="home-foot">${legalFooter(state)}</div>
  </section>`;
}

/* ── 멈춰 둔 녹음 — 화면을 떠나 마이크를 끈 회기 ──────────── */

/**
 * 녹음 도중 다른 화면으로 옮기면 마이크를 즉시 끄고, 그때까지의 음성을 메모리에만
 * 남겨 둡니다(저장·전송 없음). 이 카드가 그 녹음을 마저 정리할 자리입니다.
 */
function pendingRecCard(state) {
  const p = state.pendingRec;
  if (!p) return '';
  const lang = state.lang;
  return `<div class="rec-pending" role="status">
    <span class="rp-ic">${icon('mic', 'sm')}</span>
    <div class="rp-t">
      <b>${esc(L(lang, '정리하지 않은 녹음', 'A recording is waiting'))}</b>
      <span>${esc(p.label || '00:00')} · ${esc(p.why || L(lang, '잠시 멈췄어요', 'Stopped'))}</span>
    </div>
    <div class="rp-acts">
      <button class="btn ink" data-action="rec:resume-pending">${esc(L(lang, '마저 정리하기', 'Finish it'))}</button>
      <button class="mini" data-action="rec:drop-pending">${esc(L(lang, '버리기', 'Discard'))}</button>
    </div>
  </div>`;
}

/* ── 새 회기 (입력) ─────────────────────────────────────── */

export function workbench(state) {
  const lang = state.lang;
  const m = modeConfig(state.mode);
  const tab = state.inputTab || 'file';
  const samples = (state.samples || []).filter((s) => s.lang === lang && (s.mode || 'counseling') === state.mode).slice(0, 2);
  const noKey = !state.hasKey;
  // 녹음이 안 되는 화면(앱 안 미니앱·마이크 없는 브라우저)은 누르면 안 되는 버튼 대신 이유와 대안을 보여 줍니다.
  const mini = !!(typeof window !== 'undefined' && window.__SG_MINI__);
  const micOk = !mini && !!(typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined');

  const body =
    tab === 'file'
      ? `<div class="drop" id="dropzone" data-action="pick">
          <span class="drop-ic">${icon('upload', 'lg')}</span>
          <div class="drop-txt"><b>${esc(t(lang, 'wb.drop.title'))}</b><i>${esc(t(lang, 'wb.drop.hint'))}</i></div>
          <span class="btn">${esc(t(lang, 'wb.choose'))}</span>
          <input type="file" id="file-input" accept="audio/*,.mp3,.m4a,.wav,.webm,.ogg,.mp4" hidden>
        </div>
        ${engineInline(state)}`
      : tab === 'mic'
        ? (!micOk && !(state.rec && state.rec.active)
          ? `<div class="mic-blocked">
            <span class="mb-ic">${icon('mic', 'lg')}</span>
            <div class="mb-t">
              <b>${esc(t(lang, 'wb.mic.blockedTitle'))}</b>
              <p>${esc(t(lang, mini ? 'wb.mic.blockedMini' : 'wb.mic.blockedBrowser'))}</p>
              <p class="mb-then">${esc(t(lang, 'wb.mic.blockedThen'))}</p>
            </div>
            ${mini ? `<a class="btn ink" href="${esc(BRAND.url)}" target="_blank" rel="noopener">
              ${icon('mic', 'sm')} ${esc(t(lang, 'keyless.miniAction'))}</a>` : ''}
            <div class="mb-actions">
              <button class="btn" data-action="itab:text">${icon('doc', 'sm')} ${esc(L(lang, '텍스트 붙여넣기', 'Paste text'))}</button>
              <button class="btn" data-action="itab:file">${icon('upload', 'sm')} ${esc(L(lang, '파일 올리기', 'Upload a file'))}</button>
            </div>
          </div>`
          : (state.rec && state.rec.active
          ? `<div class="mic-live ${state.rec.paused ? 'paused' : ''}">
            <div class="rec-head">
              <span class="rec-live ${state.rec.paused ? 'paused' : ''}" role="status" aria-live="polite">
                <span class="rec-pulse"></span>
                <b>${esc(state.rec.paused ? L(lang, '일시정지', 'PAUSED') : 'REC')}</b>
              </span>
              <span class="timer ${state.rec.paused ? 'dim' : ''}" id="rec-timer" aria-label="${esc(L(lang, '녹음 시간', 'Recording time'))}">${state.rec.label || '00:00'}</span>
              <span class="rec-hint">${icon('lock', 'xs')} ${esc(L(lang, '이 기기에서만', 'On this device only'))}</span>
            </div>

            <div class="wave-box">
              <canvas id="wave" class="wave live-wave" width="960" height="140" aria-hidden="true"></canvas>
              <span class="wave-cap">${esc(state.rec.paused ? L(lang, '일시정지됨 — 이어서 누르면 계속 녹음합니다', 'Paused — resume to keep recording') : L(lang, '마이크 입력', 'Microphone level'))}</span>
            </div>

            <div class="live-wrap">
              <div class="live-h">
                <span>${icon('wave', 'xs')} ${esc(L(lang, '실시간 받아쓰기', 'Live transcript'))}</span>
                <em>${esc(L(lang, '확정된 문장, 듣는 중인 말', 'Heard lines, then the one in progress'))}</em>
              </div>
              <div class="live-transcript" id="live-transcript" aria-live="polite">${state.liveTranscript ? esc(state.liveTranscript) : `<span class="lt-empty">${esc(L(lang, '말씀하시면 여기에 바로 받아 적습니다.', 'Speak and the words appear here.'))}</span>`}</div>
              <p class="live-notice" id="live-notice" ${state.liveNotice ? '' : 'hidden'}>${esc(state.liveNotice || '')}</p>
            </div>

            <div class="rec-actions">
              <button class="btn rec-act" data-action="rec:${state.rec.paused ? 'resume' : 'pause'}">
                ${icon(state.rec.paused ? 'play' : 'pause', 'sm')}
                <span>${esc(state.rec.paused ? L(lang, '이어서 녹음', 'Resume') : L(lang, '일시정지', 'Pause'))}</span>
              </button>
              <button class="btn rec-act" data-action="rec:mark" title="${esc(L(lang, '지금이 중요하다 싶으면 눌러 두세요. 나중에 그 지점으로 바로 갑니다.', 'Tap when something matters — you can jump back to it later.'))}">
                ${icon('bookmark', 'sm')}
                <span>${esc(L(lang, '중요 순간', 'Mark this'))}</span>
                <em class="mark-n" id="rec-mark-n">${(state.rec.marks ? state.rec.marks.length : 0) || ''}</em>
              </button>
              <button class="btn ink rec-done" data-action="rec:stop">
                ${icon('check', 'sm')}
                <span>${esc(L(lang, '녹음 끝내고 정리하기', 'Finish and draft the note'))}</span>
              </button>
              <button class="mini rec-cancel" data-action="rec:cancel">${esc(L(lang, '취소', 'Cancel'))}</button>
            </div>
            <p class="mic-warn" id="mic-warn" hidden></p>
          </div>`
          : `<div class="mic-idle-wrap">
            ${pendingRecCard(state)}
            <button class="rec-big" data-action="rec:start">
              <span class="rec-big-ic">${icon('mic', 'lg')}</span>
              <span class="rec-big-t"><b>${esc(t(lang, 'wb.mic.start'))}</b><i>${esc(L(lang, '누르면 바로 녹음이 시작되고, 말하는 대로 받아 적어요.', 'One tap starts recording and writes what you say.'))}</i></span>
            </button>
            <ul class="mic-facts">
              <li>${icon('lock', 'xs')} ${esc(L(lang, '음성은 이 기기 안에서만', 'Audio stays on this device'))}</li>
              <li>${icon('bookmark', 'xs')} ${esc(L(lang, '중요한 순간은 그 자리에서 표시', 'Mark key moments as you go'))}</li>
              <li>${icon('pause', 'xs')} ${esc(L(lang, '잠깐 멈추고 이어서 녹음', 'Pause and resume anytime'))}</li>
            </ul>
            ${engineInline(state)}
            <p class="mic-warn" id="mic-warn" hidden></p>
          </div>`))
        : tab === 'text'
          ? `<div class="paste">
              <label class="paste-label" for="paste-text">${esc(L(lang, '이미 있는 축어록이나 메모를 붙여넣으세요', 'Paste a transcript or notes you already have'))}</label>
              <textarea id="paste-text" rows="8" placeholder="${esc(L(lang, '한 줄에 한 발화씩. 화자와 시간을 앞에 적으면 그대로 살립니다.\n예) 00:12 상담자: 지난주는 어떠셨어요?\n    00:20 내담자: 계속 잠을 못 잤어요.', 'One turn per line. Speaker and time at the start are kept.\n00:12 Counselor: How was last week?\n00:20 Client: I still could not sleep.'))}"></textarea>
              <div class="paste-row">
                <button class="btn ink" data-action="paste:create">${esc(L(lang, '이 텍스트로 시작', 'Start from this text'))}</button>
              </div>
            </div>`
        : `<div class="samples">
            ${samples
              .map(
                (s) => `<button class="s-item" data-action="sample:${esc(s.id)}">
                  <span class="s-l"><b>${esc(s.title)}</b><i>${esc(s.client.note)}</i></span>
                  <span class="s-r"><em>${esc(t(lang, 'sess.no'))} ${s.sessionNo} · ${esc(s.durationLabel)}</em></span>
                </button>`
              )
              .join('')}
          </div>`;

  return `
  <section class="work work-wb ${state.rec && state.rec.active ? 'is-rec' : ''}">
    <div class="work-head">
      <button class="mini back" data-action="start:back">${icon('left', 'xs')} ${esc(L(lang, '처음으로', 'Back'))}</button>
      <h1>${esc(m.name[lang])}</h1>
    </div>

    <div class="card input-card">
      <div class="card-head">
        <div class="seg-tab" role="tablist">
          <button role="tab" class="${tab === 'file' ? 'on' : ''}" data-action="itab:file">${esc(t(lang, 'wb.tab.file'))}</button>
          <button role="tab" class="${tab === 'mic' ? 'on' : ''}" data-action="itab:mic">${esc(t(lang, 'wb.tab.mic'))}</button>
          <button role="tab" class="${tab === 'text' ? 'on' : ''}" data-action="itab:text">${esc(L(lang, '텍스트', 'Text'))}</button>
          <button role="tab" class="${tab === 'sample' ? 'on' : ''}" data-action="itab:sample">${esc(t(lang, 'wb.tab.sample'))}</button>
        </div>
        ${noKey ? `<button class="mini" data-action="modal:settings">${icon('key', 'xs')} ${esc(t(lang, 'nav.settings'))}</button>` : `<span class="chip on sm"><span class="dot"></span>${esc(state.settings?.transport === 'instant' || !state.settings?.transport ? t(lang, 'mode.instant') : t(lang, 'mode.live'))}</span>`}
      </div>
      <div class="card-body">${body}</div>
            <div class="consent-row">
        <label class="consent">
          <input type="checkbox" data-action="consent" ${state.consent ? 'checked' : ''}>
          <span class="box">${icon('check', 'xs')}</span>
          <span class="ct"><b>${esc(m.consentShort[lang])}</b> <em>${esc(t(lang, 'wb.consent.strong'))}</em></span>
        </label>
        <button class="mini" data-action="modal:consent">${icon('copy', 'xs')} ${esc(t(lang, 'wb.consent.copy'))}</button>
      </div>
      ${state.busy ? `<div class="busy"><span class="spin"></span><span>${esc(state.busyLabel || '')}</span></div>` : ''}
    </div>

    ${workSide(state)}
  </section>`;
}

/* ── 회기 화면 ───────────────────────────────────────────── */

/** 분석을 어디서 했는지 숨기지 않습니다 — 무료 AI 초안 / 이 기기 초안. */
function analysisSource(state, s) {
  const lang = state.lang;
  const engine = s.analysis && s.analysis.engine;
  if (!s.analysis || !s.analysis.done) return '';
  const instant = state.settings?.transport === 'instant' || !state.settings?.transport;
  const label = engine === 'local'
    ? L(lang, '이 기기 초안 · 규칙 기반', 'On-device draft · rule-based')
    : engine === 'pollinations'
      ? L(lang, '무료 AI 초안', 'Free AI draft')
      : (instant ? '' : L(lang, '모델 초안', 'Model draft'));
  return label ? `<span class="doc-src">${esc(label)}</span>` : '';
}

/* ── 위기 신호 배너 · 보안 바 ────────────────────────────── */

function crisisBanner(state) {
  const lang = state.lang;
  const c = state.crisis;
  if (!c || c.level === 'none') return '';
  const hot = HOTLINES[lang] || HOTLINES.ko;
  const list = SAFETY_CHECKLIST[lang] || SAFETY_CHECKLIST.ko;
  const checks = state.safetyChecks || {};
  const high = c.level === 'high';

  return `
  <section class="crisis ${high ? 'high' : 'mod'}" role="alert" aria-live="polite">
    <div class="crisis-head">
      <span class="crisis-ic">${icon('alert', 'sm')}</span>
      <div class="crisis-t">
        <b>${esc(L(lang,
          `위기 신호 ${c.hits.length}건이 감지되었습니다`,
          `${c.hits.length} crisis signal${c.hits.length === 1 ? '' : 's'} detected`))}</b>
        <p>${esc(L(lang,
          `축어록에 “${c.hits[0].label}” 표현이 있습니다. 해석보다 확인이 먼저입니다. 직접 질문으로 위험도를 확인하고, 아래 프로토콜을 그대로 밟으세요.`,
          `The transcript contains “${c.hits[0].label}”. Ask directly before interpreting, and work through the protocol below.`))}</p>
      </div>
      <button class="btn" data-action="crisis:toggle" aria-expanded="${!!state.crisisOpen}">
        ${icon(state.crisisOpen ? 'chevron' : 'shield', 'sm')} ${esc(state.crisisOpen ? L(lang, '접기', 'Hide') : L(lang, '안전 프로토콜', 'Safety protocol'))}
      </button>
    </div>
    <div class="crisis-hits">
      ${c.hits.slice(0, 4).map((h) => `<button class="hit" data-action="turn:focus:${esc(h.turnId)}">
        <span class="hit-t">${esc(h.t)}</span><span class="hit-l">${esc(h.label)}</span>
      </button>`).join('')}
    </div>
    ${state.crisisOpen ? `<div class="crisis-body">
      <div class="ccol">
        <div class="sub"><span>${esc(L(lang, '안전 프로토콜 체크리스트', 'Safety checklist'))}</span></div>
        <ul class="check">
          ${list.map((x, i) => `<li><label class="chk">
            <input type="checkbox" data-action="safe:${i}" ${checks[i] ? 'checked' : ''}>
            <span class="box">${icon('check', 'xs')}</span><span>${esc(x)}</span>
          </label></li>`).join('')}
        </ul>
      </div>
      <div class="ccol">
        <div class="sub"><span>${esc(L(lang, '연락처', 'Hotlines'))}</span></div>
        <ul class="hot">
          ${hot.map((h) => `<li><b>${esc(h.number)}</b><span>${esc(h.name)} <em>${esc(h.note)}</em></span></li>`).join('')}
        </ul>
        <p class="fhint">${esc(L(lang,
          '키워드 기반 참고 표시입니다. 위험도 평가는 상담자가 직접 해야 하고, 이 배너가 없어도 안전 확인은 매 회기 필요합니다.',
          'Keyword-based reference only. Risk assessment is yours, and safety should be checked every session with or without this banner.'))}</p>
      </div>
    </div>` : ''}
  </section>`;
}

function securityBar(state) {
  const lang = state.lang;
  const live = state.link === 'live';
  const enc = state.crypto || {};
  const label = state.lockLabel || L(lang, '자동 잠금 꺼짐', 'Auto-lock off');

  return `
  <div class="secbar">
    <span class="sb ${live ? 'send-on' : 'send-off'}" title="${esc(L(lang, '텍스트 분석에는 마스킹된 발화만 나갑니다.', 'Only redacted turns leave for analysis.'))}">
      ${icon(live ? 'shield' : 'eyeOff', 'xs')}
      <span class="sb-long">${esc(live
        ? L(lang, '외부 전송 허용', 'Outbound on')
        : L(lang, '외부 전송 차단', 'Outbound off'))}</span>
      <span class="sb-short">${esc(live ? L(lang, '전송 허용', 'Outbound on') : L(lang, '전송 차단', 'Outbound off'))}</span>
    </span>
    <span class="sb sb-storage ${enc.weak ? 'warn' : 'ok'}">
      ${icon('lock', 'xs')} ${esc(enc.weak
        ? L(lang, '보관: 난독화', 'Storage: obfuscated')
        : L(lang, 'AES-GCM 암호화', 'AES-GCM encrypted'))}
    </span>
    <span class="sb" id="lock-cd">${icon('clock', 'xs')} <span data-lock-cd>${esc(label)}</span></span>
  </div>`;
}

function audioBar(state) {
  const lang = state.lang;
  return `<div class="audiobar" id="audiobar">
    <button class="ab-play" data-action="audio:play" aria-label="${esc(L(lang, '재생', 'Play'))}">
      <span class="ab-i ab-play-i">${icon('play', 'sm')}</span>
      <span class="ab-i ab-pause-i">${icon('pause', 'sm')}</span>
    </button>
    <div class="ab-main">
      <div class="ab-row">
        <b>${esc(L(lang, '원본 녹음', 'Original recording'))}</b>
        <span class="ab-note">${esc(L(lang, '이 탭에만 · 저장 안 함', 'this tab only · not saved'))}</span>
        <span class="ab-time" id="ab-time">00:00 / --:--</span>
      </div>
      <input class="ab-seek" id="ab-seek" type="range" min="0" max="1000" value="0" step="1"
        aria-label="${esc(L(lang, '녹음 위치', 'Recording position'))}">
    </div>
    <button class="mini ab-drop" data-action="audio:drop" title="${esc(L(lang, '메모리에서 지우기', 'Erase from memory'))}">
      ${icon('trash', 'xs')} ${esc(L(lang, '원본 폐기', 'Discard'))}
    </button>
    <audio id="sg-audio" src="${state.audio.url}" preload="metadata"></audio>
  </div>`;
}

function analysisNotice(state, s) {
  const lang = state.lang;
  if (!s.analysis || !s.analysis.done) return '';
  const left = Math.ceil(((state.cooldownUntil || 0) - Date.now()) / 1000);
  if (!state.cooldownUntil || left <= 0) return '';
  return `<div class="cooldown-note" id="cooldown-note">
    <span class="cn-ic">${icon('clock', 'sm')}</span>
    <p>
      <b>${esc(L(lang, '무료 AI 한도에 걸렸어요', 'The free AI is rate-limited'))}</b>
      <span>${esc(L(lang, '이번 초안은 이 기기에서 만들었습니다. ', 'This draft was made on this device. '))}<b id="cd-left">${left}</b>${esc(L(lang, '초 뒤 다시 분석하면 AI 초안으로 바뀝니다.', 's until you can re-analyze for the AI draft.'))}</span>
    </p>
    <button class="btn ink" data-action="reanalyze" id="reanalyze-btn" disabled>
      ${icon('refresh', 'sm')} ${esc(L(lang, '다시 분석', 'Re-analyze'))}
    </button>
  </div>`;
}

/** 다음 단계로 넘어가는 한 개의 버튼 — 지금 어디로 가야 하는지 늘 한 곳에. */
function nextStepCta(state, s, mode, m) {
  const lang = state.lang;
  const orders = m.tabs.map((x) => x.id);
  if (state.tab === 'verbatim') {
    const nextId = orders.find((id) => id !== 'verbatim') || 'note';
    const title = (m.tabs.find((x) => x.id === nextId) || {}).title?.[lang] || '';
    return `<button class="btn ink cta-next" data-action="tab:${nextId}">
      ${esc(L(lang, `다음: ${title}`, `Next: ${title}`))}</button>`;
  }
  if (state.tab !== 'coach' && mode === 'counseling') {
    return `<button class="btn ink cta-next" data-action="modal:export">${esc(L(lang, '저장 · 내보내기', 'Save · export'))}</button>`;
  }
  return '';
}

/** 녹음 중 표시해 둔 ‘중요 순간’ — 시간을 눌러 그 지점으로 이동합니다. */
function marksBar(state, s) {
  const lang = state.lang;
  const marks = s.marks || [];
  if (!marks.length) return '';
  return `<div class="marks-bar">
    <span class="mb-k">${icon('bookmark', 'xs')} ${esc(L(lang, '중요 순간', 'Key moments'))} <b>${marks.length}</b></span>
    <div class="mb-list">
      ${marks.map((mk) => `<span class="mb-chip">
        <button data-action="mark:goto:${esc(mk.id)}" title="${esc(L(lang, '이 지점으로 이동', 'Jump to this point'))}">${esc(mk.label || `${String(Math.floor((mk.t || 0) / 60)).padStart(2, '0')}:${String(Math.floor((mk.t || 0) % 60)).padStart(2, '0')}`)}</button>
        <button class="mb-x" data-action="mark:del:${esc(mk.id)}" aria-label="${esc(L(lang, '표시 지우기', 'Remove mark'))}">${icon('x', 'xs')}</button>
      </span>`).join('')}
    </div>
  </div>`;
}

export function sessionView(state) {
  const lang = state.lang;
  const s = state.session;
  const mode = s.mode || state.mode;
  const m = modeConfig(mode);
  const st = speakerStats(s);
  const maskStats = state.maskStats || { total: 0, kinds: [] };
  const r = s.research || {};
  const xs = s.structured || {};
  const themes = (r.themes || []).length;
  const probes = (r.probes || []).length;
  const strCount = (xs.issues || []).filter((i) => i.kind === 'strength').length;
  const weakCount = (xs.issues || []).filter((i) => i.kind === 'weakness').length;
  const issues = (xs.issues || []).length;
  const timeline = (xs.timeline || []).length;
  const checklist = (xs.checklist || []).length;
  const questions = (xs.questions || []).length;
  const curric = (xs.curriculum || []).length;

  const metaFor = (id) => {
    if (id === 'verbatim') return `${s.turns.length} ${t(lang, 'sess.turns')}`;
    if (id === 'note') return String(state.noteFormat || 'soap').toUpperCase();
    if (id === 'concept') return t(lang, 'tabs.conceptMeta');
    if (id === 'coach') return t(lang, 'tabs.coachMeta');
    if (id === 'themes') return `${themes} ${L(lang, '테마', 'themes')}`;
    if (id === 'analysis') return L(lang, '범주 초안', 'Category draft');
    if (id === 'probes') return `${probes} ${L(lang, '질문', 'questions')}`;
    if (id === 'case') return `${issues} ${L(lang, '쟁점', 'issues')}`;
    if (id === 'evidence') return `${checklist} ${L(lang, '체크', 'items')}`;
    if (id === 'followup') return mode === 'hr' ? `${checklist} ${L(lang, '조치', 'actions')}` : `${questions} ${L(lang, '질문', 'questions')}`;
    if (id === 'timeline') return `${timeline} ${L(lang, '사실', 'facts')}`;
    if (id === 'statement') return L(lang, '조서 초안', 'Draft');
    if (id === 'diagnosis') return `${strCount} · ${weakCount}`;
    if (id === 'parents') return L(lang, '복사 전송', 'Copy');
    if (id === 'plan') return `${curric} ${L(lang, '주차', 'weeks')}`;
    return '';
  };
  const shortFor = (id) => ({ verbatim: L(lang, '축어록', 'Verbatim') }[id] || (m.tabs.find((x) => x.id === id) || {}).title?.[lang] || '');

  const roleStats = m.roleOrder
    .map((sp) => `${m.roles[sp].label[lang]} ${({ k: st.kRatio, c: st.cRatio, x: st.xRatio })[sp]}%`)
    .join(' · ');
  // 화자가 하나도 나뉘지 않은 녹음(받아쓰기만 한 경우)은 0%·0% 대신 그렇다고 적습니다.
  const noSpeakers = st.total > 0 && !st.k && !st.c;

  const showToolbar = !(mode === 'counseling' && state.tab === 'coach');
  const panel = state.tab === 'verbatim'
    ? verbatim(state)
    : mode === 'counseling'
      ? (state.tab === 'note' ? notePanel(state) : state.tab === 'coach' ? coachPanel(state) : conceptPanel(state))
      : mode === 'research'
        ? (state.tab === 'themes' ? researchSummary(state) : state.tab === 'analysis' ? researchAnalysis(state) : researchProbes(state))
        : structuredPanel(state, state.tab);

  return `
  <section class="work work-sess">
    <div class="sess-main">
    ${crisisBanner(state)}
    <div class="sess-head">
      <div class="sh-l">
        <div class="kicker">${esc(m.unit[lang])} ${s.sessionNo} · ${esc(formatDate(s.date, lang))} ${esc(s.time || '')}</div>
        ${clientBar(state)}
        <h1>${ed(state, 'client/label', s.client?.label || '', 'h1-ed')}</h1>
        <div class="meta">
          <span>${esc(s.client?.note || '')}</span>
          <span>${esc(s.durationLabel || '')}</span>
          <span>${esc(s.setting || '')}</span>
          <span>${esc(roleLabel(mode, lang, 'k'))}${s.counselor && s.counselor.replace(/[[\]]/g, '') !== roleLabel(mode, lang, 'k').replace(/[[\]]/g, '') ? ` ${esc(s.counselor)}` : ''}</span>
          <span>${st.total} ${esc(t(lang, 'sess.turns'))} · ${esc(noSpeakers ? L(lang, '화자 미분리', 'speakers unlabeled') : roleStats)}</span>
          ${analysisSource(state, s)}
        </div>
      </div>
      <div class="sh-r">
        <button class="btn" data-action="modal:pii">${icon('shield', 'sm')} ${esc(t(lang, 'nav.pii'))}</button>
        <button class="btn" data-action="modal:export">${icon('download', 'sm')} ${esc(t(lang, 'nav.export'))}${icon('chevron', 'xs')}</button>
      </div>
    </div>

    <div class="tabs" role="tablist">
      ${m.tabs.map((tab) => tabBtn(state, tab.id, tab.title[lang], metaFor(tab.id), shortFor(tab.id))).join('')}
    </div>

    ${marksBar(state, s)}
    ${continuityStrip(state)}
    ${securityBar(state)}
    ${analysisNotice(state, s)}
    ${state.audio && state.audio.sessionId === s.id && state.tab === 'verbatim' ? audioBar(state) : ''}

    ${showToolbar ? `<div class="toolbar">
      <div class="tb-group">
        <label class="sw" title="${esc(t(lang, 'toolbar.mask'))}">
          <input type="checkbox" data-action="mask" ${state.masked ? 'checked' : ''}>
          <span class="track"><span class="thumb"></span></span>
          <span class="sw-txt">${esc(t(lang, 'toolbar.mask'))}</span>
        </label>
        <span class="stat ${state.masked ? 'ok' : 'warn'}" data-stat>
          ${icon(state.masked ? 'shield' : 'eye', 'xs')}
          ${state.masked
            ? `${esc(t(lang, 'toolbar.masked'))} <b>${maskStats.total}</b> · ${maskStats.kinds.length}${esc(t(lang, 'toolbar.kinds'))}`
            : esc(t(lang, 'toolbar.revealed'))}
        </span>
        <button class="mini" data-action="modal:audit">${esc(t(lang, 'toolbar.audit'))}</button>
      </div>
      ${state.tab === 'verbatim'
        ? `<div class="tb-group">
            <label class="sw sm" title="${esc(t(lang, 'toolbar.numberingHint'))}">
              <input type="checkbox" data-action="numbering" ${state.numbering ? 'checked' : ''}>
              <span class="track"><span class="thumb"></span></span>
              <span class="sw-txt">${esc(t(lang, 'toolbar.numbering'))}</span>
            </label>
            <div class="seg" role="group" aria-label="${esc(t(lang, 'toolbar.filter'))}">
              ${['all'].concat(m.roleOrder).map((v) => `<button class="${state.filter === v ? 'on' : ''}" data-action="filter:${v}">${esc(v === 'all' ? t(lang, 'toolbar.all') : m.roles[v].label[lang])}</button>`).join('')}
            </div>
            <button class="ibtn" data-action="swap:all" title="${esc(t(lang, 'toolbar.swapAll'))}" aria-label="${esc(t(lang, 'toolbar.swapAll'))}">${icon('swap')}</button>
          </div>`
        : ''}
    </div>` : ''}

    <div class="sheet-wrap">${panel}</div>

    <div class="sheet-foot">
      <span class="foot-note">${icon('info', 'xs')} ${esc(t(lang, 'doc.aiNote'))}</span>
      <div class="foot-btns">
        ${state.tab === 'coach' ? '' : `<button class="mini" data-action="reanalyze" title="${esc(L(lang, '축어록을 고친 뒤 초안을 다시 만듭니다', 'Re-draft the note after you edit the transcript'))}">${icon('refresh', 'xs')} ${esc(t(lang, 'toolbar.reanalyze'))}</button>`}
        <button class="mini" data-action="copy">${icon('copy', 'xs')} ${esc(t(lang, 'exp.copy'))}</button>
        <button class="mini" data-action="modal:export">${icon('print', 'xs')} ${esc(t(lang, 'exp.print'))}</button>
        ${nextStepCta(state, s, mode, m)}
      </div>
    </div>
    </div>

    ${sessionSide(state)}
  </section>`;
}

/* ── 이전 회기 맥락 (v0.9.23) ───────────────────────────────
   한 줄만 보여 주고, 자세히는 누르면 열리는 화면에 둡니다(글자 다이어트 기준). */
function continuityStrip(state) {
  const ctx = state.continuity;
  const lang = state.lang;
  if (!ctx || !ctx.has) return '';
  const parts = [];
  if (ctx.repeated.length) parts.push(ctx.repeated.slice(0, 2).join(' · '));
  const flow = ctx.emotionFlow.map((f) => `${f.label} ${f.points.map((p) => p.value).join('→')}`).join(' · ');
  if (flow) parts.push(flow);
  if (!parts.length && ctx.tasks.length) parts.push(L(lang, '지난 과제 이어짐', 'Last task carried over'));
  return `<button class="cont-bar" data-action="continuity:open">
    <span class="cont-ic">${icon('clock', 'sm')}</span>
    <span class="cont-tx">
      <b>${esc(L(lang, `이전 ${ctx.prev.length}회기에서 이어집니다`, `Continues from ${ctx.prev.length} earlier session${ctx.prev.length > 1 ? 's' : ''}`))}</b>
      <span>${esc(parts.join(' · ') || L(lang, '지난 회기 기록 보기', 'See earlier sessions'))}</span>
    </span>
    ${icon('chevron', 'xs')}
  </button>`;
}

const tabBtn = (state, id, label, meta, short) => `
  <button class="tab ${state.tab === id ? 'on' : ''}" role="tab" aria-selected="${state.tab === id}" data-action="tab:${id}">
    <span class="tab-label"><span class="tab-long">${esc(label)}</span>${short ? `<span class="tab-short">${esc(short)}</span>` : ''}</span><em>${esc(meta)}</em>
  </button>`;

/* ── 축어록 ──────────────────────────────────────────────── */

function verbatim(state) {
  const lang = state.lang;
  const s = state.session;
  const mode = s.mode || state.mode;
  const m = modeConfig(mode);
  const num = state.numbering ? buildNumbering(s, lang) : null;
  const turns = s.turns.filter((x) => state.filter === 'all' || x.sp === state.filter);
  const used = [...new Set(s.turns.filter((x) => x.tech).map((x) => x.tech))];
  const codes = [...new Set(s.turns.flatMap((x) => x.codes || []))];
  const kicker = mode === 'research'
    ? L(lang, 'IRB 비식별 · 개방 코딩 축어록', 'IRB de-identified verbatim · open codes')
    : mode === 'legal'
      ? L(lang, '상담 축어록 · 비식별', 'Consultation verbatim · de-identified')
      : mode === 'hr'
        ? L(lang, '면담 축어록 · 비식별', 'Meeting verbatim · de-identified')
        : mode === 'edu'
          ? L(lang, '상담 축어록 · 비식별', 'Consultation verbatim · de-identified')
          : L(lang, '수퍼비전 제출용 축어록', 'Verbatim — for supervision');

  const rows = turns
    .map((turn) => {
      const sp = speakerKey(turn.sp);
      return `
      <li class="turn ${sp}" data-turn="${esc(turn.id)}" data-row="turns/${esc(turn.id)}">
        <span class="tt">${esc(turn.t)}</span>
        <div class="tb">
          <div class="tw">
            ${num ? `<span class="num">${esc(num[turn.id] || '')}</span>` : ''}
            <button class="sp ${sp}" data-action="swap:${esc(turn.id)}" title="${esc(t(lang, 'toolbar.swapOne'))}">
              ${esc(speakerTag(mode, lang, sp, s))}${icon('swap', 'xs')}
            </button>
            ${turn.tech ? `<span class="tag" title="${esc(turn.tech)}">${esc(turn.tech)}</span>` : ''}
            ${(turn.codes || []).map((c) => `<span class="code" title="${esc(L(lang, '개방 코딩', 'Open code'))}">${esc(c)}</span>`).join('')}
            ${turn.emo ? `<span class="emo">${esc(turn.emo)}</span>` : ''}
            <span class="turn-tools">
              ${rowEditBtn(state, `turns/${turn.id}/text`)}
              ${delBtn(lang, `turns/${turn.id}`)}
            </span>
          </div>
          ${ed(state, `turns/${turn.id}/text`, turn.text, 'turn-txt', { pencil: false })}
        </div>
      </li>`;
    })
    .join('');

  return `
  <article class="sheet" id="doc-verbatim">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(kicker)}</div>
        <h2>${esc(s.client?.label || '')} · ${esc(m.unit[lang])} ${s.sessionNo}</h2>
      </div>
      <div class="doc-side">
        <span>${esc(s.durationLabel || '')}</span>
        <span>${s.turns.length} ${esc(t(lang, 'sess.turns'))}</span>
        <span>${codes.length ? `${codes.length} ${esc(L(lang, '코드', 'codes'))}` : `${used.length} ${esc(L(lang, '기법', 'techniques'))}`}</span>
      </div>
    </header>
    <p class="doc-hint" hidden></p>
    <ol class="turns">${rows}</ol>
    <div class="doc-end">— ${esc(L(lang, '축어록 끝', 'end of transcript'))} —</div>
  </article>`;
}

/* ── 일지 ────────────────────────────────────────────────── */

function listBlock(state, lang, key, items, path) {
  const rows = (items || [])
    .map(
      (it) => `<li class="it">
        ${ed(state, `${path}/${it.id}/text`, it.text || '', 'it-txt')}
        ${delBtn(lang, `${path}/${it.id}`)}
      </li>`
    )
    .join('');
  return `<ul class="items">${rows}</ul>${addBtn(lang, path)}`;
}

function notePanel(state) {
  const lang = state.lang;
  const s = state.session;
  const n = s.note || {};
  const formats = availableFormats(s.lang || lang);
  const fmt = state.noteFormat || 'soap';

  const fmtPicker =
    formats.length > 1
      ? `<div class="fmt">
          <span class="lbl">${esc(t(lang, 'fmt.label'))}</span>
          <div class="seg">
            ${formats.map((f) => `<button class="${fmt === f ? 'on' : ''}" data-action="fmt:${f}" title="${esc(t(lang, 'fmt.' + f + 'Full'))}">${esc(t(lang, 'fmt.' + f))}</button>`).join('')}
          </div>
        </div>`
      : `<span class="fmt-note" title="${esc(t(lang, 'fmt.' + fmt + 'Full'))}">${esc(t(lang, 'fmt.' + fmt))}</span>`;

  const sections = formatSections(fmt)
    .map((sec) => {
      if (sec.special === 'interventions') {
        const rows = (n.interventions || [])
          .map(
            (i) => `<li class="iv" data-row="note/interventions/${i.id}">
              ${ed(state, `note/interventions/${i.id}/t`, i.t || '', 'iv-t', { pencil: false })}
              ${ed(state, `note/interventions/${i.id}/name`, i.name || '', 'iv-name', { pencil: false })}
              ${ed(state, `note/interventions/${i.id}/note`, i.note || '', 'iv-note', { pencil: false })}
              ${rowEditBtn(state, `note/interventions/${i.id}/note`)}
              ${delBtn(lang, `note/interventions/${i.id}`)}
            </li>`
          )
          .join('');
        return `<section class="dsec">
          <h3>${esc(t(lang, sec.title))}</h3>
          <ul class="ivs">${rows}</ul>
          ${addBtn(lang, 'note/interventions')}
        </section>`;
      }
      const groups = (sec.groups || [])
        .map((g) => {
          const items = n[g.key] || [];
          if (!items.length && g.sub) return '';
          return `${g.sub ? `<div class="sub">${esc(t(lang, g.sub))}</div>` : ''}${listBlock(state, lang, g.key, items, `note/${g.key}`)}`;
        })
        .join('');
      return `<section class="dsec"><h3>${esc(t(lang, sec.title))}</h3>${groups}</section>`;
    })
    .join('');

  const emotions = (n.emotions || [])
    .map(
      (e) => `<li class="er" data-row="note/emotions/${e.id}">
        ${ed(state, `note/emotions/${e.id}/label`, e.label || '', 'er-l', { pencil: false })}
        <span class="er-bar"><i style="width:${Math.max(0, Math.min(10, Number(e.intensity) || 0)) * 10}%"></i></span>
        ${ed(state, `note/emotions/${e.id}/intensity`, String(e.intensity || ''), 'er-n', { pencil: false })}
        ${ed(state, `note/emotions/${e.id}/note`, e.note || '', 'er-note', { pencil: false })}
        ${rowEditBtn(state, `note/emotions/${e.id}/note`)}
        ${delBtn(lang, `note/emotions/${e.id}`)}
      </li>`
    )
    .join('');

  const next = (n.next || [])
    .map(
      (x, i) => `<li class="nx">${i + 1}${ed(state, `note/next/${x.id}/text`, x.text || '', 'nx-t')}${delBtn(lang, `note/next/${x.id}`)}</li>`
    )
    .join('');

  const pending = state.pendingAnalysis && !n.headline;
  return `
  <article class="sheet" id="doc-note">
    ${pending ? `<div class="pending">
      <span>${icon('info', 'sm')} ${esc(L(lang, '아직 분석하지 않았습니다. 전송 전 점검에서 마스킹을 확인하고 일지·개념화를 만들 수 있습니다.', 'Not analyzed yet. Check the redaction in the audit, then generate the note and conceptualization.'))}</span>
      <button class="btn ink" data-action="modal:audit">${esc(t(lang, 'audit.send'))}</button>
    </div>` : ''}
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '회기 상담일지', 'Progress note'))} · ${esc(t(lang, 'fmt.' + fmt))}</div>
        ${ed(state, 'note/headline', n.headline || '', 'doc-h2')}
        <div class="doc-meta">${esc(s.client?.label || '')} · ${esc(formatDate(s.date, lang))} · ${esc(s.durationLabel || '')} · ${esc(t(lang, 'sess.counselor'))}${s.counselor && s.counselor !== t(lang, 'sess.counselor') ? ` ${esc(s.counselor)}` : ''}</div>
      </div>
      ${fmtPicker}
    </header>

    <section class="dsec">
      <h3>${esc(t(lang, 'note.chief'))}</h3>
      ${ed(state, 'note/chief', n.chief || '', 'p')}
    </section>

    <section class="dsec">
      <h3>${esc(t(lang, 'note.focus'))}</h3>
      ${ed(state, 'note/focus', n.focus || '', 'p')}
    </section>

    ${sections}

    <section class="dsec">
      <h3>${esc(t(lang, 'note.emotions'))} <em>${esc(t(lang, 'note.intensity'))}</em></h3>
      <ul class="ers">${emotions}</ul>
      ${addBtn(lang, 'note/emotions')}
    </section>

    ${fmt === 'birp' ? '' : `<section class="dsec">
      <h3>${esc(t(lang, 'note.interventions'))}</h3>
      <ul class="ivs">${(n.interventions || [])
        .map(
          (i) => `<li class="iv" data-row="note/interventions/${i.id}">
            ${ed(state, `note/interventions/${i.id}/t`, i.t || '', 'iv-t', { pencil: false })}
            ${ed(state, `note/interventions/${i.id}/name`, i.name || '', 'iv-name', { pencil: false })}
            ${ed(state, `note/interventions/${i.id}/note`, i.note || '', 'iv-note', { pencil: false })}
            ${rowEditBtn(state, `note/interventions/${i.id}/note`)}
            ${delBtn(lang, `note/interventions/${i.id}`)}
          </li>`
        )
        .join('')}</ul>
    </section>`}

    <section class="dsec risk">
      <h3>${icon('shield', 'xs')} ${esc(t(lang, 'note.risk'))}</h3>
      ${ed(state, 'note/risk', n.risk || '', 'p')}
    </section>

    <section class="dsec">
      <h3>${esc(t(lang, 'note.next'))}</h3>
      <ol class="nxs">${next}</ol>
      ${addBtn(lang, 'note/next')}
    </section>

    <p class="doc-foot">${ed(state, 'note/consentNote', n.consentNote || '', 'p')}</p>
  </article>`;
}

/* ── 사례개념화 ──────────────────────────────────────────── */

function conceptPanel(state) {
  const lang = state.lang;
  const c = state.session.concept || { sections: [], questions: [] };

  const sections = (c.sections || [])
    .map(
      (sec) => `<section class="dsec">
        <h3>
          ${ed(state, `concept/sections/${sec.id}/title`, sec.title || '', 'h3-ed')}
          ${sec.hypothesis ? `<span class="tag hypo">${esc(t(lang, 'concept.hypothesis'))}</span>` : ''}
          ${sec.caution ? `<span class="tag caution">${esc(t(lang, 'concept.caution'))}</span>` : ''}
        </h3>
        ${listBlock(state, lang, 'items', sec.items, `concept/sections/${sec.id}/items`)}
      </section>`
    )
    .join('');

  const qs = (c.questions || [])
    .map((q, i) => `<li class="q">${i + 1}${ed(state, `concept/questions/${q.id}/text`, q.text || '', 'q-t')}${delBtn(lang, `concept/questions/${q.id}`)}</li>`)
    .join('');

  return `
  <article class="sheet" id="doc-concept">
    <header class="doc-head">
      <div>
        <div class="doc-kicker">${esc(L(lang, '수퍼비전용 사례개념화', 'Case conceptualization'))}</div>
        ${ed(state, 'concept/headline', c.headline || '', 'doc-h2')}
        <div class="doc-meta">${esc(state.session.client?.label || '')} · ${esc(t(lang, 'sess.no'))} ${state.session.sessionNo}</div>
      </div>
      <span class="tag draft">${esc(t(lang, 'concept.draft'))}</span>
    </header>
    ${sections}
    <section class="dsec sup">
      <h3>${esc(t(lang, 'concept.questions'))}</h3>
      <ol class="qs">${qs}</ol>
      ${addBtn(lang, 'concept/questions')}
    </section>
  </article>`;
}

/* ── 인쇄용 전체 문서 (화면에서는 숨김) ─────────────────── */

export function printRoot(state) {
  const s = state.session;
  if (!s) return '';
  const mode = s.mode || state.mode;
  // 수퍼비전 제출 양식·풀패키지 — 인쇄 미리보기에서 그 장만 인쇄합니다.
  if (state.supDoc === 'pkg') {
    const lang = state.lang;
    const numbering = buildNumbering(s, lang);
    return `<div id="printroot">${supervisionPackageSheets(state, numbering, (sp) => speakerTag(mode, lang, sp, s))}</div>`;
  }
  if (state.supDoc === 'sup') {
    const lang = state.lang;
    const numbering = buildNumbering(s, lang);
    const sheet = supervisionSheet(state, numbering, (sp) => speakerTag(mode, lang, sp, s));
    return `<div id="printroot">${sheet}</div>`;
  }
  if (mode === 'research') return researchPrint(state);
  if (mode !== 'counseling') return structuredPrint(state);
  const lang = state.lang;
  const n = s.note || {};
  const c = s.concept || { sections: [], questions: [] };
  const fmt = state.noteFormat || 'soap';
  const num = state.numbering ? buildNumbering(s, lang) : null;
  const plain = (text) => esc(state.masker ? state.masker.maskText(text) : text);

  const turns = s.turns
    .map(
      (x) => `<div class="pt ${speakerKey(x.sp)}">
        <div class="pt-h">${num ? `<span class="pn">${esc(num[x.id] || '')}</span>` : ''}<span class="ptm">${esc(x.t)}</span> ${esc(speakerTag(mode, lang, x.sp, s))}${x.tech ? ` · ${esc(x.tech)}` : ''}</div>
        <div class="pt-b">${plain(x.text)}</div>
      </div>`
    )
    .join('');

  const sections = formatSections(fmt)
    .map((sec) => {
      if (sec.special === 'interventions') {
        return `<h4>${esc(t(lang, sec.title))}</h4><ul>${(n.interventions || []).map((i) => `<li>${plain(`${i.t || ''} ${i.name || ''} — ${i.note || ''}`)}</li>`).join('')}</ul>`;
      }
      return `<h4>${esc(t(lang, sec.title))}</h4>` +
        (sec.groups || [])
          .map((g) => `${g.sub ? `<p class="psub">${esc(t(lang, g.sub))}</p>` : ''}<ul>${(n[g.key] || []).map((i) => `<li>${plain(i.text || '')}</li>`).join('')}</ul>`)
          .join('');
    })
    .join('');

  return `
  <div id="printroot">
    <section class="pdoc">
      <div class="p-head">
        <div class="p-brand">${esc(t(lang, 'app.brand'))} · ${esc(t(lang, 'app.brandSub'))}</div>
        <h2>${esc(s.client?.label || '')} · ${esc(t(lang, 'sess.no'))} ${s.sessionNo}</h2>
        <div class="p-meta">${esc(formatDate(s.date, lang))} ${esc(s.time || '')} · ${esc(s.durationLabel || '')} · ${esc(s.setting || '')} · ${esc(t(lang, 'sess.counselor'))}${s.counselor && s.counselor !== t(lang, 'sess.counselor') ? ` ${esc(s.counselor)}` : ''}</div>
      </div>
      <h3>${esc(t(lang, 'tabs.verbatim'))}</h3>
      ${turns}
    </section>
    <section class="pdoc">
      <div class="p-head">
        <h2>${esc(t(lang, 'tabs.note'))} · ${esc(t(lang, 'fmt.' + fmt))}</h2>
        <div class="p-meta">${esc(s.client?.label || '')} · ${esc(formatDate(s.date, lang))}</div>
      </div>
      ${n.headline ? `<p class="p-hl">${plain(n.headline)}</p>` : ''}
      <h4>${esc(t(lang, 'note.chief'))}</h4><p>${plain(n.chief || '')}</p>
      <h4>${esc(t(lang, 'note.focus'))}</h4><p>${plain(n.focus || '')}</p>
      ${sections}
      <h4>${esc(t(lang, 'note.emotions'))}</h4>
      <ul>${(n.emotions || []).map((e) => `<li>${plain(`${e.label} ${e.intensity}/10 — ${e.note || ''}`)}</li>`).join('')}</ul>
      <h4>${esc(t(lang, 'note.risk'))}</h4><p>${plain(n.risk || '')}</p>
      <h4>${esc(t(lang, 'note.next'))}</h4>
      <ol>${(n.next || []).map((x) => `<li>${plain(x.text || '')}</li>`).join('')}</ol>
      <p class="p-foot">${plain(n.consentNote || '')}</p>
    </section>
    <section class="pdoc">
      <div class="p-head">
        <h2>${esc(t(lang, 'tabs.concept'))}</h2>
        <div class="p-meta">${esc(s.client?.label || '')} · ${esc(t(lang, 'sess.no'))} ${s.sessionNo}</div>
      </div>
      ${c.headline ? `<p class="p-hl">${plain(c.headline)}</p>` : ''}
      ${(c.sections || [])
        .map(
          (sec) => `<h4>${plain(sec.title)}</h4><ul>${(sec.items || []).map((i) => `<li>${plain(i.text || '')}</li>`).join('')}</ul>`
        )
        .join('')}
      <h4>${esc(t(lang, 'concept.questions'))}</h4>
      <ol>${(c.questions || []).map((q) => `<li>${plain(q.text || '')}</li>`).join('')}</ol>
    </section>
    <p class="p-note">${esc(t(lang, 'doc.aiNote'))} · ${esc(t(lang, 'doc.redacted'))}</p>
  </div>`;
}

/* 문서 보기 (A4 모달용) — printRoot 와 같은 내용을 화면에 A4 비율로 */
export function documentView(state) {
  if (state.docview === 'sup' || state.docview === 'pkg') {
    const s = state.session;
    const mode = (s && s.mode) || state.mode;
    const numbering = buildNumbering(s, state.lang);
    const role = (sp) => speakerTag(mode, state.lang, sp, s);
    const inner = state.docview === 'pkg'
      ? supervisionPackageSheets(state, numbering, role)
      : supervisionSheet(state, numbering, role);
    return `<div class="a4">${inner}</div>`;
  }
  return `<div class="a4">${printRoot(state).replace('id="printroot"', 'id="docview"')}</div>`;
}
