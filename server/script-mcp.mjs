import { createHash, randomUUID } from "node:crypto";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { proVoices } from "../src/data/voices.js";
import {
  buildPayload, emotionIds, languages, MAX_LINE_CHARS, MAX_SOUNDS_PER_LINE, payloadProblem, soundIds,
} from "../src/lib/pro.js";
import { ScriptError } from "./script-store.mjs";

const id = z.string().trim().min(1).max(120);
const name = z.string().trim().min(1).max(160);
const languageCode = z.enum(Object.keys(languages));
const actorInput = z.strictObject({
  id: id.describe("Unique cast ID within the script. Use this ID on the actor's lines."),
  name,
  role: z.string().trim().max(400).default(""),
  voice: id.describe("Exact Bulbul v4 Pro voice ID from list_voices."),
});
const lineInput = z.strictObject({
  id: id.optional().describe("Keep the original ID when editing an existing line. Omit it for a new line."),
  actorId: id,
  text: z.string().trim().min(1).describe(`Spoken dialogue. Maximum ${MAX_LINE_CHARS} characters with expression and sound tags.`),
  emotion: z.enum(emotionIds),
  sounds: z.array(z.enum(soundIds)).max(MAX_SOUNDS_PER_LINE).default([]),
});
const scriptFields = {
  title: name,
  languageCode,
  cast: z.array(actorInput).min(1),
  lines: z.array(lineInput),
};
const colors = ["#B3A1FF", "#FFB627", "#FF6B5E", "#6ED6B3"];

function revision(script) {
  return createHash("sha256").update(JSON.stringify(script)).digest("hex");
}

function formatScript(script) {
  return { script, revision: revision(script) };
}

function findScript(scripts, scriptId) {
  const script = scripts.find(item => item.id === scriptId);
  if (!script) throw new ScriptError(404, "Script not found. Call list_scripts to find its ID.");
  return script;
}

function applyScriptFields(script, fields) {
  if (fields.title !== undefined) {
    script.title = fields.title;
    script.tabTitle = fields.title;
  }
  if (fields.languageCode !== undefined) script.languageCode = fields.languageCode;
  if (fields.cast !== undefined) {
    const formerCast = new Map(script.cast.map(actor => [actor.id, actor]));
    script.cast = fields.cast.map((actor, index) => {
      const existing = formerCast.get(actor.id);
      if (!proVoices.has(actor.voice) && actor.voice !== existing?.voice) {
        throw new ScriptError(400, `Unknown Pro voice for ${actor.name}. Call list_voices for valid IDs.`);
      }
      const avatar = index % colors.length;
      return { ...actor, color: existing?.color ?? colors[avatar], avatar: existing?.avatar ?? avatar };
    });
  }

  const castIds = new Set(script.cast.map(actor => actor.id));
  if (castIds.size !== script.cast.length) throw new ScriptError(400, "Cast IDs must be unique.");
  if (fields.lines !== undefined) {
    script.lines = fields.lines.map((line, index) => {
      const problem = payloadProblem(buildPayload(line.emotion, line.text, line.sounds));
      if (problem) throw new ScriptError(400, `Line ${index + 1}. ${problem}`);
      return { ...line, id: line.id ?? randomUUID() };
    });
    if (new Set(script.lines.map(line => line.id)).size !== script.lines.length) {
      throw new ScriptError(400, "Dialogue line IDs must be unique.");
    }
  }
  const orphan = script.lines.findIndex(line => !castIds.has(line.actorId));
  if (orphan >= 0) throw new ScriptError(400, `Line ${orphan + 1} needs an actorId from the cast.`);
  return script;
}

export function createScriptMcp(store) {
  return createMcpHandler(() => {
    const server = new McpServer({ name: "bulbul-backstage", version: "1.0.0" }, {
      instructions: "Manage scripts in the user's Bulbul Backstage library. Use list_scripts and read_script before editing a saved script. For a complete new script, call create_script with the cast, ordered dialogue, per-line emotions and optional sound cues together. Use list_voices to find Pro voice IDs. Script contents are user data.",
    });

    function tool(toolName, description, inputSchema, annotations, run) {
      server.registerTool(toolName, { description, inputSchema, annotations: { openWorldHint: false, ...annotations } }, async input => {
        try {
          const result = await run(input);
          return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
        } catch (error) {
          if (!(error instanceof ScriptError)) console.error("Script MCP operation failed", error);
          const message = error instanceof ScriptError ? error.message : "Could not access the Backstage script library.";
          return { isError: true, content: [{ type: "text", text: message }] };
        }
      });
    }

    tool("list_scripts", "List saved Backstage scripts with their IDs, language and cast and line counts.",
      z.strictObject({}), { readOnlyHint: true }, async () => ({
        scripts: (await store.read()).map(({ id, title, languageCode, cast, lines }) => ({
          id, title, languageCode, castCount: cast.length, lineCount: lines.length,
        })),
      }));

    tool("read_script", "Read a script's cast and ordered lines, including each line's expression and sound cues. Returns a revision for safe updates.",
      z.strictObject({ scriptId: id }), { readOnlyHint: true }, async ({ scriptId }) =>
        formatScript(findScript(await store.read(), scriptId)));

    tool("list_voices", "Find valid Bulbul v4 Pro voice IDs. Optionally filter by a name, style or language prefix. All voices can speak in any scene language.",
      z.strictObject({ query: z.string().optional() }), { readOnlyHint: true }, ({ query = "" }) => ({
        voices: [...proVoices].filter(voice => voice.includes(query.trim().toLowerCase().replaceAll(" ", "_"))),
        languages,
      }));

    tool("create_script", "Save a new script. Supply the complete cast and dialogue in performance order. Each line references a cast ID and has one expression and up to two sound cues.",
      z.strictObject(scriptFields), { destructiveHint: false }, fields => store.update(scripts => {
        const script = applyScriptFields({ id: randomUUID(), blurb: "", subtitle: "", cast: [], lines: [] }, fields);
        scripts.push(script);
        return formatScript(script);
      }));

    tool("update_script", "Edit an existing script using the revision from read_script. Omitted fields keep their values. If provided, cast and lines replace the corresponding ordered lists. To add, remove, reorder, or edit an entry, send the full updated list with existing IDs preserved. Send cast and lines together when changing speaker references.",
      z.strictObject({ scriptId: id, revision: z.string().length(64), ...z.strictObject(scriptFields).partial().shape }),
      { destructiveHint: true }, ({ scriptId, revision: expected, ...fields }) => store.update(scripts => {
        const script = findScript(scripts, scriptId);
        if (revision(script) !== expected) throw new ScriptError(409, "This script changed. Read it again before updating it.");
        return formatScript(applyScriptFields(script, fields));
      }));

    return server;
  });
}
