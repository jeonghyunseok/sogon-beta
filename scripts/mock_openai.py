"""테스트용 가짜 OpenAI 프록시 — 실제 키 없이 라이브 경로를 검증합니다."""
import json, threading, time
from http.server import BaseHTTPRequestHandler, HTTPServer

SEGMENTS = [
    ("A", 0, 40, "지난주에는 어떻게 지내셨어요?"),
    ("B", 41, 95, "계속 잠을 못 자고, 회사 가는 게 무서워요. 김하늘 팀장님 얼굴만 봐도 심장이 뛰어요."),
    ("A", 96, 140, "팀장님을 볼 때마다 몸이 먼저 반응하는 거군요."),
    ("B", 141, 210, "네. 예전엔 이렇지 않았는데 요즘은 아침마다 속이 안 좋아요. 연락처는 010-9988-7766이에요."),
    ("A", 211, 260, "그 정도면 병원에서 한 번 확인해 보시는 게 좋겠어요."),
]

ANALYSIS = {
    "techniques": [
        {"i": 0, "technique": "개방형 질문"},
        {"i": 2, "technique": "내용 반영"},
        {"i": 4, "technique": "정보 제공"},
    ],
    "note": {
        "headline": "MOCK — 수면 곤란과 평가 상황에서의 신체 반응",
        "chief": "MOCK 주호소: 입면 곤란, 회사 출근 전 불안, 상사 얼굴에서 오는 심계항진.",
        "focus": "MOCK 회기 주제: 상사에 대한 신체 반응을 확인하고 의학적 평가를 안내함.",
        "s": ["MOCK “계속 잠을 못 자고 회사 가는 게 무서워요.”", "MOCK “아침마다 속이 안 좋아요.”"],
        "o": ["MOCK 발화 시 목소리가 떨림. 8초 침묵 후 정서 언어화.", "MOCK 발화 비율 상담자 40% / 내담자 60%."],
        "a": ["MOCK 평가: 평가적 상황에 대한 과각성이 중심으로 보임(가설).", "MOCK 수면 문제와 불안의 감별 필요."],
        "p": ["MOCK 정신건강의학과 진료 안내.", "MOCK 수면 일지 과제 부여."],
        "response": ["MOCK 회기 후반 안정을 보고함."],
        "emotions": [{"label": "불안", "intensity": 8, "note": "MOCK 출근 전 최고조"}],
        "interventions": [{"t": "01:36", "name": "내용 반영", "note": "MOCK 신체 반응을 되돌려 줌"}],
        "risk": "MOCK 자살·자해 사고 없음(직접 확인).",
        "next": ["MOCK 수면 일지 검토", "MOCK 진료 예약 확인"],
        "consentNote": "MOCK 동의 확인됨.",
    },
    "concept": {
        "headline": "MOCK 사례개념화 — 평가적 상황에서의 과각성",
        "sections": [
            {"title": "1. 인적사항", "items": ["MOCK 30대 초반, 사무직"]},
            {"title": "2. 호소문제", "items": ["MOCK 수면 곤란과 출근 전 불안"]},
            {"title": "3. 발달력 (가설)", "items": ["MOCK 성취 중심 가정"], "hypothesis": True},
            {"title": "4. 진단적 고려", "items": ["MOCK 진단 아님"], "caution": True},
        ],
        "questions": ["MOCK 수면 문제를 어디까지 다룰지?", "MOCK 진료 의뢰 시점은?"],
    },
}


class H(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "authorization,content-type")
        self.send_header("Access-Control-Allow-Methods", "GET,POST,OPTIONS")

    def _json(self, obj, code=200):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.endswith("/health"):
            return self._json({"ok": True, "hasKey": True, "models": {"stt": "mock", "llm": "mock"}})
        self._json({"error": "not found"}, 404)

    def do_POST(self):
        n = int(self.headers.get("Content-Length") or 0)
        data = self.rfile.read(n)
        if "/audio/transcriptions" in self.path:
            if not data:
                return self._json({"error": "no file"}, 400)
            segs = [{ "start": s, "end": e, "speaker": sp, "text": t } for sp, s, e, t in SEGMENTS]
            time.sleep(0.3)
            return self._json({"segments": segs, "durationSec": 2700})
        if "/chat/completions" in self.path:
            time.sleep(0.3)
            return self._json({"choices": [{"message": {"role": "assistant", "content": json.dumps(ANALYSIS, ensure_ascii=False)}}]})
        self._json({"error": "not found"}, 404)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8801), H).serve_forever()
