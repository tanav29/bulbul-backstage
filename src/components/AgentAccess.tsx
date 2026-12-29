import { useEffect, useState } from "react";
import { Modal } from "./Modal";

interface Access {
  enabled: boolean;
  url: string;
  available?: boolean;
}

export function AgentAccess({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [access, setAccess] = useState<Access | null>(null);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setAccess(null);
    setNotice("");
    fetch("/api/agent-access", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const next = await response.json();
        if (!controller.signal.aborted) setAccess(next);
      })
      .catch(() => { if (!controller.signal.aborted) setNotice("Could not load agent access."); });
    return () => controller.abort();
  }, [open]);

  async function toggleAccess(enabled: boolean) {
    setPending(true);
    setNotice("");
    try {
      const response = await fetch("/api/agent-access", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ enabled }),
      });
      if (!response.ok) throw new Error();
      setAccess(await response.json());
    } catch {
      setNotice("Could not change agent access. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function copy(command: string, client: string) {
    try {
      await navigator.clipboard.writeText(command);
      setNotice(`${client} command copied.`);
    } catch {
      setNotice("Select the command to copy it.");
    }
  }

  return (
    <Modal open={open} onClose={onClose} kicker="Open studio" title="Agent access">
      <p className="modal-lede">{access?.available === false ? "Agent access is available when running Backstage locally." : "While access is on, local MCP clients such as Codex and Claude Code can read, create, and edit scripts in your library."}</p>
      {access?.enabled && (
        <>
          <p className="modal-small">Run the command for your agent, then start a new agent session. Access is on until you disable it or restart Backstage.</p>
          {[
            { client: "Codex", command: `codex mcp add bulbul-backstage --url ${access.url}` },
            { client: "Claude Code", command: `claude mcp add --transport http bulbul-backstage ${access.url}` },
          ].map(({ client, command }) => (
            <div key={client} className="payload-example">
              <div className="mini-head">
                <strong>{client}</strong>
                <button type="button" onClick={() => void copy(command, client)} aria-label={`Copy ${client} command`}>Copy</button>
              </div>
              <code>{command}</code>
            </div>
          ))}
        </>
      )}
      {notice && <p className="modal-small" role="status">{notice}</p>}
      <div className="modal-actions">
        {access && access.available !== false && (
          <button type="button" className={access.enabled ? "secondary-btn" : "primary-btn"} disabled={pending}
            onClick={() => void toggleAccess(!access.enabled)}>
            {access.enabled ? "Disable access" : "Enable access"}
          </button>
        )}
      </div>
    </Modal>
  );
}
