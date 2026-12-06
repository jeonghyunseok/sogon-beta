"""
마음결 · SessionNote — 로컬 개발 서버 (정적 파일 + OpenAI 프록시)

  실행:
    1) cp .env.example .env  → OPENAI_API_KEY 입력
    2) python3 server/app.py          (기본 http://127.0.0.1:8765)
    3) 브라우저에서 http://127.0.0.1:8765 접속
       → 설정(연결)에서 '자체 서버 프록시' 선택, 주소 /api

설계 메모
- API 키는 절대 브라우저로 내려가지 않습니다. 두 엔드포인트가 OpenAI 요청을 대신 보냅니다.
  · POST /api/audio/transcriptions  → 음성 → 화자분리 전사
  · POST /api/chat/completions      → 마스킹된 발화 → 일지·개념화 JSON
  브라우저가 BYOK 로 직접 호출할 때와 같은 경로 모양이라, 클라이언트 코드는 두 방식을
  구분하지 않습니다(주소만 다름).
- 업로드된 음성은 임시 파일로 저장 → 호출 직후 즉시 삭제(finally). 서버에 남기지 않습니다.
- 전사 결과도 저장하지 않고 응답으로만 돌려줍니다(무보관).
- 배포: 이 파일을 Cloud Run / Fly.io / Render 에 올리고 환경변수만 채우면 됩니다.
"""

import json
import os
import tempfile

import requests
from flask import Flask, jsonify, request, send_from_directory

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_env(path):
    """아주 작은 .env 로더 (python-dotenv 없이 동작)"""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as fp:
        for line in fp:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


load_env(os.path.join(ROOT, ".env"))

API_KEY = os.environ.get("OPENAI_API_KEY", "")
BASE_URL = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
STT_MODEL = os.environ.get("STT_MODEL", "gpt-4o-transcribe-diarize")
LLM_MODEL = os.environ.get("LLM_MODEL", "gpt-4o-mini")
DEEPGRAM_API_KEY = os.environ.get("DEEPGRAM_API_KEY", "")
CLOUDFLARE_ACCOUNT_ID = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "")
CLOUDFLARE_API_TOKEN = os.environ.get("CLOUDFLARE_API_TOKEN", "")
DEEPGRAM_URL = "https://api.deepgram.com/v1/listen"
CF_MODEL = "@cf/openai/whisper-large-v3-turbo"
PORT = int(os.environ.get("PORT", "8765"))

app = Flask(__name__, static_folder=None)
MAX_API_BYTES = 5 * 1024 * 1024
app.config["MAX_CONTENT_LENGTH"] = 500 * 1024 * 1024  # 정적 앱 업로드용 상한(로컬 개발)
STT_MODELS = {
    m.strip()
    for m in os.environ.get(
        "ALLOWED_STT_MODELS",
        "gpt-4o-transcribe-diarize,gpt-4o-transcribe,gpt-4o-mini-transcribe,whisper-1",
    ).split(",")
    if m.strip()
}
LLM_MODELS = {
    m.strip()
    for m in os.environ.get("ALLOWED_MODELS", "gpt-4o-mini,gpt-4.1-mini,gpt-4o").split(",")
    if m.strip()
}
AUDIO_EXTS = {"mp3", "m4a", "wav", "webm", "ogg", "oga", "mp4", "mpeg", "mpga", "flac"}


@app.after_request
def _security_headers(res):
    res.headers.setdefault("X-Content-Type-Options", "nosniff")
    res.headers.setdefault("Referrer-Policy", "no-referrer")
    res.headers.setdefault("Cache-Control", "no-store")
    return res


# ── 정적 파일 ────────────────────────────────────────────────────────────
@app.get("/")
def index():
    return send_from_directory(ROOT, "index.html")


@app.get("/<path:path>")
def static_files(path):
    if path.startswith("api/"):
        return jsonify(error="not found"), 404
    return send_from_directory(ROOT, path)


# ── 상태 ────────────────────────────────────────────────────────────────
@app.get("/api/health")
def health():
    engines = {
        "deepgram": bool(DEEPGRAM_API_KEY),
        "cloudflare": bool(CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN),
        "openai": bool(API_KEY),
    }
    return jsonify(
        ok=True,
        hasKey=any(engines.values()),
        mode="live" if any(engines.values()) else "missing-key",
        models={"stt": STT_MODEL, "llm": LLM_MODEL, "deepgram": "nova-3", "cloudflare": CF_MODEL},
        engines=engines,
        engine="deepgram" if engines["deepgram"] else "cloudflare" if engines["cloudflare"] else "openai",
    )


def _openai_error(res):
    """업스트림 원문은 로그로만 남기고 화면에는 상태 코드만 돌려줍니다."""
    return f"AI 서비스 오류 ({res.status_code})"


# ── 1) 음성 → 전사 (Deepgram / Cloudflare / OpenAI) ───────────────────
@app.post("/api/audio/transcriptions")
def transcriptions():
    if request.content_length and request.content_length > MAX_API_BYTES:
        return jsonify(error="파일이 너무 큽니다. 앱이 10분 구간으로 나눠 보내야 합니다.", code="too_large"), 413

    audio = request.files.get("file")
    if not audio:
        return jsonify(error="음성 파일이 없습니다."), 400
    suffix_chk = os.path.splitext(audio.filename or "")[1].lstrip(".").lower()
    if suffix_chk and suffix_chk not in AUDIO_EXTS:
        return jsonify(error="지원하지 않는 파일 형식입니다.", code="bad_type"), 415

    model = request.form.get("model", STT_MODEL)
    if model not in STT_MODELS:
        return jsonify(error="허용되지 않은 전사 모델입니다.", code="model_not_allowed"), 400
    language = request.form.get("language", "ko")
    if language not in ("ko", "en"):
        return jsonify(error="허용되지 않은 언어입니다.", code="bad_language"), 400

    wanted = request.form.get("engine", "auto")
    if wanted not in ("auto", "openai", "deepgram", "cloudflare"):
        wanted = "auto"
    if wanted == "auto":
        engine = "deepgram" if DEEPGRAM_API_KEY else "cloudflare" if (
            CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN
        ) else "openai"
    else:
        engine = wanted

    raw = audio.read()
    if len(raw) > MAX_API_BYTES:
        return jsonify(error="파일이 너무 큽니다. 나누거나 내 키(BYOK)로 실행하세요.", code="too_large"), 413
    mime = audio.mimetype or "audio/wav"

    if engine == "deepgram":
        if not DEEPGRAM_API_KEY:
            return jsonify(error="서버에 DEEPGRAM_API_KEY가 없습니다. .env를 확인하세요.", code="no_key"), 503
        try:
            res = requests.post(
                DEEPGRAM_URL,
                params={
                    "model": "nova-3",
                    "language": "ko" if language == "ko" else "en",
                    "diarize": "true",
                    "utterances": "true",
                    "smart_format": "true",
                    "punctuate": "true",
                },
                headers={"Authorization": f"Token {DEEPGRAM_API_KEY}", "Content-Type": mime},
                data=raw,
                timeout=600,
            )
        except requests.RequestException as exc:
            return jsonify(error=f"Deepgram 연결 실패: {exc}", code="stt_failed"), 502
        if not res.ok:
            return jsonify(error=_openai_error(res), code="stt_failed"), res.status_code
        payload = res.json()
        results = payload.get("results") or {}
        utterances = results.get("utterances") or []
        segments = [
            {
                "start": u.get("start", 0),
                "end": u.get("end", 0),
                "speaker": str(u.get("speaker", 0)),
                "text": (u.get("transcript") or "").strip(),
            }
            for u in utterances
            if (u.get("transcript") or "").strip()
        ]
        duration = results.get("duration") or (segments[-1]["end"] if segments else 0)
        return jsonify(segments=segments, durationSec=duration, diarized=True,
                       meta={"engine": "deepgram", "model": "nova-3", "language": language})

    if engine == "cloudflare":
        if not (CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN):
            return jsonify(error="서버에 CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN이 없습니다.", code="no_key"), 503
        url = f"https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/run/{CF_MODEL}"
        try:
            res = requests.post(
                url,
                headers={"Authorization": f"Bearer {CLOUDFLARE_API_TOKEN}", "Content-Type": mime},
                data=raw,
                timeout=600,
            )
        except requests.RequestException as exc:
            return jsonify(error=f"Cloudflare 연결 실패: {exc}", code="stt_failed"), 502
        if not res.ok:
            return jsonify(error=_openai_error(res), code="stt_failed"), res.status_code
        result = (res.json() or {}).get("result") or {}
        segments = [
            {
                "start": s.get("start", 0),
                "end": s.get("end", 0),
                "speaker": "u",
                "text": (s.get("text") or "").strip(),
            }
            for s in (result.get("segments") or [])
            if (s.get("text") or "").strip()
        ]
        if not segments and result.get("text"):
            segments = [{"start": 0, "end": 0, "speaker": "u", "text": result["text"].strip()}]
        duration = segments[-1]["end"] if segments else 0
        return jsonify(segments=segments, durationSec=duration, diarized=False,
                       meta={"engine": "cloudflare", "model": CF_MODEL, "language": language})

    if not API_KEY:
        return jsonify(error="서버에 OPENAI_API_KEY가 없습니다. .env를 확인하세요.", code="no_key"), 503

    suffix = os.path.splitext(audio.filename or "audio.m4a")[1] or ".m4a"
    fd, tmp_path = tempfile.mkstemp(suffix=suffix)
    os.close(fd)
    try:
        with open(tmp_path, "wb") as fp:
            fp.write(raw)
        with open(tmp_path, "rb") as fp:
            files = {"file": (os.path.basename(tmp_path), fp, mime)}
            data = {"model": model, "language": language}
            if "diarize" in model:
                data["response_format"] = "diarized_json"
                data["chunking_strategy"] = "auto"
            else:
                data["response_format"] = "verbose_json"
                data["timestamp_granularities[]"] = "segment"

            res = requests.post(
                f"{BASE_URL}/audio/transcriptions",
                headers={"Authorization": f"Bearer {API_KEY}"},
                files=files,
                data=data,
                timeout=600,
            )
    except requests.RequestException as exc:
        return jsonify(error=f"OpenAI 연결 실패: {exc}", code="stt_failed"), 502
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass

    if not res.ok:
        return jsonify(error=_openai_error(res), code="stt_failed"), res.status_code

    payload = res.json()
    segments = payload.get("segments") or []
    first = None
    out = []
    for seg in segments:
        label = str(seg.get("speaker") or "A")
        if first is None:
            first = label
        out.append(
            {
                "start": seg.get("start", 0),
                "end": seg.get("end", 0),
                "speaker": "k" if label == first else ("x" if label in ("C", "D", "other") else "c"),
                "text": (seg.get("text") or "").strip(),
            }
        )

    duration = payload.get("duration") or (out[-1]["end"] if out else 0)
    return jsonify(segments=[s for s in out if s["text"]], durationSec=duration,
                   diarized="diarize" in model, meta={"engine": "openai", "model": model})


# ── 2) 마스킹된 발화 → 일지·개념화 (일반 chat/completions 프록시) ────────
@app.post("/api/chat/completions")
def chat_completions():
    if not API_KEY:
        return jsonify(error="서버에 OPENAI_API_KEY가 없습니다.", code="no_key"), 503

    body = request.get_json(force=True, silent=True) or {}
    # 프록시는 모델·메시지 본문을 그대로 전달합니다. 허용 모델을 좁히려면 아래 목록을 쓰세요.
    allowed = os.environ.get("ALLOWED_MODELS", "").strip()
    if allowed:
        names = {m.strip() for m in allowed.split(",") if m.strip()}
        if body.get("model") not in names:
            return jsonify(error="허용되지 않은 모델입니다.", code="model_not_allowed"), 400
    body.setdefault("model", LLM_MODEL)

    try:
        res = requests.post(
            f"{BASE_URL}/chat/completions",
            headers={"Authorization": f"Bearer {API_KEY}", "Content-Type": "application/json"},
            json=body,
            timeout=300,
        )
    except requests.RequestException as exc:
        return jsonify(error=f"OpenAI 연결 실패: {exc}", code="llm_failed"), 502

    if not res.ok:
        return jsonify(error=_openai_error(res), code="llm_failed"), res.status_code
    return jsonify(res.json())


# ── 오래된 클라이언트 호환 ───────────────────────────────────────────────
@app.post("/api/analyze")
def analyze_legacy():
    return chat_completions()


if __name__ == "__main__":
    print(f"· 마음결 dev server → http://127.0.0.1:{PORT}")
    print(f"· key: {'설정됨' if API_KEY else '없음 (샘플 모드)'} · stt={STT_MODEL} · llm={LLM_MODEL}")
    app.run(host="0.0.0.0", port=PORT, debug=bool(os.environ.get("DEBUG")))
