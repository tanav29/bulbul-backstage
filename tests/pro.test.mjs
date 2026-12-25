import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { SarvamAI } from "sarvamai";
import { app } from "../server/index.mjs";
import { proVoices, recommendations } from "../src/data/voices.js";
import { buildPayload, languages, payloadProblem, splitDialogue } from "../src/lib/pro.js";

test("catalog contains only Pro personas and excludes the Flash additions", () => {
  const all = Object.values(SarvamAI.TextToSpeechSpeaker).filter(id => id.includes("_"));
  assert.equal(proVoices.size, 222);
  assert.equal(new Set(Object.values(recommendations).flat()).size, 119);
  assert.deepEqual([...proVoices].filter(id => !all.includes(id)), []);
  const excluded = all.filter(id => !proVoices.has(id));
  assert.equal(excluded.length, 39);
  assert.ok(excluded.every(id => /_(or|ml|kn|ta|te)_/.test(id)));
  assert.ok(proVoices.has("aravind_ta_suspense"));
  assert.ok(!proVoices.has("arun_ta_customer"));
  assert.equal(Object.keys(languages).length, 11);
});

test("validates the final text, including inline and button cues", () => {
  assert.equal(payloadProblem(buildPayload("happy", "Hi! [LAUGH] Hello!", ["SIGH"])), null);
  assert.equal(payloadProblem(buildPayload("happy", "a".repeat(485), [])), null);
  for (const text of [
    buildPayload("happy", "a".repeat(486), []),
    buildPayload("fear", "Hi [SIGH]", ["CRY", "COUGH"]),
    "<sad>[CRY]</sad>", "<happy><sad>Oops</sad></happy>", "<speak>Hello</speak>",
    "Oops [laugh]", "Hi [YAWN]", "Hello [/LAUGH]",
  ]) assert.ok(payloadProblem(text), text);
});

test("splits on sentence boundaries and keeps cues in their original order", () => {
  const first = "Hello [SIGH] " + "a".repeat(280) + ".";
  const last = "Welcome " + "b".repeat(255) + ".";
  const line = { emotion: "happy", sounds: ["LAUGH"], text: first + " " + last };
  assert.deepEqual(splitDialogue(line, "od-IN"), [first, last]);
  assert.equal(splitDialogue({ ...line, text: "a".repeat(600) }, "en-IN"), null);
});

test("proxy validates locally and uses the real SDK with mocked HTTP", async t => {
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const localFetch = globalThis.fetch;
  const calls = [];
  let status = 200;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body), headers: new Headers(options.headers) });
    if (status !== 200) return Response.json({ request_id: "test-error" }, { status, headers: { "Retry-After": "1" } });
    return Response.json({ audios: ["YWJj"], request_id: "test-id", warnings: ["Check delivery"] });
  });
  const input = { speaker: "aparna_en_companion", language_code: "od-IN", text: "<happy>ନମସ୍କାର!</happy>", pace: 2, pitch: -0.5 };
  const post = patch => localFetch(`http://127.0.0.1:${server.address().port}/api/perform`, {
    method: "POST", headers: { "Content-Type": "application/json", "x-sarvam-key": "test-only" },
    body: JSON.stringify({ ...input, ...patch }),
  });
  for (const patch of [
    { speaker: "shubh" }, { speaker: "arun_ta_customer" }, { language_code: "or-IN" },
    { pitch: 0.51 }, { pace: 0.49 }, { text: "[SIGH]" }, { text: "Hi [YAWN]" },
  ]) assert.equal((await post(patch)).status, 400);
  assert.equal(calls.length, 0);
  const response = await post({});
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "https://api.sarvam.ai/text-to-speech");
  assert.equal(calls[0].headers.get("api-subscription-key"), "test-only");
  assert.deepEqual(calls[0].body, {
    ...input, model: "bulbul:v4-pro", speech_sample_rate: 22050, output_audio_codec: "wav",
  });
  assert.deepEqual(await response.json(), {
    audio: "YWJj", mime: "audio/wav", requestId: "test-id", warnings: ["Check delivery"],
  });
  for (status of [403, 402, 422, 429]) {
    const result = await post({});
    assert.equal(result.status, status);
    assert.equal((await result.json()).requestId, "test-error");
    if (status === 429) assert.equal(result.headers.get("Retry-After"), "1");
  }
});
