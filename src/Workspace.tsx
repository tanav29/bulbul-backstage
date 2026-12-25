import { useEffect, useRef, useState } from "react";
import type { Scene } from "./data/playbill";
import { SCENES } from "./data/playbill";
import Studio from "./App";
import { Plus } from "lucide-react";
import { Cover } from "./components/Cover";

const newScript = (): Scene => ({ id: crypto.randomUUID(), title: "Untitled script", tabTitle: "Untitled script", blurb: "", subtitle: "Write your next scene.", languageCode: "en-IN", cast: [{ id: crypto.randomUUID(), name: "Narrator", role: "", voice: "aparna_en_companion", color: "#b3a1ff", avatar: 0 }], lines: [] });

export default function Workspace() {
  const [scripts, setScripts] = useState<Scene[]>([]);
  const [active, setActive] = useState("");
  const [status, setStatus] = useState("Loading scripts…");
  const queue = useRef(Promise.resolve());
  const revision = useRef(0);

  useEffect(() => {
    fetch("/api/scripts").then(async response => {
      if (!response.ok) throw new Error();
      const data: Scene[] | null = await response.json();
      const initial = data === null ? structuredClone(SCENES) : data;
      if (!Array.isArray(initial)) throw new Error();
      const next = (initial.length ? initial : [newScript()]).map(item => item.cast.length ? item : { ...item, cast: newScript().cast });
      setScripts(next); setActive(next[0].id); setStatus("Saved");
    }).catch(() => setStatus("Could not load scripts. Refresh to try again."));
  }, []);

  function change(next: Scene[]) {
    setScripts(next); setStatus("Saving…");
    const current = ++revision.current;
    queue.current = queue.current.catch(() => {}).then(async () => {
      const response = await fetch("/api/scripts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(next) });
      if (!response.ok) throw new Error();
      if (revision.current === current) setStatus("Saved");
    }).catch(() => { if (revision.current === current) setStatus("Could not save. Make another edit to retry."); });
  }
  const script = scripts.find(item => item.id === active);
  if (!script) return <div className="loading" role="status">{status}</div>;

  function createScript() {
    const next = newScript();
    change([...scripts, next]);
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
            aria-current={item.id === active ? "page" : undefined}
            onClick={() => setActive(item.id)}
            ref={item.id === active ? revealScript : undefined}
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
      key={script.id}
      scene={script}
      status={status}
      library={library}
      onUpdate={next => change(scripts.map(item => item.id === next.id ? next : item))}
    />
  );
}

function revealScript(button: HTMLButtonElement | null) {
  button?.scrollIntoView({ block: "nearest" });
}
