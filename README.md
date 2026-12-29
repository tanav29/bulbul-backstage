# Bulbul Backstage

**A radio theatre in your browser, performed on demand by Sarvam's Bulbul v4 Pro.**

You write or pick a scene, cast the voices, light each line with a mood, sprinkle in sound cues, and press **Perform**. Every cue is sent to `bulbul:v4-pro` as its own take, then the finished WAV clips are stitched into one playable, downloadable scene.

---

See the [Bulbul v4 Pro guide](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro) and [REST reference](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api-reference/text-to-speech/convert).

## What is it for?

Bulbul Backstage is a creative studio built around the idea that **voice is a performance, not a paragraph**. Instead of pasting a wall of text into a single TTS call, it gives you the things a radio director actually uses:

- **A cast** — multiple voices in one scene, each line cast to whoever should say it.
- **Mood lighting** — one emotion tag per line (`happy`, `sad`, `angry`, `fear`, `confused`, `lust`, `whisper`, `shout`).
- **Sound cues** — up to two non-speech tags per line (`[LAUGH]`, `[CRY]`, `[SIGH]`, `[COUGH]`).
- **Stage dials** — pace and pitch for the whole performance.
- **A finished artifact** — takes are stitched with a 0.2-second breath between lines into one WAV you can play, seek through and download.

That makes it useful for:

- **Audio drama and fiction podcasters** who want a full multi-voice scene without booking a studio.
- **Indie brands and creators** prototyping radio spots, reel voiceovers or skits in minutes.
- **Teachers and language learners** turning dialogue into expressive, listenable scenes in Indian languages.
- **Game masters, interactive-fiction writers and storytellers** giving characters distinct voices and moods.
- **Publishers** turning scripts or stories into multi-voice audio with a repeatable pipeline.

The four bundled scenes are a demo of that range: a late-night chai stall comedy, a train to Varanasi, a monsoon mystery and a blank stage for the audience to write on.

## Why it is a strong hackathon project

1. **It is not a TTS wrapper.** It is designed around the specific strengths of Bulbul v4 Pro: per-request emotion tags, sound tags, multi-voice direction and long-form takes. The product gets *better* as the model's expressive controls get richer.
2. **It is immediately understandable and fun.** Everyone has listened to a radio play. The metaphor (playbill, cast, mood lighting, stage desk, ON AIR) explains the product in one glance.
3. **The demo is the product.** You can build a brand-new scene live in front of judges and hear the difference between a flat read and a directed performance in under a minute.
4. **It shows real engineering, not just an API call.** Per-line request orchestration with a two-worker pool, fatal-error abort, retry-only-missing-takes, client-side WAV decoding + stitching + encoding, waveform peaks, click/keyboard seeking and a responsive three-breakpoint stage.
5. **It respects the API's rules.** One emotion and at most two sounds per request, within the 500-character limit including tags (live counter on every cue), 90-second timeout, official `sarvamai` SDK, key never hardcoded.

## Run it

Requires Node.js 20+.

```powershell
npm install

# Option A: put your key in .env (already gitignored)
# .env
# SARVAM_API_KEY=your_sarvam_key_here

npm run dev
```

Then open <http://127.0.0.1:5173>.

The dev script watches `server/` for code changes. If you add or change `.env`, restart `npm run dev` so the proxy picks up the new key.

**Option B:** no `.env` needed — click **Add API key** in the app (or just hit **Perform**). The key is kept only in this tab's `sessionStorage` and sent to the local proxy server, which forwards it to Sarvam. It is never written into the project.

> Bulbul v4 Pro is limited-access: your Sarvam account must have it enabled. Errors (bad key, out of credits, Pro not enabled, rate limit, busy, timeout) are mapped to plain-language messages on the cues and dock.

Other scripts:

```powershell
npm test        # Pro catalog, validation, splitting and mocked SDK requests
npm run build   # type-check + production build into dist/
npm start       # serve API + the built app on http://127.0.0.1:8787
```

## Deploy to Vercel

Import this repository into Vercel using the Vite preset. No external storage setup is needed. Scripts on the deployed site are saved in each visitor's browser, separate from the local `data/scripts.json`. They remain on that browser and site address, and are lost if its site data is cleared; they do not sync across devices or browsers.

Visitors can enter their own Sarvam API key in the app; there is no need to set `SARVAM_API_KEY` in Vercel. The key stays in the browser tab's session storage and is sent to the server for performances. Bulbul v4 Pro must be enabled for each visitor's key. The function is configured for up to 300 seconds; check that your Vercel plan supports this duration.

Agent access via MCP remains available only when running locally; the serverless deployment does not expose an MCP endpoint.

## Manage scripts from Codex or Claude Code

Start Backstage and open **Agent access** in the toolbar. Choose **Enable access**, then run the command for your agent in a terminal on the same computer. The dialog shows the actual URL if you use a custom port.

```powershell
# Codex
codex mcp add bulbul-backstage --url http://127.0.0.1:8787/mcp

# Claude Code, from the project where you use the agent
claude mcp add --transport http bulbul-backstage http://127.0.0.1:8787/mcp
```

Start a new agent session and ask, for example, “Use Bulbul Backstage to write a six-line Hindi mystery. Cast a conductor and a passenger, direct each line, and save it as a new script.” The browser library picks up saved agent changes automatically. Open the script to edit or perform it.

The agent can list and read scripts, look up Pro voice IDs, and create or update titles, language, cast, dialogue, expressions, and sound cues. Script editing requires no Sarvam API key. Choose **Disable access** to disconnect agents. Access starts disabled whenever the Backstage server restarts.

## Direct a scene

1. **Set the language** in Scene settings. On mobile, open the sliders on a line. Choose the main language of the text. All 11 languages are available, including Odia (`od-IN`) and Malayalam (`ml-IN`).
2. **Choose a voice** with the pencil next to a character under Cast. Search by name, style, language or ID. The use-case filter covers 24 categories, including whispers, suspense, conversation and narration. A voice’s language label describes the persona. You can use it with any scene language.
3. **Write for speech.** Use the native script for Indian names and places, even in English dialogue. Spell out dates that could be ambiguous. A comma gives a brief pause, three dots suggest hesitation and a line break gives a longer pause.
4. **Direct one emotion per line.** Keep important sentences separate, especially for whispers. Place the cursor in the dialogue and use **Insert at cursor** to add a sound there; the direction panel buttons append sounds at the end. You can also type a cue such as `Wait... [SIGH] I forgot.`. All cues share a limit of two per take. Avoid HTML, Markdown and stage directions that could be read aloud.
5. **Check the length.** A take can contain 500 characters including the emotion and sounds. **Split line** divides longer dialogue at sentence boundaries, preserves the character and mood, and keeps appended sounds on the final part. If a single sentence is too long, shorten it or add a sentence break. Each new line is a separate take.
6. **Listen before publishing.** Review the result for missed words or sounds. Disclose AI-generated speech if listeners could mistake it for a real person.

The [voice recommendations](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro#voices-by-use-case) cover 119 distinct voices. The full picker contains 222 Pro-compatible IDs. The [sample library](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/voices#bulbul-v4-flash-voices) uses Flash recordings, so delivery may differ. The editor and proxy exclude the 39 Flash-only additions from December 2026. Older saved scripts retain their voice IDs and prompt for a replacement if needed.

## How Bulbul v4 Pro is used

- Model: `bulbul:v4-pro`
- Endpoint: the local Express proxy calls `client.textToSpeech.convert(...)` through the official `sarvamai` SDK (`timeoutInSeconds: 90`, `maxRetries: 1`). The SDK is pinned to `1.1.27-alpha.1` as specified in the Pro guide.
- Each line becomes one request:

  ```text
  <emotion>Line text [SOUND] [SOUND]</emotion>
  ```

  For example: `<happy>You're listening to Backstage Radio! [LAUGH]</happy>`

- Parameters: explicit `speaker`, the scene’s `language_code`, `pace` (0.5–2.0), `pitch` (−0.5–0.5), `speech_sample_rate: 22050`, `output_audio_codec: "wav"`.
- Requests run two at a time. Validation, access, credit and rate-limit errors stop the queue. If Sarvam supplies a `Retry-After` delay on a busy response, the editor pauses retries. **Retry missed** keeps successful takes.
- Changing dialogue, voice, mood, cues, language, pace, pitch or script clears the old mix so stale takes are never played.
- Warnings and available request IDs appear on the affected line. Include the request ID when asking Sarvam support for help.

## The 60-second demo

1. Open on **The 2 A.M. Chai Stall**, hit **Perform scene** and let it record. Point out the **On air** pill and the cue being highlighted as it plays.
2. Select line 2, switch the mood from **Happy** to **Angry**, add `[SIGH]`, press **Perform scene**.
3. Play the new take and ask the room to hear the difference.
4. Create a script using **+** next to Scripts, type a line about someone in the room, cast a voice, add a sound cue, press **Perform scene**.
5. Hit **Download** and show that a real, stitched radio scene just left the browser.

## Architecture

| Path | Role |
| --- | --- |
| `server/index.mjs` | Express proxy: holds the server-side key, validates input, calls Bulbul v4 Pro through `sarvamai`, maps upstream errors, serves `dist/` in production. |
| `src/App.tsx` | App state, recording orchestration (worker pool, abort, retry/new-take), playback, modals, cue rows and panels. |
| `src/data/playbill.ts` | Bundled scripts, characters, emotions and sounds. |
| `src/data/voices.js` | Shared Pro voice IDs and use-case recommendations. |
| `src/lib/pro.js` | Shared limits, languages, payload building, validation and sentence splitting. |
| `src/lib/audio.ts` | WAV decoding, stitching and encoding, peak extraction and time formatting. |
| `src/components/Waveform.tsx` | Canvas waveform: idle, live recording sweep, real peaks, progress, click and keyboard seeking. |
| `src/components/Avatar.tsx` | Four illustrated cast portraits. |
| `src/components/Modal.tsx` | Accessible native `<dialog>` wrapper. |
| `src/styles.css` | The whole visual identity and responsive layout. |

## Status

- Verified live with a real Sarvam key: a three-line Blank stage scene was recorded through the app, stitched into a 15-second playable WAV, played with **On air** highlighting and seeking, and downloaded.
- Verified without a key: key prompts, pending perform, error handling with a rejected key, editing/invalidation, mood/cast/sound controls, limits (500 characters, two sounds), scene presets, responsive layouts and reduced-motion styles.
- Known limits: scripts, language and cast are saved to the local server’s `data/scripts.json`. Pace, pitch and audio are session-only. Pro needs an enabled key. Each new take calls the API again.

## What would make it win

- **Golden cached take** for the opening demo so the first 10 seconds never depend on conference Wi-Fi (and a fallback video).
- **Retake a single line** without clearing the other takes — the most persuasive live demo of mood direction.
- **Shareable scenes** encoded in a URL, and Hindi/Bengali/Tamil presets to show the Indic range.
- **Flat vs. directed A/B toggle** so judges hear exactly what Bulbul v4 Pro's emotion tags add.
- **Stems and SRT export** for podcasters and audio-drama teams.
