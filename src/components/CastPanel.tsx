import { useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { SCENES, type Actor } from "../data/playbill";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";
import { SpeakerBars } from "./Icons";

const voices = Array.from(new Set(SCENES.flatMap(scene => scene.cast.map(member => member.voice))));

function voiceLabel(voice: string) {
  return voice.split("_").filter(word => word !== "en")
    .map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" · ");
}

interface CastPanelProps {
  cast: Actor[];
  selectedActorId?: string;
  playingActorId?: string;
  onCast: (actorId: string) => void;
  onSave: (actor: Actor) => void;
  disabled: boolean;
}

export function CastPanel({ cast, selectedActorId, playingActorId, onCast, onSave, disabled }: CastPanelProps) {
  const [draft, setDraft] = useState<Actor | null>(null);
  const editing = cast.some(actor => actor.id === draft?.id);

  function addCharacter() {
    const portrait = SCENES.flatMap(scene => scene.cast).find(actor => actor.avatar === cast.length % 4);
    setDraft({
      id: crypto.randomUUID(), name: "", role: "", voice: voices[0],
      color: portrait?.color ?? "#6ED6B3", avatar: portrait?.avatar ?? 3,
    });
  }

  return (
    <section className="cast-panel" aria-label="Cast">
      <header className="panel-head">
        <h2>Cast</h2>
        <button className="icon-btn" disabled={disabled} onClick={addCharacter} title="Add character" aria-label="Add character">
          <Plus />
        </button>
      </header>
      {cast.map(actor => (
        <div className="cast-entry" key={actor.id}>
          <button
            className="cast-use"
            onClick={() => onCast(actor.id)}
            disabled={disabled || !selectedActorId}
            aria-pressed={actor.id === selectedActorId}
            title={`Assign ${actor.name} to the selected line`}
          >
            <Avatar variant={actor.avatar} color={actor.color} />
            <span className="cast-info">
              <strong>{actor.name || "Unnamed character"}</strong>
              <span>{voiceLabel(actor.voice)}</span>
            </span>
            {playingActorId === actor.id && <SpeakerBars />}
          </button>
          <button className="icon-btn" disabled={disabled} onClick={() => setDraft(actor)} aria-label={`Edit ${actor.name}`} title="Edit character and voice">
            <Pencil />
          </button>
        </div>
      ))}
      <Modal open={!!draft} onClose={() => setDraft(null)} kicker="Cast" title={editing ? "Edit character" : "Add character"}>
        {draft && (
          <form className="cast-form" onSubmit={event => {
            event.preventDefault();
            if (!draft.name.trim()) return;
            onSave({ ...draft, name: draft.name.trim() });
            setDraft(null);
          }}>
            <label>Character name
              <input required autoFocus value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label>Voice
              <select value={draft.voice} onChange={event => setDraft({ ...draft, voice: event.target.value })}>
                {!voices.includes(draft.voice) && <option value={draft.voice}>{voiceLabel(draft.voice)}</option>}
                {voices.map(voice => <option key={voice} value={voice}>{voiceLabel(voice)}</option>)}
              </select>
            </label>
            <button className="primary-btn" disabled={disabled || !draft.name.trim()}>{editing ? "Save changes" : "Add character"}</button>
          </form>
        )}
      </Modal>
    </section>
  );
}
