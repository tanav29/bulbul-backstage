import { useEffect, useRef, useState } from "react";
import type { Scene } from "./data/playbill";
import { SCENES } from "./data/playbill";
import Studio from "./App";
import { Plus } from "lucide-react";
import { Cover } from "./components/Cover";

const newScript = (): Scene => ({ id: crypto.randomUUID(), title: "Untitled script", tabTitle: "Untitled script", blurb: "", subtitle: "Write your next scene.", languageCode: "en-IN", cast: [{ id: crypto.randomUUID(), name: "Narrator", role: "", voice: "aparna_en_companion", color: "#b3a1ff", avatar: 0 }], lines: [] });
const browserStorageKey = "bulbul-backstage-scripts-v1";

function readBrowserScripts(): Scene[] {
  const raw = localStorage.getItem(browserStorageKey);
  const data = raw === null ? SCENES : JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error("Invalid script library");
  return data;
}

function putScene(scripts: Scene[], scene: Scene) {
  return scripts.some(item => item.id === scene.id)
    ? scripts.map(item => item.id === scene.id ? scene : item)
    : [...scripts, scene];
}

function performanceChanged(before: Scene, after: Scene) {
  const voices = (scene: Scene) => scene.cast.map(actor => [actor.id, actor.voice]);
  return before.languageCode !== after.languageCode ||
    JSON.stringify(before.lines) !== JSON.stringify(after.lines) ||
    JSON.stringify(voices(before)) !== JSON.stringify(voices(after));
}

export default function Workspace() {
  const [scripts, setScripts] = useState<Scene[]>([]);
  const [active, setActive] = useState("");
  const [status, setStatus] = useState("Loading scripts…");
  const queue = useRef(Promise.resolve());
  const revision = useRef(0);
  const saved = useRef<Scene[] | null>(null);
  const browserStorage = useRef(false);
  const pending = useRef(new Map<string, Scene>());
  const [externalVersions, setExternalVersions] = useState<Record<string, number>>({});

  useEffect(() => {
    if (status !== "Loading scripts…" && status !== "Saved") return;
    const controller = new AbortController();
    let fetching = false;
    async function refresh() {
      if (fetching) return;
      fetching = true;
      const current = revision.current;
      try {
        let data: Scene[] | null;
        if (browserStorage.current) data = readBrowserScripts();
        else {
          const response = await fetch("/api/scripts", { signal: controller.signal, cache: "no-store" });
          if (!response.ok) throw new Error();
          const result = await response.json();
          if (result?.storage === "browser") {
            browserStorage.current = true;
            data = readBrowserScripts();
          } else data = result;
        }
        const next = data ?? SCENES;
        if (!Array.isArray(next)) throw new Error();
        if (controller.signal.aborted || revision.current !== current) return;
        const before = saved.current;
        if (JSON.stringify(before) === JSON.stringify(next)) return;

        const prior = new Map(before?.map(item => [item.id, item]));
        const changed = next.filter(item => {
          const previous = prior.get(item.id);
          return previous && performanceChanged(previous, item);
        });
        saved.current = next;
        if (changed.length) setExternalVersions(versions => {
          const updated = { ...versions };
          for (const item of changed) updated[item.id] = (versions[item.id] ?? 0) + 1;
          return updated;
        });
        setScripts((next.length ? next : [newScript()]).map(item =>
          item.cast.length ? item : { ...item, cast: newScript().cast }));
        setStatus("Saved");
      } catch {
        if (!controller.signal.aborted && !saved.current) setStatus("Could not load scripts. Refresh to try again.");
      } finally {
        fetching = false;
      }
    }

    void refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [status]);

  function change(next: Scene) {
    setScripts(previous => putScene(previous, next));
    if (browserStorage.current) {
      try {
        const scripts = readBrowserScripts();
        const before = saved.current?.find(item => item.id === next.id) ?? null;
        const current = scripts.find(item => item.id === next.id) ?? null;
        if (JSON.stringify(before) !== JSON.stringify(current) && JSON.stringify(next) !== JSON.stringify(current)) {
          setStatus("Script changed elsewhere. Reload to see the saved version.");
          return;
        }
        const updated = putScene(scripts, next);
        localStorage.setItem(browserStorageKey, JSON.stringify(updated));
        saved.current = updated;
        setStatus("Saved");
      } catch {
        setStatus("Could not save in this browser. Make another edit to retry.");
      }
      return;
    }
    setStatus("Saving…");
    pending.current.set(next.id, next);
    const current = ++revision.current;
    queue.current = queue.current.then(async () => {
      if (revision.current !== current) return;
      let failed = false;
      let conflict = false;
      for (const [id, scene] of [...pending.current]) {
        try {
          const before = saved.current?.find(item => item.id === id) ?? null;
          const response = await fetch(`/api/scripts/${encodeURIComponent(id)}`, {
            method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ before, scene }),
          });
          if (response.status === 409) {
            conflict = true;
            continue;
          }
          if (!response.ok) throw new Error();
          saved.current = putScene(saved.current ?? [], scene);
          if (pending.current.get(id) === scene) pending.current.delete(id);
        } catch {
          failed = true;
        }
      }
      if (revision.current !== current) return;
      if (conflict) setStatus("Script changed elsewhere. Reload to see the saved version.");
      else if (failed) setStatus("Could not save. Make another edit to retry.");
      else setStatus("Saved");
    });
  }
  const script = scripts.find(item => item.id === active) ?? scripts[0];
  if (!script) return <div className="loading" role="status">{status}</div>;

  function createScript() {
    const next = newScript();
    change(next);
    setActive(next.id);
  }

  const library = (
    <nav aria-label="Scripts" className="library">
      <header className="panel-head">
        <h2>Scripts</h2>
        <button className="icon-btn" title="Create new script" aria-label="Create new script" onClick={createScript}>
          <Plus />
        </button>
      </header>
      <div className="script-list">
        {scripts.map(item => (
          <button
            key={item.id}
            className="script-tab"
            title={item.title || "Untitled script"}
            aria-current={item.id === script.id ? "page" : undefined}
            onClick={() => setActive(item.id)}
            ref={item.id === script.id ? revealScript : undefined}
          >
            <Cover scene={item.id} />
            <span>{item.title || "Untitled script"}</span>
          </button>
        ))}
      </div>
    </nav>
  );

  return (
    <Studio
      key={`${script.id}:${externalVersions[script.id] ?? 0}`}
      scene={script}
      status={status}
      library={library}
      onUpdate={change}
    />
  );
}

function revealScript(button: HTMLButtonElement | null) {
  button?.scrollIntoView({ block: "nearest" });
}
