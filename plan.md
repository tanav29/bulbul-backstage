## Hackathon plan

**1. Make the live demo bulletproof**

- Pre-record a "golden take" of the opening scene so the first 10 seconds never depend on venue Wi-Fi; keep a fallback video too.
- The demo now needs no key modal because `.env` is loaded — good. Keep a spare key/account in case of rate limits.

**2. Add the one killer interaction: "Retake this line"**
Right now any edit clears the whole mix. If editing or changing a mood re-records **only that line** while the other takes stay pinned, you can demo: play scene → flip a line to Angry → retake just that line → play again in seconds. That is the single most persuasive proof of Bulbul v4 Pro's direction controls and the cheapest to run live.

**3. Show the difference, don't describe it**
Add an A/B toggle: "Flat read" vs "Directed". Hearing the same line once plain and once as `<angry>… [SIGH]</angry>` makes the API value undeniable.

**4. Put the audience in the scene**
Leave 2–3 minutes of the demo for a judge's own line: open Blank stage, type something about the room, cast a voice, add `[LAUGH]`, perform it live.

**5. Show Indic range**
The UI currently records `en-IN` only. Two or three ready scenes in Hindi/Bengali/Tamil — or a one-click language switch in the mood panel — would make this feel like a Sarvam-native product, not a generic TTS app.

**6. Make scenes shareable**
Encode the script in a URL (no backend needed) plus a QR code on the final slide. Judges and the audience can reopen the exact scene after the pitch. Download WAV already exists.

**7. Sharpen the story**
Pitch it as: *"Podcasts, radio ads and audio dramas are recorded line by line because performance is per line. Bulbul v4 Pro lets one API perform each line on its own. Bulbul Backstage is the studio around it."* Then give three concrete users and one number: time or cost from script to finished scene.

**8. Add lightweight proof of scale**
A small stats strip after a take: takes succeeded, total seconds, characters used, wall-clock time, warnings. Cheap to add, makes the project feel production-minded.

**Priority if time is short:** golden cached opening · single-line retake · flat vs directed toggle · one Hindi scene · URL-shared scene. Those five turn a polished demo into a winner.
