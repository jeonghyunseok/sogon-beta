/**
 * 테스트용 Puter.js 대역(stub)
 * ------------------------------------------------------------------
 * 실제 무료 AI는 로그인 창이 필요해서 자동 검증에서 쓸 수 없습니다.
 * 대신 이 파일을 페이지 스크립트보다 먼저 넣어(window.puter) 연동 로직만 정확히 검증합니다.
 *   · 전사: 화자분리 세그먼트 모양
 *   · 정리: JSON 본문 모양
 *   · 호출 인자(마스킹된 텍스트가 나갔는지)를 window.__puterCalls 에 기록
 *   · window.__puterFail = 'stt' | 'chat' 으로 실패 경로도 검증
 */
(function () {
  const calls = { transcribe: [], chat: [], signIn: 0, isSignedIn: 0 };
  window.__puterCalls = calls;

  window.puter = {
    auth: {
      isSignedIn: async function () {
        calls.isSignedIn += 1;
        return true;
      },
      signIn: async function () {
        calls.signIn += 1;
        return { username: 'stub' };
      },
      getUser: async function () {
        return { username: 'stub' };
      },
    },
    ai: {
      speech2txt: async function (file, opts) {
        calls.transcribe.push({
          name: file && file.name,
          size: file && file.size,
          type: file && file.type,
          opts: opts || {},
        });
        if (window.__puterFail === 'stt') {
          throw Object.assign(new Error('stub: transcription failed'), { code: 'test_fail' });
        }
        return {
          duration: 128.4,
          segments: [
            { start: 0, end: 12.5, speaker: 'A', text: '오늘은 지난주 이야기부터 해 볼까요. 연락처는 010-9876-5432 입니다.' },
            { start: 12.5, end: 40, speaker: 'B', text: '네, 직장에서 또 야근을 했어요. 이번 주에만 세 번이었어요.' },
          ],
        };
      },
      chat: async function (messages, opts) {
        calls.chat.push({ messages: messages, opts: opts || {} });
        if (window.__puterFail === 'chat') {
          throw Object.assign(new Error('stub: chat failed'), { code: 'test_fail' });
        }
        const sys = (messages.find((m) => m.role === 'system') || {}).content || '';
        const isCoach = sys.indexOf('코치') >= 0 || sys.toLowerCase().indexOf('coach') >= 0;
        const content = isCoach
          ? JSON.stringify({
              cards: [
                {
                  name: '내용 반영',
                  tag: '반영',
                  why: '내담자가 이번 주 야근을 세 번 언급했습니다.',
                  examples: [{ sp: 'k', text: '한 주에 세 번이면 상당히 지치셨겠어요.' }],
                  plan: '다음 회기 초반에 수면과 피로를 확인한다.',
                },
                {
                  name: '예외 질문',
                  tag: '질문',
                  why: '야근이 없던 날과의 차이를 묻습니다.',
                  examples: [{ sp: 'k', text: '야근이 없던 날엔 저녁을 어떻게 보내셨어요?' }],
                  plan: '예외 장면을 한 가지 적어 본다.',
                },
              ],
            })
          : JSON.stringify({
              techniques: [{ i: 0, technique: '시작 질문' }],
              note: {
                headline: '야근과 소진을 다룬 회기',
                chief: '직장 야근으로 인한 소진.',
                focus: '반복되는 야근과 회복.',
                s: ['야근을 세 번 했다고 보고함'],
                o: ['피로한 목소리'],
                a: ['소진 가능성, 진단 아님'],
                p: ['수면 점검'],
                response: ['말이 느려짐'],
                emotions: [{ label: '지침', intensity: 7, note: '목소리' }],
                interventions: [{ t: '00:12', name: '내용 반영', note: '확인' }],
                risk: '특이사항 없음',
                next: ['수면 점검'],
                consentNote: '동의 확인',
              },
              concept: {
                headline: '일-회복 균형',
                sections: [{ title: '핵심', items: ['야근이 반복된다'], hypothesis: true }],
                questions: ['어떤 조건에서 회복이 가능한가?'],
              },
            });
        return { message: { content: content }, toString: function () { return content; } };
      },
    },
  };
})();
