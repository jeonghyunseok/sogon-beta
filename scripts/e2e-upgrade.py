#!/usr/bin/env python3
"""v0.9.0-beta.3 검증 — 10분 분할 전사 · 2단 엔진 라우팅 · 다자 화자 내보내기

  python3 build.py
  python3 scripts/e2e-upgrade.py

브라우저에서 실제 모듈을 import 해 순수 함수와 파이프라인을 검증합니다.
 1) 16kHz 모노 · 무음 경계 청크 분할 · WAV 헤더 · 오프셋 병합
 2) Deepgram / Cloudflare 응답 정규화
 3) 엔진 라우팅(auto/deepgram/cloudflare/openai)과 요청 형태
 4) 청크 전사(3구간) · 부분 실패 재시도 · 이어서 전사
 5) 3인 이상 화자 라벨 — Markdown · Word · TXT · JSON · CSV · PDF(인쇄 DOM)
 6) 설정 UI — 엔진 선택 · 키 금고 저장
"""
import asyncio
import json
import os
import socket
import subprocess
import sys
import time

from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
errors, checks = [], []


def ok(cond, label, detail=""):
    checks.append((bool(cond), label, detail))
    print(("  PASS " if cond else "  FAIL ") + f"· {label}" + (f"  ({detail})" if detail else ""))
    if not cond:
        errors.append(label)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


async def main():
    port = free_port()
    server = subprocess.Popen(
        [sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1", "--directory", ROOT],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    base = f"http://127.0.0.1:{port}"
    time.sleep(1.0)
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch()
            ctx = await browser.new_context(viewport={"width": 1280, "height": 900}, accept_downloads=True)
            page = await ctx.new_page()
            cons = []
            page.on("console", lambda m: cons.append(f"[{m.type}] {m.text}") if m.type == "error" else None)
            page.on("pageerror", lambda e: cons.append(f"[pageerror] {e}"))
            await page.goto(f"{base}/dist/index.html")
            await page.wait_for_timeout(700)

            print("1. 16kHz 모노 · 청크 분할 · WAV · 오프셋 병합")
            r = await page.evaluate("""async () => {
              const A = await import('/src/lib/audio-chunker.js');
              const seconds = 1250;
              const samples = new Float32Array(seconds * A.TARGET_RATE);
              // 마지막 2초마다 작은 소리 — 무음 지점을 찾아 자르는지 확인용
              for (let i = 0; i < samples.length; i += 1) samples[i] = Math.sin(i / 40) * 0.2;
              const ranges = A.planChunks(samples, { maxSeconds: 600, maxBytes: 20 * 1024 * 1024 });
              const b = A.encodeWav(samples, ranges[0].start, ranges[0].end);
              const head = new DataView(await b.slice(0, 44).arrayBuffer());
              const str = async (o) => String.fromCharCode(...new Uint8Array(await b.slice(o, o + 4).arrayBuffer()));
              const byteCapped = A.planChunks(samples, { maxSeconds: 600, maxBytes: 3.5 * 1024 * 1024 });
              const merged = A.mergeChunkResults([
                { offsetSec: 0, segments: [{ start: 0, end: 12, speaker: 'A', text: 'a' }, { start: 12, end: 20, speaker: 'B', text: 'b' }] },
                { offsetSec: 600, segments: [{ start: 0, end: 9, speaker: 'B', text: 'c' }, { start: 9, end: 11, speaker: 'A', text: 'd' }] },
              ]);
              return {
                rate: A.TARGET_RATE,
                count: ranges.length,
                lengths: ranges.map((x) => Math.round((x.end - x.start) / A.TARGET_RATE)),
                contiguous: ranges.every((x, i) => i === 0 || x.start === ranges[i - 1].end),
                lastEnd: ranges[ranges.length - 1].end,
                total: samples.length,
                byteCapCount: byteCapped.length,
                byteCapSecs: Math.round((byteCapped[0].end - byteCapped[0].start) / A.TARGET_RATE),
                riff: await str(0), wave: await str(8),
                fmtChunk: await str(12), dataChunk: await str(36),
                rateHdr: head.getUint32(24, true), chHdr: head.getUint16(22, true), bits: head.getUint16(34, true),
                dataBytes: head.getUint32(40, true),
                merged: merged.map((s) => [Math.round(s.start), s.speaker, s.text]),
              };
            }""")
            ok(r["rate"] == 16000, "target rate 16 kHz", str(r["rate"]))
            ok(r["count"] == 3, "1250s → 3 chunks", str(r["lengths"]))
            ok(r["lengths"][0] <= 612 and r["lengths"][1] <= 612, "chunks near the 10-minute cap", str(r["lengths"]))
            ok(r["contiguous"] and r["lastEnd"] == r["total"], "chunks are contiguous with no gap", f'{r["lastEnd"]}/{r["total"]}')
            ok(r["byteCapSecs"] <= 115 and r["byteCapCount"] >= 10, "proxy byte cap splits near 3.5MB", f'{r["byteCapCount"]} x {r["byteCapSecs"]}s')
            ok(r["riff"] == "RIFF" and r["wave"] == "WAVE" and r["fmtChunk"] == "fmt " and r["dataChunk"] == "data", "WAV header chunks")
            ok(r["rateHdr"] == 16000 and r["chHdr"] == 1 and r["bits"] == 16, "WAV is mono 16-bit 16 kHz", f'{r["rateHdr"]}/{r["chHdr"]}/{r["bits"]}')
            ok(r["dataBytes"] > 0, "WAV data length written", str(r["dataBytes"]))
            ok(r["merged"][2][0] == 600 and r["merged"][3][0] == 609, "chunk offsets added to timestamps", str(r["merged"]))
            ok([x[1] for x in r["merged"]] == ["k", "c", "c", "k"], "speaker roles carry across chunks", str([x[1] for x in r["merged"]]))

            print("2. Deepgram · Cloudflare 응답 정규화")
            r = await page.evaluate("""async () => {
              const D = await import('/src/services/deepgram.js');
              const C = await import('/src/services/cloudflare.js');
              const dg = D.normalizeDeepgram({ results: { duration: 95, utterances: [
                { start: 0, end: 30, speaker: 0, transcript: '안녕하세요' },
                { start: 30, end: 80, speaker: 1, transcript: '네' },
                { start: 80, end: 95, speaker: 2, transcript: '저도요' } ] } });
              const dgWords = D.normalizeDeepgram({ results: { duration: 9, channels: [{ alternatives: [{ transcript: 'hi', words: [
                { start: 0, end: 1, speaker: 0, word: 'hi' }, { start: 1, end: 2, speaker: 1, word: 'there' } ] }] }] } });
              const cf = C.normalizeCloudflare({ result: { text: '안녕하세요 네', segments: [
                { start: 0, end: 3, text: '안녕하세요' }, { start: 3, end: 6, text: '네' } ] } });
              const cfText = C.normalizeCloudflare({ result: { text: '한 덩어리' } });
              return {
                url: D.deepgramUrl('ko'),
                dg: dg.segments.map((s) => [s.speaker, s.text]),
                dgDur: dg.durationSec,
                words: dgWords.segments.map((s) => [s.speaker, s.text]),
                cf: cf.segments.map((s) => [s.speaker, s.text]),
                cfUnlabeled: cf.unlabeled,
                cfText: cfText.segments.map((s) => s.text),
              };
            }""")
            ok("model=nova-3" in r["url"] and "diarize=true" in r["url"] and "language=ko" in r["url"], "Deepgram URL asks for Nova-3 + diarize", r["url"][:80])
            ok(len(r["dg"]) == 3 and r["dg"][2][0] == "2", "Deepgram utterances keep speaker numbers", str(r["dg"]))
            ok(r["dgDur"] == 95, "Deepgram duration", str(r["dgDur"]))
            ok(len(r["words"]) == 2, "Deepgram words fallback splits by speaker", str(r["words"]))
            ok(r["cf"] and all(s[0] == "u" for s in r["cf"]) and r["cfUnlabeled"], "Cloudflare is honestly unlabeled", str(r["cf"]))
            ok(r["cfText"] == ["한 덩어리"], "Cloudflare text-only response kept", str(r["cfText"]))

            print("3. 엔진 라우팅")
            r = await page.evaluate("""async () => {
              const P = await import('/src/lib/pipeline.js');
              const plans = {
                instant: P.enginePlan({ transport: 'instant' }),
                noTransport: P.enginePlan({}),
                legacyFreeAi: P.enginePlan({ transport: 'puter' }),
                openai: P.enginePlan({ transport: 'byok', apiKey: 'k' }),
                deepgram: P.enginePlan({ transport: 'byok', deepgramKey: 'd' }),
                autoBoth: P.enginePlan({ transport: 'byok', apiKey: 'k', deepgramKey: 'd' }),
                cloudflare: P.enginePlan({ transport: 'byok', cfAccountId: 'a', cfToken: 't' }),
                forcedOpenai: P.enginePlan({ transport: 'byok', sttEngine: 'openai', apiKey: 'k', deepgramKey: 'd' }),
                proxy: P.enginePlan({ transport: 'proxy', sttEngine: 'deepgram' }),
              };
              return Object.fromEntries(Object.entries(plans).map(([k, v]) => [k, [v.engine, v.chunk, v.transport]]));
            }""")
            ok(r["instant"][0] == "instant", "no-login instant mode is the on-device engine", str(r["instant"]))
            ok(r["noTransport"][0] == "instant", "missing transport defaults to instant", str(r["noTransport"]))
            ok(r["legacyFreeAi"][0] == "instant", "legacy free-AI transport falls back to instant (no login)", str(r["legacyFreeAi"]))
            ok(r["openai"][0] == "openai" and r["openai"][1] == "openai", "OpenAI key → OpenAI path", str(r["openai"]))
            ok(r["deepgram"][0] == "deepgram" and r["deepgram"][1] == "deepgram", "Deepgram key → diarized verbatim path", str(r["deepgram"]))
            ok(r["autoBoth"][0] == "deepgram", "auto prefers the diarizing engine", str(r["autoBoth"]))
            ok(r["cloudflare"][0] == "cloudflare", "Cloudflare credentials → fast note path", str(r["cloudflare"]))
            ok(r["forcedOpenai"][0] == "openai", "explicit OpenAI wins", str(r["forcedOpenai"]))
            ok(r["proxy"][0] == "deepgram", "proxy passes the chosen engine", str(r["proxy"]))

            print("4. 청크 전사 · 요청 형태 · 부분 실패 재시도")
            r = await page.evaluate("""async () => {
              window.__calls = [];
              window.__failChunk = 0;
              const makeBuffer = (len) => ({
                length: len,
                numberOfChannels: 1,
                sampleRate: 16000,
                duration: len / 16000,
                getChannelData: () => new Float32Array(len),
              });
              window.OfflineAudioContext = class {
                constructor() {}
                async decodeAudioData() { return makeBuffer(1250 * 16000); }
              };
              window.fetch = async (url, init) => {
                const body = init && init.body;
                const name = body && body.get ? String(body.get('file').name) : '';
                window.__calls.push({ url: String(url), name, engine: body && body.get ? body.get('engine') : '', model: body && body.get ? body.get('model') : '' });
                const idx = window.__calls.length;
                if (name.includes('-p2') && !window.__heal) {
                  return new Response(JSON.stringify({ error: 'boom' }), { status: 500, headers: { 'content-type': 'application/json' } });
                }
                const payload = { duration: 600, segments: [
                  { start: 0, end: 20, speaker: 'A', text: '첫 발화 ' + idx },
                  { start: 20, end: 40, speaker: 'B', text: '둘째 발화 ' + idx } ] };
                return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } });
              };
              const P = await import('/src/lib/pipeline.js');
              const blob = new Blob([new Uint8Array(32000)], { type: 'audio/m4a' });
              const stages = [];
              const settings = { transport: 'byok', apiKey: 'k', sttEngine: 'openai' };
              let first = null;
              try {
                await P.transcribe({ blob, filename: 'session.m4a', settings, lang: 'ko', onStage: (s, i) => stages.push([s, i && i.index]) });
              } catch (e) {
                first = { code: e.code, done: e.partial && e.partial.done, total: e.partial && e.partial.total, state: e.partial && e.partial.state };
              }
              const callsOnFail = window.__calls.length;
              window.__heal = true;
              const resumed2 = await P.transcribe({
                blob, filename: 'session.m4a', settings, lang: 'ko',
                resumeState: first && first.state,
                onStage: (s, i) => stages.push([s, i && i.index]),
              });
              const callsAfter = window.__calls.length;
              const resumedCalls = window.__calls.slice(callsOnFail);
              return {
                first, callsOnFail, callsAfter,
                names: window.__calls.map((c) => c.name),
                engines: [...new Set(window.__calls.map((c) => c.engine))],
                models: [...new Set(window.__calls.map((c) => c.model))],
                segments: resumed2.segments.map((s) => [Math.round(s.start), s.speaker, s.text]),
                chunkCount: resumed2.chunkCount,
                resumedFlag: resumed2.resumed,
                offsets: first && first.state ? first.state.chunks.map((c) => Math.round(c.offsetSec)) : [],
                progress: stages.filter(([s]) => s === 'chunk').length,
                resumedCalls: resumedCalls.length,
              };
            }""")
            ok(r["first"] and r["first"]["code"] == "partial", "failed chunk surfaces a resumable error", str(r["first"] and r["first"]["code"]))
            ok(r["first"] and r["first"]["done"] == 1 and r["first"]["total"] == 3, "partial state knows 1/3 done", str(r["first"]))
            ok(r["callsOnFail"] == 3, "one retry inside the failed chunk, then stop", str(r["callsOnFail"]))
            ok(r["names"][0].endswith("-p1.wav") and r["names"][1].endswith("-p2.wav"), "chunks are sent as 16k WAV parts", str(r["names"]))
            ok(r["models"] == ["gpt-4o-transcribe-diarize"], "OpenAI chunk requests carry model", str(r["models"]))
            ok(r["chunkCount"] == 3 and r["resumedFlag"] is True, "resume reuses the 3 chunks", str([r["chunkCount"], r["resumedFlag"]]))
            ok(r["resumedCalls"] == 2, "resume only sends the remaining parts", str(r["resumedCalls"]))
            ok(r["segments"][2][0] == r["offsets"][1] and r["segments"][4][0] == r["offsets"][2], "merged timestamps use the real chunk offsets", str([r["offsets"], r["segments"]]))
            ok(r["progress"] >= 3, "progress stage fires per chunk", str(r["progress"]))

            print("5. 엔진별 실제 요청 (Deepgram · Cloudflare)")
            r = await page.evaluate("""async () => {
              const P = await import('/src/lib/pipeline.js');
              window.__seen = [];
              const makeBuffer = (len) => ({ length: len, numberOfChannels: 1, sampleRate: 16000, getChannelData: () => new Float32Array(len) });
              window.OfflineAudioContext = class { async decodeAudioData() { return makeBuffer(400 * 16000); } };
              window.fetch = async (url, init) => {
                window.__seen.push({ url: String(url), auth: init && init.headers && (init.headers.Authorization || init.headers.authorization), type: init && init.body && init.body.type });
                if (String(url).includes('deepgram')) {
                  return new Response(JSON.stringify({ results: { duration: 400, utterances: [
                    { start: 0, end: 10, speaker: 0, transcript: '상담자 발화' },
                    { start: 10, end: 20, speaker: 1, transcript: '내담자 발화' },
                    { start: 20, end: 30, speaker: 2, transcript: '보호자 발화' } ] } }), { status: 200, headers: { 'content-type': 'application/json' } });
                }
                return new Response(JSON.stringify({ result: { text: '빠른 정리', segments: [{ start: 0, end: 30, text: '빠른 정리' }] } }), { status: 200, headers: { 'content-type': 'application/json' } });
              };
              const blob = new Blob([new Uint8Array(8000)], { type: 'audio/m4a' });
              const dg = await P.transcribe({ blob, filename: 's.m4a', lang: 'ko', settings: { transport: 'byok', sttEngine: 'deepgram', deepgramKey: 'dg-key' } });
              const cf = await P.transcribe({ blob, filename: 's.m4a', lang: 'ko', settings: { transport: 'byok', sttEngine: 'cloudflare', cfAccountId: 'acc', cfToken: 'tok' } });
              return { seen: window.__seen, dgSegments: dg.segments.map((s) => [s.speaker, s.text]), unlabeled: cf.unlabeled, cfSegments: cf.segments.map((s) => [s.speaker, s.text]) };
            }""")
            ok(any("api.deepgram.com/v1/listen" in s["url"] and "diarize=true" in s["url"] for s in r["seen"]), "Deepgram listen endpoint called with diarize", str([s["url"][:40] for s in r["seen"]]))
            ok(any("Token dg-key" == (s["auth"] or "") for s in r["seen"]), "Deepgram token in header", str([s["auth"] for s in r["seen"]]))
            ok(any("api.cloudflare.com" in s["url"] and "whisper-large-v3-turbo" in s["url"] for s in r["seen"]), "Cloudflare Workers AI endpoint called", str([s["url"][:50] for s in r["seen"]]))
            ok([x[0] for x in r["dgSegments"]] == ["k", "c", "x"], "Deepgram 3 speakers → clinician/client/third role", str(r["dgSegments"]))
            ok(r["unlabeled"] is True and all(x[0] == "u" for x in r["cfSegments"]), "Cloudflare result is marked unlabeled", str(r["cfSegments"]))

            print("6. 다자 화자 라벨 — 모든 내보내기")
            r = await page.evaluate("""async () => {
              const E = await import('/src/lib/export.js');
              const M = await import('/src/lib/modes.js');
              const base = {
                id: 's1', mode: 'counseling', lang: 'ko', client: { label: '어머니', code: '' },
                sessionNo: 1, date: '2026-12-07', time: '10:00', durationLabel: '50분', setting: '대면',
                counselor: '상담자', note: {}, concept: {}, research: {}, structured: {},
                turns: [
                  { id: 't1', t: '00:00', sp: 'k', text: '어머니와 아들, 함께 와 주셨네요.' },
                  { id: 't2', t: '00:10', sp: 'c', text: '네, 요즘 너무 힘들어요.' },
                  { id: 't3', t: '00:20', sp: 'x', text: '제가 보기에도 그래요.' },
                  { id: 't4', t: '00:30', sp: 's4', text: '학교에서도 힘들어했어요.' },
                ],
              };
              const legal = { ...base, mode: 'legal', client: { label: '[의뢰인]', code: '' }, turns: [
                { id: 'l1', t: '00:00', sp: 'k', text: '상담자 발화' },
                { id: 'l2', t: '00:10', sp: 'c', text: '의뢰인 발화' },
                { id: 'l3', t: '00:20', sp: 'x', text: '상대방 발화' } ] };
              const research = { ...base, mode: 'research', client: { label: '[참여자 P01]', code: 'P01' }, turns: [
                { id: 'r1', t: '00:00', sp: 'k', text: '연구자 발화' },
                { id: 'r2', t: '00:10', sp: 'c', text: '참여자1 발화' },
                { id: 'r3', t: '00:20', sp: 'x', text: '참여자2 발화' },
                { id: 'r4', t: '00:30', sp: 's4', text: '참여자3 발화' } ] };
              const md = E.toMarkdown(base, { lang: 'ko', numbering: true });
              const doc = E.toWordHTML(base, { lang: 'ko' });
              const txt = E.toText(base, { lang: 'ko' });
              const js = JSON.parse(E.toJSON(base, { lang: 'ko' }));
              const legalMd = E.toMarkdown(legal, { lang: 'ko' });
              const rMd = E.toMarkdown(research, { lang: 'ko' });
              const rCsv = E.toCodingCSV(research, { lang: 'ko' });
              return {
                md, doc, txt, js, legalMd, rMd, rCsv,
                labels: M.buildSpeakerLabels('counseling', 'ko', base),
                researchLabels: M.buildSpeakerLabels('research', 'ko', research),
                tagP02: M.speakerTag('research', 'ko', 'x', research),
              };
            }""")
            ok("참여자" in r["labels"]["x"] and "참여자 2" in r["labels"]["s4"], "3rd/4th speakers get distinct labels", str(r["labels"]))
            ok("00:20 · 참여자" in r["md"] and "00:30 · 참여자 2" in r["md"], "Markdown verbatim has both extra labels", r["md"][:0] or "")
            ok("00:20 · 내담자" not in r["md"] and "00:30 · 내담자" not in r["md"], "extra speakers are never printed as client")
            ok("참2-1" in r["md"] and "참3-1" in r["md"], "numbering distinguishes extra speakers", "")
            ok("참여자 2" in r["doc"] and "참여자 2" in r["txt"], "Word and TXT carry the extra label")
            ok(r["js"]["turns"][2]["speakerLabel"] == "참여자" and r["js"]["redaction"]["speakers"]["s4"] == "참여자 2", "JSON carries speakerLabel + speakers map", str(r["js"]["turns"][2]["speakerLabel"]))
            ok("[상대방]" in r["legalMd"], "legal third role prints as opposing party in Markdown")
            ok("00:20 · 내담자" not in r["legalMd"], "legal x is not collapsed to client")
            ok(r["tagP02"] == "[참여자 P02]" and r["researchLabels"]["s4"] == "[참여자 P03]", "research extras become P02/P03", str([r["tagP02"], r["researchLabels"]["s4"]]))
            ok("[참여자 P02]" in r["rMd"] and "[참여자 P03]" in r["rMd"], "research Markdown has P02/P03")
            ok("[참여자 P02]" in r["rCsv"], "research CSV speaker column has P02")

            print("7. 화면 · PDF(인쇄 DOM) · 설정 UI")
            # 법률 샘플을 열어 화면과 인쇄 DOM의 3번째 화자를 확인
            await page.evaluate("() => { localStorage.setItem('mg.v2.settings', JSON.stringify({ transport: 'byok', apiKey: '', theme: 'light', character: 'sparrow', mode: 'legal', maskedDefault: true, numberingDefault: true, lang: 'ko' })); }")
            await page.reload()
            await page.wait_for_timeout(600)
            await page.click('[data-action="start:sample"]')
            await page.wait_for_timeout(700)
            body = await page.inner_text("#doc-verbatim")
            ok("[상대방]" in body, "on-screen verbatim shows opposing party", body[:40])
            print_dom = await page.evaluate("""async () => {
              const W = await import('/src/views/work.js');
              const session = {
                id: 's1', mode: 'counseling', lang: 'ko', client: { label: '어머니', code: '' },
                sessionNo: 1, date: '2026-12-07', time: '10:00', durationLabel: '50분', setting: '대면',
                counselor: '상담자', note: {}, concept: {}, research: {}, structured: {},
                turns: [
                  { id: 't1', t: '00:00', sp: 'k', text: '함께 와 주셨네요.' },
                  { id: 't2', t: '00:10', sp: 'c', text: '네.' },
                  { id: 't3', t: '00:20', sp: 'x', text: '제가 보기에도 그래요.' },
                  { id: 't4', t: '00:30', sp: 's4', text: '학교에서도 힘들어했어요.' },
                ],
              };
              return W.printRoot({ session, mode: 'counseling', lang: 'ko', masker: null, numbering: true, noteFormat: 'soap' });
            }""")
            ok("참여자" in print_dom and "참여자 2" in print_dom, "print/PDF DOM shows both extra speaker labels")
            ok("00:20 · 내담자" not in print_dom and "00:30 · 내담자" not in print_dom, "print/PDF never prints an extra speaker as client")

            await page.click('[data-action="modal:settings"]')
            await page.wait_for_timeout(350)
            ok(await page.locator("#set-engine").count() == 1, "settings exposes the engine selector")
            opts = await page.evaluate("() => [...document.querySelectorAll('#set-engine option')].map(o => o.value)")
            ok(opts == ["auto", "deepgram", "cloudflare", "openai"], "four engine options", str(opts))
            await page.select_option("#set-engine", "deepgram")
            await page.wait_for_timeout(350)
            ok(await page.locator("#set-deepgram").count() == 1, "choosing Deepgram reveals its key field")
            ok(await page.locator("#set-key").count() == 0, "OpenAI key field hidden for Deepgram")
            await page.fill("#set-deepgram", "dg-test-key-1234567890")
            await page.click('[data-action="settings:save"]')
            await page.wait_for_timeout(500)
            plain = await page.evaluate("() => localStorage.getItem('mg.v2.settings')")
            ok("dg-test-key" not in (plain or ""), "Deepgram key never in localStorage plaintext")
            vault = await page.evaluate("""() => { const out = []; for (const k of Object.keys(sessionStorage)) if (k.startsWith('mg.')) out.push(k); return out.join(','); }""")
            ok("mg.v3" in vault, "secret stored in the encrypted vault", vault[:60])

            ok(not cons, "0 console errors", json.dumps(cons, ensure_ascii=False)[:250])
            await browser.close()
    finally:
        server.terminate()

    print(f"\n{'=' * 60}\n{sum(1 for c in checks if c[0])}/{len(checks)} checks passed")
    if errors:
        print("FAILED:", json.dumps(errors, ensure_ascii=False, indent=1))
        sys.exit(1)
    print("ALL PASS")


asyncio.run(main())
