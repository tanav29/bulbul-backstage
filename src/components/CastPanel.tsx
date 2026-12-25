import { useState } from "react";
import { Check, Pencil, Plus } from "lucide-react";
import { SCENES, type Actor } from "../data/playbill";
import { Avatar } from "./Avatar";
import { Modal } from "./Modal";
import { SpeakerBars } from "./Icons";

import { proVoices, recommendations } from "../data/voices.js";
import { languages } from "../lib/pro.js";

const languageNames = new Map(Object.entries(languages).map(([code, name]) => [code.split("-")[0], name]));
languageNames.set("enhi", "English + Hindi");

function voiceLabel(voice: string) {
  const [name, , ...style] = voice.split("_");
  return [name, style.join(" ")].map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" · ");
}

const catalog = [...proVoices].map(id => {
  const code = id.split("_")[1];
  const label = voiceLabel(id);
  const language = languageNames.get(code);
  const uses = Object.entries(recommendations).filter(([, ids]) => ids.includes(id)).map(([use]) => use);
  return { id, code, label, language, uses, search: [id, label, language, ...uses].join(" ").toLowerCase() };
});

function VoicePicker({ value, languageCode, onChange }: {
  value: string;
  languageCode: string;
  onChange: (voice: string) => void;
}) {
  const [initialVoice] = useState(value);
  const [query, setQuery] = useState("");
  const [useCase, setUseCase] = useState("");
  const preferred = languageCode.split("-")[0];
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = catalog.filter(voice =>
    (!useCase || voice.uses.includes(useCase)) && terms.every(term => voice.search.includes(term))
  ).sort((a, b) =>
    Number(b.id === initialVoice) - Number(a.id === initialVoice) ||
    Number(b.code === preferred) - Number(a.code === preferred)
  );

  return (
    <div className="voice-picker">
      <div className="mini-head">
        <h3>Voice</h3>
        <a href="https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/voices#bulbul-v4-flash-voices" target="_blank" rel="noreferrer">Listen to Flash samples ↗</a>
      </div>
      {proVoices.has(value)
        ? <p className="voice-id">{value}</p>
        : <p className="field-error">Choose a Pro voice to replace {value || "the missing voice"}.</p>}
      <div className="voice-filters">
        <input type="search" aria-label="Search voices" onKeyDown={event => { if (event.key === "Enter") event.preventDefault(); }} placeholder="Name, language or style" value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label="Voice use case" value={useCase} onChange={event => setUseCase(event.target.value)}>
          <option value="">All use cases</option>
          {Object.keys(recommendations).map(use => <option key={use}>{use}</option>)}
        </select>
      </div>
      <div className="voice-results" key={query + "/" + useCase} role="radiogroup" aria-label="Pro voices">
        {matches.map(voice => (
          <label key={voice.id} title={voice.id}>
            <input type="radio" name="speaker" checked={voice.id === value} onChange={() => onChange(voice.id)} />
            <span>{voice.label}</span>
            <small>{voice.language}</small>
            {value === voice.id && <Check />}
          </label>
        ))}
        {!matches.length && <p>No voices found. Try another search or use case.</p>}
      </div>
      <p className="voice-help">Showing {matches.length} of {catalog.length} Pro voices. Any voice can read your script in the scene language.</p>
    </div>
  );
}

interface CastPanelProps {
  cast: Actor[];
  languageCode: string;
  selectedActorId?: string;
  playingActorId?: string;
  onCast: (actorId: string) => void;
  onSave: (actor: Actor) => void;
  disabled: boolean;
}

export function CastPanel({ cast, languageCode, selectedActorId, playingActorId, onCast, onSave, disabled }: CastPanelProps) {
  const [draft, setDraft] = useState<Actor | null>(null);
  const editing = cast.some(actor => actor.id === draft?.id);

  function addCharacter() {
    const portrait = SCENES.flatMap(scene => scene.cast).find(actor => actor.avatar === cast.length % 4);
    const preferred = catalog.filter(voice => voice.code === languageCode.split("-")[0]);
    const available = preferred.find(voice => !cast.some(actor => actor.voice === voice.id));
    setDraft({
      id: crypto.randomUUID(), name: "", role: "",
      voice: available?.id ?? preferred[0]?.id ?? "aparna_en_companion",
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
              <span>{proVoices.has(actor.voice) ? voiceLabel(actor.voice) : "Choose a Pro voice"}</span>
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
            if (!draft.name.trim() || !proVoices.has(draft.voice)) return;
            onSave({ ...draft, name: draft.name.trim() });
            setDraft(null);
          }}>
            <label>Character name
              <input required autoFocus value={draft.name} onChange={event => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <VoicePicker value={draft.voice} languageCode={languageCode} onChange={voice => setDraft({ ...draft, voice })} />
            <button className="primary-btn" disabled={disabled || !draft.name.trim() || !proVoices.has(draft.voice)}>{editing ? "Save changes" : "Add character"}</button>
          </form>
        )}
      </Modal>
    </section>
  );
}
