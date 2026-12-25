import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import express from "express";
import { createScriptRouter } from "../server/script-routes.mjs";

async function rpcResult(response) {
  if (!response.headers.get("content-type")?.startsWith("text/event-stream")) return response.json();
  const stream = await response.text();
  const message = stream.split(/\r?\n/).find(line => line.startsWith("data:"));
  assert.ok(message, stream);
  return JSON.parse(message.slice(5));
}

test("MCP access is opt-in and shares scripts safely with the editor", async t => {
  const dir = await mkdtemp(path.join(tmpdir(), "backstage-mcp-"));
  const app = express();
  app.use(express.json(), createScriptRouter(path.join(dir, "scripts.json")));
  const server = app.listen(0, "127.0.0.1");
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await rm(dir, { recursive: true, force: true });
  });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  const request = (route, method, data, headers = {}) => fetch(base + route, {
    method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(data),
  });
  let requestId = 0;
  const rpc = (method, params, headers = {}) => request("/mcp", "POST", {
    jsonrpc: "2.0", id: ++requestId, method, params,
  }, {
    Accept: "application/json, text/event-stream", "MCP-Protocol-Version": "2025-11-25", ...headers,
  });
  const setAccess = enabled => request("/api/agent-access", "PUT", { enabled });
  const tool = async (name, args = {}) => {
    const response = await rpc("tools/call", { name, arguments: args });
    assert.equal(response.status, 200);
    const data = await rpcResult(response);
    assert.equal(data.error, undefined, JSON.stringify(data));
    return data.result;
  };

  const init = { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "test", version: "1.0.0" } };
  assert.equal((await rpc("initialize", init)).status, 403);
  assert.equal((await request("/api/agent-access", "PUT", { enabled: true }, { Origin: "https://example.com" })).status, 403);
  assert.deepEqual(await (await setAccess(true)).json(), { enabled: true, url: base + "/mcp" });
  assert.equal((await rpc("initialize", init, { Origin: "https://example.com" })).status, 403);
  const handshake = await rpc("initialize", init);
  assert.equal(handshake.status, 200);
  assert.equal((await rpcResult(handshake)).result.serverInfo.name, "bulbul-backstage");
  const list = (await rpcResult(await rpc("tools/list", {}))).result.tools;
  assert.deepEqual(list.map(entry => entry.name).sort(), ["create_script", "list_scripts", "list_voices", "read_script", "update_script"]);
  assert.ok((await tool("list_scripts")).structuredContent.scripts.some(scene => scene.id === "chai"));
  assert.ok((await tool("list_voices", { query: "aparna" })).structuredContent.voices.includes("aparna_en_companion"));

  const draft = {
    title: "The last train", languageCode: "hi-IN",
    cast: [{ id: "conductor", name: "मीरा", role: "Conductor", voice: "aparna_en_companion" }],
    lines: [{ actorId: "conductor", text: "चुप। वो फिर से बोल रही है।", emotion: "whisper", sounds: ["SIGH"] }],
  };
  const created = (await tool("create_script", draft)).structuredContent;
  const { script, revision } = created;
  assert.equal(script.lines[0].emotion, "whisper");
  const scriptId = script.id;
  const readEditor = async () => (await (await fetch(base + "/api/scripts")).json()).find(scene => scene.id === scriptId);
  const saveEditor = (before, scene) => request(`/api/scripts/${scriptId}`, "PUT", { before, scene });
  assert.deepEqual(await readEditor(), script);

  const invalid = await tool("update_script", { scriptId, revision, cast: [{ ...draft.cast[0], id: "different" }] });
  assert.equal(invalid.isError, true);
  assert.deepEqual(await readEditor(), script);
  const update = {
    scriptId, revision,
    cast: [...draft.cast, { id: "passenger", name: "कबीर", voice: "mukul_hi_suspense" }],
    lines: [
      { ...script.lines[0], emotion: "fear", sounds: ["COUGH"] },
      { actorId: "passenger", text: "कौन है वहाँ?", emotion: "confused" },
    ],
  };
  const edited = (await tool("update_script", update)).structuredContent;
  assert.equal(edited.script.lines[0].id, script.lines[0].id);
  assert.equal(edited.script.lines[0].emotion, "fear");
  assert.equal(edited.script.lines[1].actorId, edited.script.cast[1].id);
  assert.deepEqual(await readEditor(), edited.script);
  assert.equal((await saveEditor(script, { ...script, title: "Stale editor title" })).status, 409);
  assert.equal((await saveEditor(edited.script, { ...edited.script, title: "Editor title" })).status, 200);
  assert.equal((await tool("update_script", { scriptId, revision: edited.revision, title: "Stale agent title" })).isError, true);
  assert.equal((await tool("read_script", { scriptId })).structuredContent.script.title, "Editor title");

  await setAccess(false);
  assert.equal((await rpc("tools/list", {})).status, 403);
});
