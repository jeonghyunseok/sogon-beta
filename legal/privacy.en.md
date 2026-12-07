# Privacy Policy

Effective 7 December 2026 · Version 0.9.3 (free open beta)

Sogon ("the service") is a web application that helps counselors turn a session recording into a verbatim transcript, a progress note and a conceptualization draft. It handles clinical material, so this document starts with what the service does and does not receive.

"The operator" is the person who deploys and runs this copy of the service. The contact address is shown on the page you downloaded it from.

## 1. In short

- The default setting (no-login instant mode) asks for no sign-up, no login and no API key.
- Session audio is transcribed **inside your browser (device)** by default. Audio files are not uploaded anywhere. If you turn on live dictation, the browser or operating system's speech service is used, and that provider's policy applies (audio may leave the device).
- Analysis receives redacted text only, sent to a free AI (Pollinations). If it does not answer or is rate-limited, no text is sent and an on-device rule engine drafts the note.
- Session audio and transcripts are not stored on the operator's servers.
- Draft notes, your API key and your redaction list live only in your browser, encrypted with AES-GCM 256.
- The Puter free AI is used only when you choose it in the settings, and only that path shows a sign-in window once.
- No advertising or behavioural tracking, and no cookie-based profiling.
- During the free beta there is no account, payment or usage database turned on by default.

## 2. What is processed, and why

### 2.1 What you enter in the browser

| Item | Where it lives | Purpose |
|---|---|---|
| Session audio or microphone recording | Your device's memory (on-device transcription by default; no upload) | Produce the verbatim |
| Verbatim, note and conceptualization drafts | Your browser storage (encrypted) | Survive a reload or an accidental close |
| Redaction list (names and words to hide) | Your browser storage (encrypted) | Remove identifiers before sending |
| OpenAI API key (optional) | Your browser storage (encrypted) or memory only | Call OpenAI directly with your own key (BYOK) |
| Display settings (language, text size, model) | Your browser storage (plain, non-sensitive) | Keep the interface as you set it |

### 2.2 What the server processes

- In no-login instant mode the operator's server receives no transcription or analysis request: transcription runs in the browser and analysis goes from the browser to the free AI.
- Only if you choose your own server (proxy): the audio is received, passed to the transcription API and returned, and the temporary copy is deleted (a serverless file system ends with the invocation). Analysis receives redacted text only.
- Access logs: the hosting provider (Vercel) may record standard request metadata (IP address, time, path, status code, user agent) for operations and incident response. Request bodies (audio, text) are not part of those logs.

### 2.3 Where data goes in no-login instant mode

The default setting is **no-login instant mode**.

- **Audio to text**: the audio file is transcribed on this device by a Whisper model running in the browser (downloaded once and cached). The file itself is not sent. Only the model files are downloaded from a public CDN (Hugging Face / jsDelivr); those requests contain no session content.
- **Live dictation**: the browser's built-in speech recognition is used. That feature may rely on the browser or operating system vendor's speech service (for example Google or Apple), so **audio may leave the device** and that vendor's policy applies. To keep audio on the device, leave live dictation off and use file upload (on-device transcription).
- **Text analysis**: only redacted text is sent to the free AI (Pollinations, text.pollinations.ai). On 402, 429, timeout or offline, nothing is sent and the on-device rule engine drafts the note.
- **Puter free AI (optional)**: only when you choose it. A sign-in window appears once and the session stays on Puter's domain.
- To avoid the free AI entirely, choose **your own key (BYOK)**, **your own server**, or instant mode with local analysis.

### 2.4 What is never collected

- No transcript, audio or clinical text in a database.
- No sign-up, so no name, national ID or phone number is requested.
- No advertising identifiers, third-party analytics scripts or social login tracking.

## 3. International transfer and third parties

The service calls the following providers, and only when you start processing in the interface.

| Recipient | Data | Purpose | When and how |
|---|---|---|---|
| Pollinations (text.pollinations.ai, default free AI) | Redacted text | Text generation (note and conceptualization drafts) | From your browser over HTTPS when you press analyze (nothing sent if it fails) |
| Browser/OS speech provider (e.g. Google, Apple) | Microphone audio | Live dictation | When live dictation is on, handled by the browser |
| Hugging Face / jsDelivr (CDN) | Model file requests (no session content) | Download the in-browser transcription model | First file transcription (one download) |
| Puter Technologies (USA, optional) | Audio, redacted text | Free speech recognition and text generation | Only when you choose Puter in the settings |
| OpenAI, L.L.C. (USA) | Audio (transcription), redacted text (analysis) | Speech recognition, text generation | Only when you choose your own key or your own server, over HTTPS |
| Vercel Inc. (USA) | Request bodies (transient), access logs | Web hosting, serverless execution | When you open or use the service |
| Supabase Inc. (USA, optional) | Account email, credit balance, usage counts | Beta credit accounting | Only if the operator turns on accounts |

The operator does not sell or rent this information. Information may be disclosed where a lawful request from authorities applies, to that extent only.

Retention and model-training use by OpenAI are governed by OpenAI's API data policy. The operator names the providers here so you can check their terms.

## 4. Retention

- Server: audio and text are not retained; they are discarded after the request is handled.
- Browser: drafts and keys disappear when the tab closes. With a PIN set, the stored ciphertext cannot be decrypted without that PIN. "Erase everything" deletes it immediately.
- Transcription model cache: model files (tens of MB) may remain in the browser cache. They contain no session content and can be cleared in the browser settings.
- Exported files (Word, Markdown, PDF) are saved on your device; keeping and deleting them is your responsibility.
- Access logs follow the hosting provider's standard retention.

## 5. About client information

Clinical records contain sensitive information about clients. To help with that, the service provides:

- Automatic redaction before sending (phone, email, national ID, card, account numbers, plus names, employers and places you register)
- A pre-flight audit that shows whether any exposure remains
- Immediate de-identification of uploaded file names
- Screen lock (PIN), auto-lock and erase-everything

Redaction is not complete. Audio itself is not redacted at the transcription step, and context can still identify a person. Telling your client that the session is recorded, transcribed and assisted by AI, and obtaining their consent, is the counselor's responsibility. The service provides a consent form for that purpose.

## 6. Your rights

You can, at any time:

- Inspect or delete what your browser holds: Settings → Security → Erase everything
- Keep the API key in memory only: Connection settings → This tab only
- Ask the operator to stop processing or delete data: through the contact on the deployment page

Because the server holds no session data, a server-side deletion request can only cover access logs.

## 7. Security measures

- HTTPS end to end
- AES-GCM 256 for stored values, with PBKDF2-SHA256 (150,000 rounds) key derivation when a PIN is used
- BYOK, so the operator can run the service without holding a secret key; your key goes only to OpenAI
- No database connection in the serverless functions (zero-retention design)

## 8. Children

The service is not directed to children under 14 and does not collect their information directly. If you document sessions with children or adolescents, compliance with guardian consent and your institution's rules is your responsibility.

## 9. Automated decisions

The service makes no automated decision that produces legal effects for you. AI output is a draft; the final judgement and the record remain the counselor's.

## 10. Changes

When this policy changes, the effective date and version are updated here and in the app. Material changes (new data collected, wider sharing) are announced on the app's start screen before they take effect.

## 11. Contact

Questions and access or deletion requests go to:

- Contact: jhs92043@gmail.com
- The app's “Pilot & partnership” screen opens an email to the same address.

During the beta the operator also acts as the privacy contact.
