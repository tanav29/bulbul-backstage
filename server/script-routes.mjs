import { isDeepStrictEqual } from "node:util";
import { localhostHostValidation, localhostOriginValidation } from "@modelcontextprotocol/express";
import { toNodeHandler } from "@modelcontextprotocol/node";
import { Router } from "express";
import { createScriptMcp } from "./script-mcp.mjs";
import { createScriptStore, ScriptError } from "./script-store.mjs";

export function createScriptRouter(file) {
  const router = Router();
  const hosted = Boolean(process.env.VERCEL);
  const store = createScriptStore(file);
  const handleMcp = toNodeHandler(createScriptMcp(store));
  let enabled = false;

  if (!hosted) router.use(["/api/scripts", "/api/agent-access", "/mcp"], localhostHostValidation(), localhostOriginValidation());
  if (hosted) {
    router.get("/api/scripts", (_req, res) => res.json({ storage: "browser" }));
    router.all(["/api/scripts", "/api/scripts/:id"], (_req, res) => res.status(404).json({ message: "Scripts are stored in your browser." }));
    router.all("/mcp", (_req, res) => res.status(404).json({ message: "Agent access is available locally only." }));
    router.get("/api/agent-access", (_req, res) => res.json({ enabled: false, available: false }));
    router.put("/api/agent-access", (_req, res) => res.status(403).json({ message: "Agent access is available locally only." }));
  }

  router.all("/mcp", (req, res) => {
    if (!enabled) {
      return res.status(403).json({ jsonrpc: "2.0", error: { code: -32000, message: "Enable Agent access in Bulbul Backstage." }, id: null });
    }
    return handleMcp(req, res, req.body);
  });

  function access(req) {
    return { enabled, url: `http://127.0.0.1:${req.socket.localPort}/mcp` };
  }

  router.get("/api/agent-access", (req, res) => res.json(access(req)));
  router.put("/api/agent-access", (req, res) => {
    if (typeof req.body?.enabled !== "boolean") return res.status(400).json({ message: "Expected an enabled setting." });
    enabled = req.body.enabled;
    return res.json(access(req));
  });

  router.get("/api/scripts", async (_req, res) => res.json(await store.read()));

  router.put("/api/scripts", async (req, res) => {
    if (!Array.isArray(req.body)) throw new ScriptError(400, "Expected a list of scripts.");
    await store.update(scripts => { scripts.splice(0, scripts.length, ...req.body); });
    return res.json({ ok: true });
  });

  router.put("/api/scripts/:id", async (req, res) => {
    const { before, scene } = req.body ?? {};
    if (scene?.id !== req.params.id || !Array.isArray(scene.cast) || !Array.isArray(scene.lines) ||
        (before !== null && before?.id !== scene.id)) {
      throw new ScriptError(400, "Expected a script and its previous saved version.");
    }
    await store.update(scripts => {
      const index = scripts.findIndex(item => item.id === scene.id);
      const saved = scripts[index] ?? null;
      if (!isDeepStrictEqual(before, saved) && !isDeepStrictEqual(scene, saved)) {
        throw new ScriptError(409, "The saved script changed. Reload to see the latest version.");
      }
      if (index === -1) scripts.push(scene);
      else scripts[index] = scene;
    });
    return res.json({ ok: true });
  });

  router.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof ScriptError) return res.status(error.status).json({ message: error.message });
    console.error("Script library operation failed", error);
    return res.status(500).json({ message: "Could not access the script library." });
  });

  return router;
}
