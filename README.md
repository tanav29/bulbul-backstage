# Bulbul Backstage

**A radio theatre in your browser, performed on demand by Sarvam's Bulbul v4 Pro.**

You write or pick a scene, cast the voices, light each line with a mood, sprinkle in sound cues, and press **Perform**. Every cue is sent to `bulbul:v4-pro` as its own take, then the finished WAV clips are stitched into one playable, downloadable scene.

---

- [Bul Bul v4 Pro Docs](https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro?referrer=luma#install-the-sdk)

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
5. **It respects the API's rules.** One emotion and at most two sounds per request, under the 500-character limit including tags (live counter on every cue), 90-second timeout, official `sarvamai` SDK, key never hardcoded.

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
npm run build   # type-check + production build into dist/
npm start       # serve API + the built app on http://127.0.0.1:8787
```

## How Bulbul v4 Pro is used

- Model: `bulbul:v4-pro`
- Endpoint: the local Express proxy calls `client.textToSpeech.convert(...)` through the official `sarvamai` SDK (`timeoutInSeconds: 90`, `maxRetries: 1`).
- Each line becomes one request:

  ```text
  <emotion>Line text [SOUND] [SOUND]</emotion>
  ```

  For example: `<happy>You're listening to Backstage Radio! [LAUGH]</happy>`

- Parameters: explicit `speaker`, `language_code: "en-IN"`, `pace`, `pitch`, `speech_sample_rate: 22050`, `output_audio_codec: "wav"`.
- Requests run two at a time. Fatal responses (400/401/402/403/422) stop the run and explain why; a failed line is retried on its own with **Retry missed**.
- Any edit, cast/mood/dial change or scene switch clears the old mix so stale takes are never played.
- Bulbul's `warnings`, if any, are shown on the cue that produced them.

## The 60-second demo

1. Open on **The 2 A.M. Chai Stall**, press play on a pre-recorded take, or hit **Perform scene** and let it record. Point out the **On air** pill and the cue being highlighted as it plays.
2. Select line 2, switch the mood from **Confused** to **Angry**, add `[SIGH]`, press **New take**.
3. Play the new take and ask the room to hear the difference.
4. Switch to **Blank stage**, type a line about someone in the room, cast a voice, add a sound cue, press **Perform scene**.
5. Hit **Download WAV** and show that a real, stitched radio scene just left the browser.

## Architecture

| Path | Role |
| --- | --- |
| `server/index.mjs` | Express proxy: holds the server-side key, validates input, calls Bulbul v4 Pro through `sarvamai`, maps upstream errors, serves `dist/` in production. |
| `src/App.tsx` | App state, recording orchestration (worker pool, abort, retry/new-take), playback, modals, cue rows and panels. |
| `src/data/playbill.ts` | Scene scripts, cast, emotions, sounds and voices. |
| `src/lib/audio.ts` | Payload builder, character counting, WAV decoding/stitching/encoding, peak extraction, time formatting. |
| `src/components/Waveform.tsx` | Canvas waveform: idle, live recording sweep, real peaks, progress, click and keyboard seeking. |
| `src/components/Avatar.tsx` | Four illustrated cast portraits. |
| `src/components/Modal.tsx` | Accessible native `<dialog>` wrapper. |
| `src/styles.css` | The whole visual identity and responsive layout. |

## Status

- Verified live with a real Sarvam key: a three-line Blank stage scene was recorded through the app, stitched into a 15-second playable WAV, played with **On air** highlighting and seeking, and downloaded.
- Verified without a key: key prompts, pending perform, error handling with a rejected key, editing/invalidation, mood/cast/sound controls, limits (500 characters, two sounds), scene presets, responsive layouts and reduced-motion styles.
- Known limits: scenes and edits live in browser memory only (no accounts or database yet); English (India) is the only language wired into the UI; `bulbul:v4-pro` needs a key with access; there is no server-side audio storage, so every new take calls the API again.

## What would make it win

- **Golden cached take** for the opening demo so the first 10 seconds never depend on conference Wi-Fi (and a fallback video).
- **Retake a single line** without clearing the other takes — the most persuasive live demo of mood direction.
- **Shareable scenes** encoded in a URL, and Hindi/Bengali/Tamil presets to show the Indic range.
- **Flat vs. directed A/B toggle** so judges hear exactly what Bulbul v4 Pro's emotion tags add.
- **Stems and SRT export** for podcasters and audio-drama teams.
