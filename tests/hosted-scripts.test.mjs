import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import express from "express";
import { createScriptRouter } from "../server/script-routes.mjs";

test("Vercel delegates script storage to the browser and keeps MCP disabled", async t => {
  const previous = process.env.VERCEL;
  process.env.VERCEL = "1";
  const app = express();
  app.use(express.json(), createScriptRouter("unused.json"));
  if (previous === undefined) delete process.env.VERCEL;
  else process.env.VERCEL = previous;
  const server = app.listen(0, "127.0.0.1");
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.deepEqual(await (await fetch(`${base}/api/scripts`)).json(), { storage: "browser" });
  assert.equal((await fetch(`${base}/api/scripts/test`, { method: "PUT" })).status, 404);
  assert.equal((await fetch(`${base}/mcp`)).status, 404);
  assert.equal((await (await fetch(`${base}/api/agent-access`)).json()).available, false);
});
