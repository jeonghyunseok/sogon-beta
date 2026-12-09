/**
 * i18n — 한국어 / 영어 문자열
 * 키 → { ko, en }. 화면 코드는 t(lang, 'key') 로만 문자열을 읽습니다.
 * 새 키를 추가하면 scripts/check-keys.py 로 누락을 검사하세요.
 */

export const STR = {
  'app.brand': { ko: '소곤', en: 'Sogon' },
  'app.brandSub': { ko: '상담 기록 워크스페이스', en: 'Session notes for counselors' },
  'app.tagline': {
    ko: '개인정보를 먼저 가리고, 수퍼비전 형식으로 정리해요.',
    en: 'Redact first, then write the note in the format your supervisor expects.',
  },

  'nav.new': { ko: '새 회기', en: 'New session' },
  'nav.sessions': { ko: '회기', en: 'Sessions' },
  'nav.tools': { ko: '도구', en: 'Tools' },
  'nav.settings': { ko: '설정', en: 'Settings' },
  'nav.pricing': { ko: '요금제', en: 'Plans' },
  'nav.security': { ko: '보안', en: 'Security' },
  'nav.pii': { ko: '비식별화 사전', en: 'Redaction list' },
  'nav.export': { ko: '내보내기', en: 'Export' },
  'nav.samples': { ko: '샘플 기록', en: 'Sample sessions' },
  'nav.lock': { ko: '화면 잠금', en: 'Lock screen' },
  'nav.more': { ko: '더보기', en: 'More' },

  'mode.demo': { ko: '샘플 모드', en: 'Sample mode' },
  'mode.live': { ko: 'API 연결됨', en: 'API connected' },
  'mode.instant': { ko: '로그인 없이 · 0원', en: 'No login · ₩0' },
  'mode.instantHint': {
    ko: '회원가입·로그인·API 키 없이 바로 시작합니다. 음성은 이 기기에서 전사하고, 분석에는 개인정보를 가린 글만 무료 AI로 보냅니다(막히면 이 기기에서 초안).',
    en: 'Start with no sign-up, no login and no API key. Audio is transcribed on this device; only redacted text goes to the free AI for analysis (drafted on-device if it is unreachable).',
  },
  'keyless.line': {
    ko: '녹음하면 바로 받아쓰고, API 키 없이 일지·개념화·기법 제안까지 정리됩니다.',
    en: 'Record and it is transcribed on the spot — the note, formulation and technique suggestions need no API key.',
  },
  'keyless.mini': {
    ko: '이 화면에서는 마이크가 막혀 있어요. 폰 브라우저에서 열면 바로 녹음되고, 여기서는 파일·텍스트로도 일지까지 정리됩니다.',
    en: 'This in-app screen cannot use the microphone. Open it in your phone browser to record — files and text still give you the full note here.',
  },
  'keyless.miniAction': {
    ko: '브라우저에서 열기',
    en: 'Open in browser',
  },
  'mode.local': { ko: '이 기기에서만', en: 'On this device' },
  'mode.demoHint': {
    ko: 'API 키를 넣지 않아도 샘플로 전체 흐름을 확인할 수 있습니다.',
    en: 'No API key needed — run a full sample session to see the workflow.',
  },

  'common.close': { ko: '닫기', en: 'Close' },
  'common.cancel': { ko: '취소', en: 'Cancel' },
  'common.save': { ko: '저장', en: 'Save' },
  'common.add': { ko: '추가', en: 'Add' },
  'common.delete': { ko: '삭제', en: 'Delete' },
  'common.copy': { ko: '복사', en: 'Copy' },
  'common.copied': { ko: '복사했습니다', en: 'Copied' },
  'common.minutes': { ko: '분', en: 'min' },
  'common.seconds': { ko: '초', en: 's' },
  'common.optional': { ko: '선택', en: 'optional' },
  'common.off': { ko: '끔', en: 'Off' },
  'common.on': { ko: '켬', en: 'On' },
  'common.items': { ko: '개', en: '' },

  'wb.title': { ko: '새 회기', en: 'New session' },
  'wb.subtitle': {
    ko: '파일을 올리거나, 바로 녹음하거나, 이미 있는 축어록을 붙여넣으세요. 변환된 기록은 이 탭 안에만 남습니다.',
    en: 'Upload a file, record right here, or paste a transcript you already have. The record stays inside this tab.',
  },
  'wb.input': { ko: '녹음 가져오기', en: 'Add a recording' },
  'wb.tab.file': { ko: '파일', en: 'File' },
  'wb.tab.mic': { ko: '마이크 녹음', en: 'Record' },
  'wb.tab.sample': { ko: '샘플', en: 'Sample' },
  'wb.drop.title': { ko: '녹음 파일을 여기에 놓으세요', en: 'Drop the session audio here' },
  'wb.drop.hint': { ko: 'mp3 · m4a · wav · webm · 이 기기에서 전사', en: 'mp3 · m4a · wav · webm · transcribed on this device' },
  'wb.choose': { ko: '파일 선택', en: 'Choose file' },
  'wb.mic.title': { ko: '마이크로 바로 녹음', en: 'Record with the microphone' },
  'wb.mic.hint': { ko: '녹음은 메모리에만 있고, 전사가 끝나면 즉시 버립니다.', en: 'Audio stays in memory and is discarded the moment transcription ends.' },
  'wb.mic.start': { ko: '녹음 시작', en: 'Start recording' },
  'wb.mic.stop': { ko: '녹음 끝내기', en: 'Stop' },
  'wb.mic.recording': { ko: '녹음 중', en: 'Recording' },
  'wb.mic.denied': {
    ko: '마이크가 막혀 있어요. 브라우저 주소창의 자물쇠에서 마이크를 허용하면 바로 녹음됩니다. 지금은 파일을 올리거나 ‘텍스트’ 탭에 축어록을 붙여넣어도 일지까지 정리됩니다.',
    en: 'The microphone is blocked. Allow it from the lock icon in the address bar to record. Meanwhile, a file or a pasted transcript still gives you the full note.',
  },
  'wb.mic.unsupported': {
    ko: '이 화면에는 녹음 기능이 없어요. 파일을 올리거나 ‘텍스트’ 탭에 축어록을 붙여넣으면 일지까지 정리됩니다.',
    en: 'This screen cannot record. Upload a file or paste a transcript and the note is drafted all the same.',
  },
  'wb.mic.blockedTitle': { ko: '여기서는 마이크를 쓸 수 없어요', en: 'The microphone is not available here' },
  'wb.mic.blockedMini': {
    ko: '앱 안 화면은 마이크가 막혀 있습니다. 폰의 브라우저에서 소곤을 열면 바로 녹음되고 받아쓰기까지 됩니다.',
    en: 'In-app screens block the microphone. Open Sogon in your phone browser and recording works right away, with live dictation.',
  },
  'wb.mic.blockedBrowser': {
    ko: '브라우저가 마이크를 막고 있습니다. 주소창의 자물쇠 › 마이크 › 허용으로 바꾸면 바로 녹음됩니다.',
    en: 'The browser is blocking the microphone. Allow it under the lock icon › Microphone, and recording starts right away.',
  },
  'wb.mic.blockedThen': {
    ko: '녹음 없이도 됩니다 — 아래 두 가지는 API 키 없이 그대로 동작해요.',
    en: 'You do not need the microphone — both options below work with no API key.',
  },
  'wb.mic.ready': { ko: '녹음이 끝났습니다. 전사합니다.', en: 'Recording finished. Transcribing.' },
  'wb.sample.title': { ko: '샘플 회기 불러오기', en: 'Load a sample session' },
  'wb.sample.hint': { ko: '실제 상담이 아닌 시연용 시나리오입니다.', en: 'Demo scenarios — not real client material.' },
  'wb.sample.open': { ko: '열기', en: 'Open' },
  'wb.sample.demoNote': { ko: '샘플 · 실제 변환 아님', en: 'Sample · not a live transcription' },
  'wb.sample.session': { ko: '회기', en: 'Session' },
  'wb.consent.label': {
    ko: '내담자에게 녹음과 기록 정리에 대한 동의를 받았어요.',
    en: 'The client has consented to recording and note preparation.',
  },
  'wb.consent.strong': { ko: '동의 없는 녹음은 처리되지 않습니다.', en: 'Recordings without consent are not processed.' },
  'wb.consent.copy': { ko: '동의 안내문 복사', en: 'Copy consent script' },
  'wb.empty.title': { ko: '기록이 여기에 만들어집니다', en: 'Your note appears here' },
  'wb.empty.body': {
    ko: '왼쪽에서 녹음을 넣으면 이 자리에 축어록이 열리고, 일지와 사례개념화가 함께 정리됩니다.',
    en: 'Add a recording on the left. The verbatim opens here, with the progress note and conceptualization beside it.',
  },
  'wb.empty.f1': { ko: '축어록 — 화자 · 시간 · 개입기법', en: 'Verbatim — speaker, timestamp, technique' },
  'wb.empty.f2': { ko: '상담일지 — SOAP · 정서 · 위험 신호 점검', en: 'Progress note — SOAP · affect · risk check' },
  'wb.empty.f3': { ko: '사례개념화 — 가설과 수퍼비전 질문', en: 'Conceptualization — hypotheses and supervision questions' },
  'wb.empty.hint': { ko: '로그인 없이 바로 시작할 수 있어요. 샘플로 전체 흐름을 먼저 볼 수도 있습니다.', en: 'You can start with no login at all — or open a sample to see the whole flow first.' },

  'sess.no': { ko: '회기', en: 'Session' },
  'sess.date': { ko: '일시', en: 'Date' },
  'sess.client': { ko: '내담자', en: 'Client' },
  'sess.counselor': { ko: '상담자', en: 'Clinician' },
  'sess.setting': { ko: '형식', en: 'Modality' },
  'sess.duration': { ko: '길이', en: 'Length' },
  'sess.turns': { ko: '발화', en: 'turns' },
  'sess.summary': { ko: '한 줄 요약', en: 'Summary' },

  'tabs.verbatim': { ko: '축어록', en: 'Verbatim' },
  'tabs.note': { ko: '상담일지', en: 'Note' },
  'tabs.concept': { ko: '사례개념화', en: 'Concept' },
  'tabs.verbatimMeta': { ko: '수퍼비전 제출용', en: 'For supervision' },
  'tabs.noteMeta': { ko: 'SOAP', en: 'SOAP' },
  'tabs.conceptMeta': { ko: '초안', en: 'Draft' },
  'tabs.coach': { ko: '기법 제안', en: 'Techniques' },
  'tabs.coachMeta': { ko: '다음 회기', en: 'Next session' },
  'fs.label': { ko: '글자 크기', en: 'Text size' },
  'fs.normal': { ko: '보통 16px', en: 'M · 16px' },
  'fs.large': { ko: '크게 18px', en: 'L · 18px' },
  'fs.xl': { ko: '아주 크게 20px', en: 'XL · 20px' },

  'fmt.label': { ko: '일지 형식', en: 'Note format' },
  'fmt.soap': { ko: 'SOAP', en: 'SOAP' },
  'fmt.dap': { ko: 'DAP', en: 'DAP' },
  'fmt.birp': { ko: 'BIRP', en: 'BIRP' },
  'fmt.soapFull': { ko: 'Subjective · Objective · Assessment · Plan', en: 'Subjective · Objective · Assessment · Plan' },
  'fmt.dapFull': { ko: 'Data · Assessment · Plan', en: 'Data · Assessment · Plan' },
  'fmt.birpFull': { ko: 'Behavior · Intervention · Response · Plan', en: 'Behavior · Intervention · Response · Plan' },

  'note.s': { ko: 'S · 주관적 보고', en: 'S · Subjective' },
  'note.o': { ko: 'O · 관찰', en: 'O · Objective' },
  'note.a': { ko: 'A · 평가 · 가설', en: 'A · Assessment' },
  'note.p': { ko: 'P · 계획', en: 'P · Plan' },
  'note.data': { ko: 'D · Data', en: 'D · Data' },
  'note.behavior': { ko: 'B · Behavior', en: 'B · Behavior' },
  'note.intervention': { ko: 'I · Intervention', en: 'I · Intervention' },
  'note.response': { ko: 'R · Response', en: 'R · Response' },
  'note.sub.reported': { ko: '내담자 보고', en: 'Client reported' },
  'note.sub.observed': { ko: '상담자 관찰', en: 'Clinician observed' },
  'note.chief': { ko: '주호소', en: 'Presenting concern' },
  'note.focus': { ko: '회기 주제', en: 'Session focus' },
  'note.headline': { ko: '회기 제목', en: 'Session headline' },
  'note.emotions': { ko: '핵심 정서', en: 'Affect' },
  'note.intensity': { ko: '강도 /10', en: 'Intensity /10' },
  'note.interventions': { ko: '상담자 개입', en: 'Interventions' },
  'note.risk': { ko: '위험 신호 점검', en: 'Risk check' },
  'note.next': { ko: '다음 회기 계획', en: 'Plan for next session' },
  'note.consentNote': { ko: '동의 · 활용 범위', en: 'Consent and use' },
  'note.empty': { ko: '아직 내용이 없습니다.', en: 'Nothing here yet.' },

  'concept.questions': { ko: '수퍼비전에서 확인하고 싶은 질문', en: 'Questions for supervision' },
  'concept.hypothesis': { ko: '가설', en: 'Hypothesis' },
  'concept.caution': { ko: '진단 아님', en: 'Not a diagnosis' },
  'concept.draft': { ko: '초안', en: 'Draft' },

  'toolbar.mask': { ko: '비식별화', en: 'Redaction' },
  'toolbar.masked': { ko: '가린 항목', en: 'Redacted' },
  'toolbar.kinds': { ko: '종', en: 'types' },
  'toolbar.revealed': { ko: '원문 노출 중', en: 'Showing raw text' },
  'toolbar.audit': { ko: '점검', en: 'Audit' },
  'toolbar.reanalyze': { ko: '다시 분석', en: 'Re-analyze' },
  'toolbar.numbering': { ko: '수련용 순번', en: 'Numbering' },
  'toolbar.numberingHint': {
    ko: '축어록에 상1 · 내1 순번을 붙입니다.',
    en: 'Adds C1 / Cl1 sequence numbers to the verbatim.',
  },
  'toolbar.filter': { ko: '화자', en: 'Speaker' },
  'toolbar.all': { ko: '전체', en: 'All' },
  'toolbar.k': { ko: '상담자', en: 'Clinician' },
  'toolbar.c': { ko: '내담자', en: 'Client' },
  'toolbar.swapAll': { ko: '화자 전체 뒤집기', en: 'Swap all speakers' },
  'toolbar.swapAllQ': {
    ko: '상담자와 내담자 발화를 전부 반대로 바꿉니다. 계속할까요?',
    en: 'Swap the clinician and client labels on every turn?',
  },
  'toolbar.editHint': { ko: '문장을 누르면 바로 고칠 수 있습니다.', en: 'Tap any line to edit it in place.' },
  'toolbar.swapOne': { ko: '화자 바꾸기', en: 'Swap speaker' },
  'toolbar.stats': { ko: '상담자 {k}% · 내담자 {c}%', en: 'Clinician {k}% · Client {c}%' },

  'edit.add': { ko: '항목 추가', en: 'Add item' },
  'edit.delete': { ko: '이 항목 지우기', en: 'Remove item' },
  'edit.placeholder': { ko: '내용을 입력하세요', en: 'Type here' },

  'exp.title': { ko: '내보내기', en: 'Export' },
  'exp.preview': { ko: '문서 보기 (A4)', en: 'Document view (A4)' },
  'exp.print': { ko: '인쇄 / PDF', en: 'Print / PDF' },
  'exp.word': { ko: 'Word (.doc)', en: 'Word (.doc)' },
  'exp.md': { ko: 'Markdown (.md)', en: 'Markdown (.md)' },
  'exp.txt': { ko: '텍스트 (.txt)', en: 'Text (.txt)' },
  'exp.copy': { ko: '전체 복사', en: 'Copy all' },
  'exp.scope': { ko: '현재 문서', en: 'Current document only' },
  'exp.printHint': {
    ko: '인쇄 창이 열리지 않으면 문서 보기에서 브라우저 공유 → 인쇄를 사용하세요.',
    en: 'If no print dialog opens, use the document view and your browser\'s Share → Print.',
  },

  'doc.aiNote': { ko: '자동으로 만든 초안이에요. 제출 전에 한 번 더 확인하세요.', en: 'An auto-generated draft. Give it one more read before you use it.' },
  'doc.redacted': { ko: '개인정보 비식별화 적용', en: 'Personal identifiers redacted' },
  'doc.page': { ko: '문서 보기', en: 'Document view' },

  'settings.title': { ko: '설정', en: 'Settings' },
  'settings.sub': {
    ko: '화면·기록 기본값·연결 방식을 한 곳에서 바꿉니다.',
    en: 'Appearance, record defaults and connection in one place.',
  },
  'settings.key': { ko: 'OpenAI API 키', en: 'OpenAI API key' },
  'settings.keyHint': { ko: 'sk-… · 서버로 보내지 않습니다', en: 'sk-… · never sent to our server' },
  'settings.transport': { ko: 'AI 연결 방식', en: 'AI engine' },
  'settings.instant': { ko: '즉시 모드', en: 'Instant' },
  'settings.instantNote': {
    ko: '기본값입니다. 회원가입·로그인·키 입력이 0번이고, 음성은 이 브라우저 안에서만 전사합니다. 분석은 개인정보를 가린 글만 무료 AI(Pollinations)로 보내며, 응답이 없으면 이 기기의 규칙 기반 엔진이 초안을 만듭니다.',
    en: 'The default. No sign-up, login or key; audio is transcribed inside this browser. Only redacted text goes to the free AI (Pollinations) for analysis, and an on-device rule engine drafts it if that fails.',
  },
  'settings.advanced': { ko: '고급 연결 (내 키 · 자체 서버)', en: 'Advanced connection (my key · own server)' },
  'settings.advancedHint': {
    ko: '기본은 위의 즉시 모드입니다. 내 OpenAI 키를 넣거나 직접 띄운 서버를 쓸 때만 열면 됩니다. 어느 쪽을 골라도 로그인 창은 뜨지 않습니다.',
    en: 'Instant mode above is the default. Open this only to use your own OpenAI key or a server you run yourself. Neither path shows a sign-in window.',
  },
  'settings.testOkInstant': { ko: '즉시 모드로 동작합니다 — 로그인·키 없이 전사하고 정리합니다.', en: 'Instant mode works — transcription and drafting need no login or key.' },
  'settings.byok': { ko: '내 키 (BYOK)', en: 'My key (BYOK)' },
  'settings.proxy': { ko: '서버 프록시', en: 'Server' },
  'settings.keyHint2': {
    ko: '내 키를 고른 경우에만 입력합니다. 키는 이 브라우저 안에만 있습니다.',
    en: 'Required only when you choose your own key. It stays in this browser.',
  },
  'settings.proxyUrl': { ko: '프록시 주소', en: 'Proxy base URL' },
  'settings.proxyHint': { ko: '/api 또는 https://your-host/api', en: '/api or https://your-host/api' },
  'settings.stt': { ko: '전사 모델', en: 'Transcription model' },
  'settings.engine': { ko: '전사 엔진', en: 'Transcription engine' },
  'settings.engineAuto': { ko: '자동 — 있는 키로 고름', en: 'Auto — use the available key' },
  'settings.engineDeepgram': { ko: '축어록 — Deepgram Nova-3 (화자분리)', en: 'Verbatim — Deepgram Nova-3 (diarization)' },
  'settings.engineCloudflare': { ko: '빠른정리 — Cloudflare Whisper (화자 미분리)', en: 'Fast note — Cloudflare Whisper (no diarization)' },
  'settings.engineOpenai': { ko: 'OpenAI — 기존 호환 (2027-02-26 종료 예정)', en: 'OpenAI — legacy (sunset 2027-02-26)' },
  'settings.engineHint': {
    ko: '축어록은 화자를 나누고, 빠른정리는 일지·개념화용으로 화자 없이 빠르게 전사합니다. 키는 이 브라우저 금고에만 저장됩니다.',
    en: 'The verbatim engine separates speakers; the fast engine transcribes without diarization for notes. Keys stay in this browser’s vault.',
  },
  'settings.deepgramKey': { ko: 'Deepgram API 키', en: 'Deepgram API key' },
  'settings.cfAccount': { ko: 'Cloudflare 계정 ID', en: 'Cloudflare account ID' },
  'settings.cfToken': { ko: 'Cloudflare API 토큰', en: 'Cloudflare API token' },
  'settings.llm': { ko: '분석 모델', en: 'Analysis model' },
  'settings.scope': { ko: '키 보관', en: 'Remember key' },
  'settings.scopeMemory': { ko: '이번 탭에서만 (메모리)', en: 'This tab only (memory)' },
  'settings.scopeBrowser': { ko: '이 브라우저에 저장', en: 'Save in this browser' },
  'settings.scopeHint': {
    ko: '메모리를 고르면 탭을 닫을 때 키가 사라집니다.',
    en: 'In memory mode the key disappears when the tab closes.',
  },
  'settings.test': { ko: '연결 확인', en: 'Test connection' },
  'settings.testing': { ko: '확인 중…', en: 'Testing…' },
  'settings.testOk': { ko: '연결되었습니다. 이제 파일을 올리면 실제로 변환됩니다.', en: 'Connected. Uploads will now transcribe for real.' },
  'settings.testFail': { ko: '연결하지 못했습니다: {msg}', en: 'Could not connect: {msg}' },
  'settings.sandbox': {
    ko: '이 화면(앱 안의 미니앱)은 외부 네트워크와 마이크가 막혀 있어 음성 인식·무료 AI를 쓸 수 없습니다. 이미 있는 축어록을 ‘텍스트’ 탭에 붙여넣으면 로그인 없이 일지·개념화까지 만들 수 있고, 같은 파일을 컴퓨터 브라우저에서 열거나 배포 주소로 접속하면 녹음·파일 전사까지 됩니다.',
    en: 'This screen (a mini-app inside the app) has no network or microphone access, so speech recognition and the free AI are unavailable. Paste an existing transcript in the Text tab to draft the note with no login; open the same file in a desktop browser or use the deployed address for recording and file transcription.',
  },
  'settings.dataNote': {
    ko: '음성과 축어록은 서버에 저장하지 않습니다. 음성은 이 기기에서 전사하고, 텍스트 분석에는 항상 마스킹된 발화만 전송합니다(분석이 막히면 전송 없이 이 기기에서 초안).',
    en: 'Audio and transcripts are never stored on a server. Audio is transcribed on this device, and text analysis always receives redacted turns only (if analysis is unreachable, the draft is made on-device with no upload).',
  },
  'settings.saved': { ko: '설정을 저장했습니다.', en: 'Settings saved.' },

  'pii.title': { ko: '비식별화 사전', en: 'Redaction list' },
  'pii.sub': {
    ko: '기본 규칙(전화·이메일·주민번호·카드·계좌) 위에, 이 회기에서 가려야 할 이름과 단어를 직접 추가하세요.',
    en: 'On top of the built-in rules (phone, email, SSN, card, account), add any name or word that must be hidden.',
  },
  'pii.term': { ko: '가릴 단어', en: 'Word or name' },
  'pii.termPh': { ko: '예: 김서연, 한성물산, 판교', en: 'e.g. Sarah Kim, Northside Clinic' },
  'pii.label': { ko: '치환 표기', en: 'Replace with' },
  'pii.labelPh': { ko: '[내담자]', en: '[CLIENT]' },
  'pii.kind': { ko: '분류', en: 'Type' },
  'pii.addBtn': { ko: '사전에 추가', en: 'Add to list' },
  'pii.custom': { ko: '직접 추가', en: 'Custom terms' },
  'pii.builtin': { ko: '기본 규칙', en: 'Built-in rules' },
  'pii.preview': { ko: '미리보기', en: 'Preview' },
  'pii.previewPh': { ko: '문장을 붙여 넣으면 가려진 결과가 바로 보입니다.', en: 'Paste a sentence to see it redacted live.' },
  'pii.count': { ko: '{n}건 탐지', en: '{n} matches' },
  'pii.none': { ko: '탐지된 항목이 없습니다.', en: 'No matches.' },
  'pii.remove': { ko: '사전에서 빼기', en: 'Remove from list' },
  'pii.empty': { ko: '직접 추가한 단어가 없습니다.', en: 'No custom terms yet.' },
  'pii.needTerm': { ko: '가릴 단어를 입력하세요.', en: 'Enter a word to hide.' },
  'pii.dup': { ko: '이미 사전에 있습니다.', en: 'Already in the list.' },

  'audit.title': { ko: '전송 전 점검', en: 'Pre-flight audit' },
  'audit.sub': {
    ko: '일지·사례개념화를 만들기 전에 마지막으로 확인해요. 여기서 못 가린 이름은 ‘비식별화 사전’에 넣으면 다음부터 자동으로 가려집니다.',
    en: 'One last look before the note is drafted. Add any name that slipped through to your redaction list and it is hidden from then on.',
  },
  'audit.detected': { ko: '가린 항목', en: 'Redacted' },
  'audit.zero': { ko: '마스킹 완료 · 노출 0건', en: 'Redaction complete · 0 exposed' },
  'audit.leaks': { ko: '노출 의심 {n}건 — 사전에 추가하세요', en: '{n} possible leaks — add them to the list' },
  'audit.reveal': { ko: '가린 값 보기', en: 'Show redacted values' },
  'audit.hide': { ko: '가린 값 숨기기', en: 'Hide values' },
  'audit.audioNote': {
    ko: '음성은 전사 단계에서 OpenAI로 전송되었습니다. 텍스트 분석에는 위 기준으로 마스킹된 발화만 나갑니다.',
    en: 'The audio was sent for transcription. Only the turns redacted as above are sent for text analysis.',
  },
  'audit.audioNoteLocal': {
    ko: '음성은 이 기기 안에서만 전사되었고 기기 밖으로 나가지 않았습니다. 텍스트 분석에는 위 기준으로 마스킹된 발화만 나갑니다.',
    en: 'The audio was transcribed on this device and never left it. Only the turns redacted as above are sent for text analysis.',
  },
  'audit.audioHold': {
    ko: '전사에 쓴 원본 녹음은 이 탭의 메모리에만 있습니다. ‘원본 폐기’를 누르거나 새 회기를 시작하면 즉시 지워지고, 서버·디스크에는 남지 않습니다.',
    en: 'The original recording used for transcription lives only in this tab’s memory. It is erased the moment you discard it or start a new session, and is never written to a server or disk.',
  },
  'audit.audioNotePaste': {
    ko: '녹음 없이 붙여넣은 글만으로 시작했습니다. 텍스트 분석에는 위 기준으로 마스킹된 발화만 나갑니다.',
    en: 'This session started from pasted text, with no recording. Only the turns redacted as above are sent for text analysis.',
  },
  'audit.send': { ko: '이대로 일지 만들기', en: 'Draft the note' },
  'audit.skip': { ko: '축어록만 두기', en: 'Keep the transcript only' },
  'audit.running': { ko: '분석 중…', en: 'Analyzing…' },

  'sec.title': { ko: '보안', en: 'Security' },
  'sec.zero': { ko: '이 앱이 지키는 것', en: 'What this app does' },
  'sec.zero1': {
    ko: '서버 저장 없음 — 음성·축어록은 서버에 남지 않고, 처리가 끝나면 메모리에서 버립니다.',
    en: 'No server storage — audio and transcripts are discarded from memory once processed.',
  },
  'sec.zero2': {
    ko: '분석 전 마스킹 — LLM에는 비식별화된 발화만 전송하고, 전송 전 점검으로 노출 0건을 확인합니다.',
    en: 'Redact before analysis — the LLM receives redacted turns only, verified by a pre-flight audit.',
  },
  'sec.zero3': {
    ko: '이 기기에만 — 기록은 탭을 닫으면 사라집니다. 초안 복구용 사본도 AES-GCM으로 암호화되어 탭과 함께 지워집니다.',
    en: 'This device only — notes disappear when the tab closes. The crash-recovery copy is AES-GCM encrypted and goes with it.',
  },
  'sec.crypto': { ko: '보관 암호화', en: 'Storage encryption' },
  'sec.cryptoOn': {
    ko: '회기 초안·API 키·비식별화 사전은 AES-GCM 256으로 암호화해 sessionStorage에 둡니다. PIN을 설정하면 키는 PIN에서만 파생되고(PBKDF2 150,000회) 어디에도 저장되지 않습니다.',
    en: 'Session drafts, the API key and the redaction list are encrypted with AES-GCM 256 before they reach sessionStorage. With a PIN set, the key is derived from the PIN only (PBKDF2, 150,000 rounds) and never stored.',
  },
  'sec.cryptoWeak': {
    ko: '이 브라우저는 Web Crypto를 지원하지 않아 암호화 대신 난독화로 보관합니다. 민감한 회기는 내보낸 뒤 이 화면을 닫으세요.',
    en: 'This browser does not support Web Crypto, so values are obfuscated rather than encrypted. Export and close this screen for sensitive sessions.',
  },
  'sec.cryptoAlgorithm': { ko: '알고리즘', en: 'Algorithm' },
  'sec.pin': { ko: '화면 잠금 · 금고 잠금 (4자리 PIN)', en: 'Screen and vault lock (4-digit PIN)' },
  'sec.pinOff': { ko: '설정되지 않음', en: 'Not set' },
  'sec.pinOn': { ko: '사용 중', en: 'On' },
  'sec.setPin': { ko: 'PIN 설정', en: 'Set PIN' },
  'sec.changePin': { ko: 'PIN 변경', en: 'Change PIN' },
  'sec.pinPh': { ko: '4자리', en: '4 digits' },
  'sec.pinAgain': { ko: '한 번 더', en: 'Again' },
  'sec.pinSaved': { ko: 'PIN을 설정했습니다. 자리를 비울 때 잠그세요.', en: 'PIN set. Lock the screen when you step away.' },
  'sec.pinShort': { ko: '4자리 숫자를 입력하세요.', en: 'Enter 4 digits.' },
  'sec.pinMismatch': { ko: '두 입력이 다릅니다.', en: 'The two entries differ.' },
  'sec.pinWrong': { ko: 'PIN이 맞지 않습니다.', en: 'Wrong PIN.' },
  'sec.pinCool': { ko: '잠시 후 다시 시도하세요.', en: 'Try again in a moment.' },
  'sec.autoLock': { ko: '자동 잠금', en: 'Auto-lock' },
  'sec.idleOff': { ko: '끔', en: 'Off' },
  'sec.lockNow': { ko: '지금 잠그기', en: 'Lock now' },
  'sec.panic': { ko: '모든 데이터 지우기', en: 'Erase everything' },
  'sec.panicTitle': { ko: '이 브라우저의 회기 데이터를 모두 지웁니다', en: 'Erase all session data in this browser' },
  'sec.panicBody': {
    ko: '열려 있는 회기, 초안 사본, 저장된 API 키, 비식별화 사전, PIN이 즉시 삭제됩니다. 되돌릴 수 없습니다. 내보내지 않은 기록은 사라집니다.',
    en: 'Open sessions, the recovery copy, any saved API key, the redaction list and the PIN are deleted immediately. This cannot be undone. Anything not exported is lost.',
  },
  'sec.wipe': { ko: '지우기', en: 'Erase' },
  'sec.wiped': { ko: '모두 지웠습니다.', en: 'Everything erased.' },
  'sec.requirePin': { ko: '잠금 해제에 PIN이 필요합니다.', en: 'A PIN is required to unlock.' },

  'lock.title': { ko: '화면이 잠겼습니다', en: 'Screen locked' },
  'lock.sub': { ko: 'PIN 4자리를 입력하세요', en: 'Enter your 4-digit PIN' },
  'lock.enter': { ko: '잠금 해제', en: 'Unlock' },
  'lock.forgot': { ko: 'PIN을 잊었다면 모두 지우기로 초기화할 수 있습니다.', en: 'If you forgot the PIN, erase everything to reset.' },

  'plan.title': { ko: '요금제', en: 'Plans' },
  'plan.sub': {
    ko: '회기 기록은 한 건씩 값을 매깁니다. 학기에 몰아 쓰면 10회권, 꾸준히 쓰면 월 구독.',
    en: 'Pay per session, or subscribe if you document every week. Redaction and every note format are included in both.',
  },
  'plan.free': { ko: '체험', en: 'Trial' },
  'plan.freeUnit': { ko: '2회기', en: '2 sessions' },
  'plan.pack': { ko: '10회권', en: '10 sessions' },
  'plan.month': { ko: '월 구독', en: 'Monthly' },
  'plan.packUnit': { ko: '6개월 유효', en: 'valid 6 months' },
  'plan.monthUnit': { ko: '월 15회기', en: '15 sessions / month' },
  'plan.f1': { ko: '축어록 · 일지 · 개념화 3종', en: 'Verbatim, progress note, conceptualization' },
  'plan.f2': { ko: '비식별화 + 전송 전 점검', en: 'Redaction + pre-flight audit' },
  'plan.f3': { ko: 'Word · Markdown · 인쇄', en: 'Word, Markdown, print' },
  'plan.f4': { ko: '무제한 재생성 · 형식 변경', en: 'Unlimited re-runs and format changes' },
  'plan.f5': { ko: '초과분 회당 할인', en: 'Discounted extra sessions' },
  'plan.choose': { ko: '선택', en: 'Choose' },
  'plan.current': { ko: '현재', en: 'Current' },
  'plan.perSession': { ko: '회당', en: 'per session' },
  'plan.note': { ko: '결제는 아직 연결되어 있지 않습니다. 이 화면은 가격 구조 확인용입니다.', en: 'Checkout is not connected yet; this screen shows the pricing structure.' },

  'toast.saved': { ko: '저장했습니다.', en: 'Saved.' },
  'toast.exported': { ko: '파일을 내려받았습니다.', en: 'File downloaded.' },
  'toast.maskedOn': { ko: '개인정보를 다시 가렸습니다.', en: 'Identifiers hidden again.' },
  'toast.maskedOff': { ko: '원문이 보입니다. 공유에 주의하세요.', en: 'Raw text shown. Take care when sharing.' },
  'toast.swapped': { ko: '화자를 바꿨습니다.', en: 'Speaker swapped.' },
  'toast.copied': { ko: '복사했습니다 · Word·한글·메일에 그대로 붙여넣으면 됩니다.', en: 'Copied · paste it straight into Word, Hangul or an email.' },
  'toast.deleted': { ko: '항목을 지웠습니다.', en: 'Item removed.' },
  'toast.sample': { ko: '샘플 회기를 열었어요. 실제 변환이 아니에요.', en: 'Sample opened — not a live transcription.' },
  'toast.consent': { ko: '동의 안내문을 복사했습니다.', en: 'Consent script copied.' },

  'err.needConsent': { ko: '내담자 동의 확인에 체크해야 처리할 수 있습니다.', en: 'Confirm client consent before processing.' },
  'err.fileBig': { ko: '파일이 500MB를 넘습니다. 나눠 주세요.', en: 'The file is over 500 MB. Please split it.' },
  'err.noKey': {
    ko: 'API 키는 필요 없습니다. ‘텍스트’ 탭에 축어록을 붙여넣거나 파일을 올리면 이 기기에서 바로 정리됩니다.',
    en: 'No API key is needed. Paste a transcript in the Text tab or add a file and it is drafted right here.',
  },
  'err.stt': { ko: '전사에 실패했습니다: {msg}', en: 'Transcription failed: {msg}' },
  'err.llm': { ko: '분석에 실패했습니다: {msg}', en: 'Analysis failed: {msg}' },
  'err.sandbox': {
    ko: '바깥 연결이 막혀 있어요. 이 기기 안에서 처리되는 ‘텍스트·파일’ 경로는 그대로 동작합니다.',
    en: 'Outbound access is blocked here. The text and file paths that run on this device still work.',
  },
  'err.unknown': { ko: '문제가 생겼습니다. 다시 시도하세요.', en: 'Something went wrong. Please try again.' },

  'consent.text': {
    ko: '안녕하세요. 오늘 상담 내용을 기록으로 남기기 위해 녹음과 AI 보조 정리를 함께 사용하려고 합니다.\n\n· 녹음은 상담 기록 작성 목적으로만 사용하고, 전사가 끝나면 원본은 바로 삭제합니다.\n· 개인정보(이름·연락처·직장·가족 등)는 기록에서 가린 뒤 정리합니다.\n· 정리된 기록은 제가 검토한 뒤 수퍼비전과 기록 보관 목적으로만 사용합니다.\n· 녹음을 원하지 않으시면 지금 말씀해 주세요. 상담은 그대로 진행되고, 기록은 제가 손으로 작성합니다.\n\n동의 여부를 말씀해 주시면 감사하겠습니다.',
    en: 'Before we start, I would like to record this session and use an AI assistant to help me write my notes.\n\n· The recording is used only to prepare the session record and is deleted as soon as it is transcribed.\n· Identifying details (name, contact, employer, family) are removed from the written note.\n· I review the note myself and use it only for supervision and my clinical records.\n· If you would rather not be recorded, tell me now. We will continue as usual and I will write the note by hand.\n\nPlease tell me whether that is alright with you.',
  },
};

export const t = (lang, key, vars) => {
  const entry = STR[key];
  let s = entry ? entry[lang] || entry.ko : key;
  if (vars) {
    Object.keys(vars).forEach((k) => {
      s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), String(vars[k]));
    });
  }
  return s;
};

/** 언어별 로케일 표기 */
export const LOCALE = { ko: 'ko-KR', en: 'en-US' };

/** 한 줄짜리 문구용 (사전에 넣기 번거로운 라벨) */
export const L = (lang, ko, en) => (lang === 'ko' ? ko : en);

export function money(amount, lang, currency) {
  const cur = currency || (lang === 'ko' ? 'KRW' : 'USD');
  return new Intl.NumberFormat(LOCALE[lang] || 'en-US', {
    style: 'currency',
    currency: cur,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(iso, lang) {
  if (!iso) return '';
  const d = new Date(iso + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(LOCALE[lang] || 'en-US', {
    year: 'numeric',
    month: lang === 'ko' ? 'numeric' : 'short',
    day: 'numeric',
  }).format(d);
}

export function mmss(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}
