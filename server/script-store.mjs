import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { SCENES } from "../src/data/scenes.js";

export class ScriptError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createScriptStore(file) {
  let queue = Promise.resolve();

  async function read() {
    try {
      const scripts = JSON.parse(await readFile(file, "utf8"));
      if (!Array.isArray(scripts)) throw new Error("Invalid scripts file");
      return scripts;
    } catch (error) {
      if (error.code === "ENOENT") return structuredClone(SCENES);
      throw error;
    }
  }

  async function write(scripts) {
    await mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${randomUUID()}.tmp`;
    try {
      await writeFile(temp, JSON.stringify(scripts, null, 2), "utf8");
      await rename(temp, file);
    } finally {
      await rm(temp, { force: true }).catch(() => {});
    }
  }

  function update(change) {
    const pending = queue.then(async () => {
      const scripts = await read();
      const result = change(scripts);
      await write(scripts);
      return result;
    });
    queue = pending.catch(() => {});
    return pending;
  }

  return { read, update };
}
