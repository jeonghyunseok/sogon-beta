# Privacy Policy

Effective 6 December 2026 · Version 0.9 (free open beta)

Sogon ("the service") is a web application that helps counselors turn a session recording into a verbatim transcript, a progress note and a conceptualization draft. It handles clinical material, so this document starts with what the service does and does not receive.

"The operator" is the person who deploys and runs this copy of the service. The contact address is shown on the page you downloaded it from.

## 1. In short

- Session audio and transcripts are not stored on the operator's servers. They are discarded as soon as the request is processed.
- Draft notes, your API key and your redaction list live only in your browser, encrypted with AES-GCM 256.
- Analysis receives redacted text only. Audio is sent once, for transcription, and is not redacted.
- The default engine is a free AI (Puter.js) that needs no key; those calls go from your browser straight to that service and never through the operator's server.
- No advertising or behavioural tracking, and no cookie-based profiling.
- During the free beta there is no account, payment or usage database turned on by default.

## 2. What is processed, and why

### 2.1 What you enter in the browser

| Item | Where it lives | Purpose |
|---|---|---|
| Session audio or microphone recording | Your device's memory, sent for transcription | Produce the verbatim |
| Verbatim, note and conceptualization drafts | Your browser storage (encrypted) | Survive a reload or an accidental close |
| Redaction list (names and words to hide) | Your browser storage (encrypted) | Remove identifiers before sending |
| OpenAI API key (optional) | Your browser storage (encrypted) or memory only | Call OpenAI directly with your own key (BYOK) |
| Display settings (language, text size, model) | Your browser storage (plain, non-sensitive) | Keep the interface as you set it |

### 2.2 What the server processes

- Transcription: the audio is received, passed to the OpenAI transcription API, and the response is returned. Temporary copies are deleted; nothing is kept on disk. Serverless functions have an ephemeral file system that ends with the invocation.
- Analysis: already-redacted text is received and passed to the OpenAI chat completions API.
- Access logs: the hosting provider (Vercel) may record standard request metadata (IP address, time, path, status code, user agent) for operations and incident response. Request bodies (audio, text) are not part of those logs.

### 2.3 When you use the free AI (Puter.js)

The default engine is the **free AI (Puter.js), which needs no key**. In that mode:

- Audio and redacted text go **from your browser straight to Puter's free AI service**, not through the operator's server.
- A free sign-in window appears once; that session stays in cookies and storage on Puter's domain.
- The operator neither receives nor stores the request bodies on this path. Puter's own terms and privacy policy govern its processing.
- If you would rather not use it, switch to **your own key (BYOK)** or **your own server** in the settings.

### 2.4 What is never collected

- No transcript, audio or clinical text in a database.
- No sign-up, so no name, national ID or phone number is requested.
- No advertising identifiers, third-party analytics scripts or social login tracking.

## 3. International transfer and third parties

The service calls the following providers, and only when you start processing in the interface.

| Recipient | Data | Purpose | When and how |
|---|---|---|---|
| Puter Technologies (USA, default free AI) | Audio, redacted text | Free speech recognition and text generation | From your browser when you press the processing button |
| OpenAI, L.L.C. (USA) | Audio (transcription), redacted text (analysis) | Speech recognition, text generation | Only when you choose your own key or your own server, over HTTPS |
| Vercel Inc. (USA) | Request bodies (transient), access logs | Web hosting, serverless execution | When you open or use the service |
| Supabase Inc. (USA, optional) | Account email, credit balance, usage counts | Beta credit accounting | Only if the operator turns on accounts |

The operator does not sell or rent this information. Information may be disclosed where a lawful request from authorities applies, to that extent only.

Retention and model-training use by OpenAI are governed by OpenAI's API data policy. The operator names the providers here so you can check their terms.

## 4. Retention

- Server: audio and text are not retained; they are discarded after the request is handled.
- Browser: drafts and keys disappear when the tab closes. With a PIN set, the stored ciphertext cannot be decrypted without that PIN. "Erase everything" deletes it immediately.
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

Questions and access or deletion requests go to the operator contact shown on the deployment page. During the beta the operator also acts as the privacy contact.
