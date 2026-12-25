import "dotenv/config";
import express from "express";
import { existsSync } from "node:fs";
import { readFile, writeFile, rename, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SarvamAIClient } from "sarvamai";
import { proVoices } from "../src/data/voices.js";
import { languages, payloadProblem, paceRange, pitchRange } from "../src/lib/pro.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const distDir = path.join(rootDir, "dist");
const PORT = Number(process.env.PORT) || 8787;
const MODEL = "bulbul:v4-pro";

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "5mb" }));

const scriptsFile = path.join(rootDir, "data", "scripts.json");
app.get("/api/scripts", async (_req, res) => {
  try {
    res.json(JSON.parse(await readFile(scriptsFile, "utf8")));
  } catch (error) {
    if (error.code === "ENOENT") return res.json(null);
    console.error("Could not read scripts:", error);
    return res.status(500).json({ message: "Could not load scripts." });
  }
});
app.put("/api/scripts", async (req, res) => {
  if (!Array.isArray(req.body)) return res.status(400).json({ message: "Expected a list of scripts." });
  try {
    await mkdir(path.dirname(scriptsFile), { recursive: true });
    const temp = `${scriptsFile}.${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`;
    await writeFile(temp, JSON.stringify(req.body, null, 2), "utf8");
    await rename(temp, scriptsFile);
    return res.json({ ok: true });
  } catch (error) {
    console.error("Could not save scripts:", error);
    return res.status(500).json({ message: "Could not save scripts." });
  }
});

app.get("/api/config", (_req, res) => {
  res.json({
    hasServerKey: Boolean(process.env.SARVAM_API_KEY?.trim()),
    model: MODEL,
  });
});

app.post("/api/perform", async (req, res) => {
  const headerKey = req.get("x-sarvam-key")?.trim();
  const apiKey = headerKey || process.env.SARVAM_API_KEY?.trim();

  if (!apiKey) {
    return res.status(401).json({
      error: "missing_key",
      message: "Add a Sarvam API key to record this scene.",
    });
  }

  const body = req.body ?? {};
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const speaker = typeof body.speaker === "string" ? body.speaker.trim() : "";
  const { language_code: languageCode = "en-IN", pace = 1, pitch = 0 } = body;
  const problem = payloadProblem(text);
  if (problem) return res.status(400).json({ error: "invalid_text", message: problem });
  if (!proVoices.has(speaker)) {
    return res.status(400).json({
      error: "invalid_speaker",
      message: "Choose a Bulbul v4 Pro voice in Cast. Flash-only voices cannot record this scene.",
    });
  }
  if (typeof languageCode !== "string" || !Object.hasOwn(languages, languageCode)) {
    return res.status(400).json({
      error: "invalid_language",
      message: "Choose a supported language in Scene settings.",
    });
  }
  for (const [label, value, range] of [["Pace", pace, paceRange], ["Pitch", pitch, pitchRange]]) {
    if (!Number.isFinite(value) || value < range.min || value > range.max) {
      return res.status(400).json({
        error: "invalid_setting",
        message: `${label} must be a number from ${range.min} to ${range.max}.`,
      });
    }
  }

  const client = new SarvamAIClient({
    apiSubscriptionKey: apiKey,
    timeoutInSeconds: 90,
    maxRetries: 1,
  });

  try {
    const response = await client.textToSpeech.convert({
      text,
      language_code: languageCode,
      model: MODEL,
      speaker,
      pace,
      pitch,
      speech_sample_rate: 22050,
      output_audio_codec: "wav",
    });

    if (response.warnings?.length) {
      console.warn("[perform]", { requestId: response.request_id, warnings: response.warnings });
    }
    const audio = response.audios?.[0];
    if (!audio) {
      return res.status(502).json({
        error: "empty_audio",
        message: "Bulbul returned no audio for that line. Try performing it again.",
        requestId: response.request_id ?? null,
      });
    }

    return res.json({
      audio,
      mime: "audio/wav",
      requestId: response.request_id ?? null,
      warnings: response.warnings ?? [],
    });
  } catch (err) {
    return handleSarvamError(err, res);
  }
});

function handleSarvamError(err, res) {
  const status = err?.name === "SarvamAITimeoutError" ? 504 : Number(err?.statusCode) || 502;
  const requestId = err?.requestId ?? parseRequestId(err?.body) ?? null;
  const upstream = upstreamMessage(err);

  const notes = {
    400: { error: "bad_request", message: upstream || "Bulbul v4 Pro rejected that request (400). Check the line and voice." },
    401: { error: "bad_key", message: "That API key was not accepted (401). Check it, then try again." },
    402: { error: "out_of_credits", message: "This Sarvam account is out of credits (402). Top up to keep performing." },
    403: { error: "bad_key", message: "Sarvam rejected that API key (403). Check it, then try again." },
    404: { error: "not_found", message: upstream || "Sarvam could not find that resource (404)." },
    422: { error: "pro_not_enabled", message: "This account does not have Bulbul v4 Pro enabled (422). Ask your Sarvam contact to switch it on for your key." },
    429: { error: "rate_limited", message: "Sarvam is rate-limiting this key (429). Give it a few seconds, then retry the missing lines." },
    503: { error: "busy", message: "Bulbul v4 Pro is busy right now (503). Wait a moment and retry." },
    504: { error: "timeout", message: "Bulbul v4 Pro took too long on that line (504). Retry it on its own." },
  };

  const note = notes[status] ?? {
    error: status === 502 ? "unreachable" : "upstream_error",
    message:
      status >= 500
        ? `Bulbul v4 Pro had a rough take (${status}). Retry that line in a moment.`
        : upstream || `The request failed (${status}).`,
  };

  if (status >= 500 && status !== 503 && status !== 504) {
    console.error(`[perform] request ${requestId ?? "unknown"} failed with ${status}`);
  }

  const retryAfter = err?.rawResponse?.headers?.get("Retry-After");
  if (retryAfter && [429, 503, 504].includes(status)) {
    res.set("Retry-After", retryAfter);
  }
  return res.status(status).json({ ...note, requestId });
}

function upstreamMessage(err) {
  const body = err?.body;
  if (body && typeof body === "object") {
    if (typeof body.message === "string") return body.message.slice(0, 300);
    if (typeof body.detail === "string") return body.detail.slice(0, 300);
    if (typeof body.error === "object" && typeof body.error?.message === "string") {
      return body.error.message.slice(0, 300);
    }
    if (typeof body.error === "string") return body.error.slice(0, 300);
  }
  if (typeof err?.message === "string" && !/timeout/i.test(err.message)) {
    return err.message.slice(0, 300);
  }
  if (err?.name === "SarvamAITimeoutError" || /timeout/i.test(err?.message ?? "")) {
    return "Bulbul v4 Pro took too long to answer (timeout after 90 seconds). Retry this line.";
  }
  return "";
}

function parseRequestId(body) {
  if (body && typeof body === "object") {
    if (typeof body.request_id === "string") return body.request_id;
    if (typeof body.requestId === "string") return body.requestId;
  }
  return null;
}

if (existsSync(path.join(distDir, "index.html"))) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method === "GET" && !req.path.startsWith("/api/")) {
      return res.sendFile(path.join(distDir, "index.html"));
    }
    return next();
  });
}

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "not_found", message: "Unknown API route." });
});

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`Bulbul Backstage API listening on http://127.0.0.1:${PORT}`);
  });
}
