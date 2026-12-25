import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  CSSProperties,
  FormEvent,
  KeyboardEvent as ReactKeyboardEvent,
  ReactNode,
} from "react";
import { Avatar } from "./components/Avatar";
import {
  BirdMark,
  BookIcon,
  CheckIcon,
  DownloadIcon,
  KeyIcon,
  MicIcon,
  PauseIcon,
  PlayIcon,
  PlusIcon,
  ResetIcon,
  SpeakerBars,
  TrashIcon,
  WarningIcon,
} from "./components/Icons";
import { Modal } from "./components/Modal";
import { Waveform } from "./components/Waveform";
import {
  buildPayload,
  estimateRuntime,
  formatTime,
  MAX_LINE_CHARS,
  MAX_SOUNDS_PER_LINE,
  stitchAudio,
} from "./lib/audio";
import type { Mix } from "./lib/audio";
import {
  EMOTIONS,
  SOUNDS,
  SCENES,
  initialScripts,
} from "./data/playbill";
import type {
  Actor,
  Emotion,
  EmotionId,
  Line,
  Scene,
  SoundId,
} from "./data/playbill";

const KEY_STORAGE = "bulbul.backstage.key";
const FATAL_STATUSES = new Set([400, 401, 402, 403, 422]);
const INK = "#1D1528";
const DOCS_URL =
  "https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro";

const EMOTION_BY_ID = Object.fromEntries(EMOTIONS.map((emotion) => [emotion.id, emotion])) as Record<
  EmotionId,
  Emotion
>;

type ClipStatus = "queued" | "recording" | "done" | "error";

interface Clip {
  status: ClipStatus;
  audio?: string;
  requestId?: string | null;
  warnings?: string[];
  error?: string;
}

type RequestResult =
  | { ok: true; audio: string; requestId: string | null; warnings: string[] }
  | { ok: false; status: number; message: string; requestId?: string | null };

type ToastKind = "success" | "error" | "info";

interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

interface PerformRequest {
  text: string;
  languageCode: string;
  speaker: string;
  pace: number;
  pitch: number;
  apiKey?: string;
}

function vars(values: Record<string, string | number>): CSSProperties {
  return values as CSSProperties;
}

function readStoredKey(): string {
  try {
    return window.sessionStorage.getItem(KEY_STORAGE) ?? "";
  } catch {
    return "";
  }
}

async function requestLine(request: PerformRequest): Promise<RequestResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (request.apiKey) headers["x-sarvam-key"] = request.apiKey;

  let response: Response;
  try {
    response = await fetch("/api/perform", {
      method: "POST",
      headers,
      cache: "no-store",
      body: JSON.stringify({
        text: request.text,
        language_code: request.languageCode,
        speaker: request.speaker,
        pace: request.pace,
        pitch: request.pitch,
      }),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Couldn't reach the local server. Check that `npm run dev` is still running, then retry.",
    };
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message:
        typeof data?.message === "string" && data.message.trim()
          ? data.message
          : `The request failed with status ${response.status}.`,
      requestId: typeof data?.requestId === "string" ? data.requestId : null,
    };
  }

  if (typeof data?.audio !== "string" || data.audio.length === 0) {
    return {
      ok: false,
      status: 502,
      message: "Bulbul sent back an empty take. Retry that line.",
      requestId: typeof data?.requestId === "string" ? data.requestId : null,
    };
  }

  return {
    ok: true,
    audio: data.audio,
    requestId: typeof data.requestId === "string" ? data.requestId : null,
    warnings: Array.isArray(data.warnings)
      ? data.warnings.filter((warning): warning is string => typeof warning === "string")
      : [],
  };
}

export default function App() {
  const [scripts, setScripts] = useState<Record<string, Line[]>>(initialScripts);
  const [sceneId, setSceneId] = useState(SCENES[0].id);
  const scene: Scene = SCENES.find((item) => item.id === sceneId) ?? SCENES[0];
  const lines = scripts[scene.id] ?? scene.lines;
  const cast = scene.cast;
  const castById = useMemo(() => new Map(cast.map((actor) => [actor.id, actor])), [cast]);

  const [selectedId, setSelectedId] = useState<string | null>(SCENES[0].lines[0]?.id ?? null);
  const [pace, setPace] = useState(1);
  const [pitch, setPitch] = useState(0);

  const [clips, setClips] = useState<Record<string, Clip>>({});
  const [recording, setRecording] = useState(false);
  const [stitching, setStitching] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0, ratio: 0 });
  const [mix, setMix] = useState<Mix | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);

  const [clientKey, setClientKey] = useState(readStoredKey);
  const [serverKey, setServerKey] = useState(false);
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [methodModalOpen, setMethodModalOpen] = useState(false);
  const [pendingPerform, setPendingPerform] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const audioRef = useRef<HTMLAudioElement>(null);
  const mixRef = useRef<Mix | null>(null);
  const clientKeyRef = useRef(clientKey);
  clientKeyRef.current = clientKey;
  const runIdRef = useRef(0);
  const toastSeqRef = useRef(0);
  const lineSeqRef = useRef(0);

  const busy = recording || stitching;
  const total = lines.length;
  const doneCount = lines.filter((line) => clips[line.id]?.status === "done").length;
  const errorCount = lines.filter((line) => clips[line.id]?.status === "error").length;
  const allRecorded = total > 0 && doneCount === total;
  const hasKey = serverKey || Boolean(clientKey);
  const selectedIndex = lines.findIndex((line) => line.id === selectedId);
  const selectedLine = selectedIndex >= 0 ? lines[selectedIndex] : null;
  const selectedActor = selectedLine ? castById.get(selectedLine.actorId) ?? cast[0] : null;
  const estimate = estimateRuntime(lines, pace);

  const playbackLive =
    Boolean(mix) && (isPlaying || (currentTime > 0.01 && currentTime < (mix?.duration ?? 0) - 0.06));
  const playingSegment = playbackLive
    ? [...(mix?.segments ?? [])].reverse().find((segment) => currentTime >= segment.start - 0.02) ?? null
    : null;
  const playingLineId = playingSegment?.id ?? null;
  const playingLineIndex = playingLineId
    ? lines.findIndex((line) => line.id === playingLineId)
    : -1;
  const playingActor = playingLineIndex >= 0 ? castById.get(lines[playingLineIndex].actorId) ?? null : null;

  const pushToast = useCallback((kind: ToastKind, text: string) => {
    const id = (toastSeqRef.current += 1);
    setToasts((previous) => [...previous.slice(-2), { id, kind, text }]);
    window.setTimeout(
      () => {
        setToasts((previous) => previous.filter((toast) => toast.id !== id));
      },
      kind === "error" ? 9000 : 5600,
    );
  }, []);

  // Is Bulbul v4 Pro's key waiting in the local .env?
  useEffect(() => {
    let alive = true;
    fetch("/api/config", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("config"))))
      .then((data: { hasServerKey?: boolean }) => {
        if (alive) setServerKey(Boolean(data.hasServerKey));
      })
      .catch(() => {
        if (alive) setServerKey(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    document.title = `Bulbul Backstage · ${scene.title}`;
  }, [scene.title]);

  useEffect(() => {
    mixRef.current = mix;
  }, [mix]);

  useEffect(
    () => () => {
      const current = mixRef.current;
      if (current) URL.revokeObjectURL(current.url);
    },
    [],
  );

  useEffect(() => {
    if (!isPlaying) return;
    let frame = 0;
    const tick = () => {
      const element = audioRef.current;
      if (element) setCurrentTime(element.currentTime);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isPlaying]);

  useEffect(() => {
    if (!isPlaying || !playingLineId) return;
    const element = document.getElementById(`cue-${playingLineId}`);
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const safeTop = 100;
    const safeBottom = window.innerHeight - 180;
    if (rect.top < safeTop || rect.bottom > safeBottom) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      element.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
  }, [isPlaying, playingLineId]);

  function stopPlayback() {
    const element = audioRef.current;
    if (element) {
      element.pause();
      try {
        element.currentTime = 0;
      } catch {
        /* the source may already be detached */
      }
    }
    setIsPlaying(false);
    setCurrentTime(0);
  }

  /** Anything that changes the audio invalidates every take and the stitched mix. */
  function clearStage() {
    runIdRef.current += 1;
    setRecording(false);
    setStitching(false);
    setClips({});
    setProgress({ done: 0, total: 0, ratio: 0 });
    stopPlayback();
    const current = mixRef.current;
    if (current) URL.revokeObjectURL(current.url);
    mixRef.current = null;
    setMix(null);
  }

  function updateLine(
    lineId: string,
    patch: Partial<Pick<Line, "text" | "actorId" | "emotion" | "sounds">>,
  ) {
    if (busy) return;
    clearStage();
    setScripts((previous) => ({
      ...previous,
      [scene.id]: (previous[scene.id] ?? []).map((line) =>
        line.id === lineId ? { ...line, ...patch } : line,
      ),
    }));
  }

  function handleText(lineId: string, text: string) {
    updateLine(lineId, { text });
  }

  function handleActorChange(lineId: string, actorId: string) {
    updateLine(lineId, { actorId });
  }

  function handleEmotionChange(lineId: string, emotion: EmotionId) {
    updateLine(lineId, { emotion });
  }

  function toggleSound(lineId: string, soundId: SoundId) {
    if (busy) return;
    const target = lines.find((line) => line.id === lineId);
    if (!target) return;
    const hasSound = target.sounds.includes(soundId);
    if (!hasSound && target.sounds.length >= MAX_SOUNDS_PER_LINE) {
      pushToast("info", `Two sound cues is the limit for one line. Remove one before adding [${soundId}].`);
      return;
    }
    const sounds = hasSound
      ? target.sounds.filter((sound) => sound !== soundId)
      : [...target.sounds, soundId];
    updateLine(lineId, { sounds });
  }

  function selectLine(lineId: string) {
    setSelectedId(lineId);
  }

  function castSelected(actorId: string) {
    if (busy || !selectedLine || selectedLine.actorId === actorId) return;
    updateLine(selectedLine.id, { actorId });
  }

  function directSelected(emotion: EmotionId) {
    if (busy || !selectedLine || selectedLine.emotion === emotion) return;
    updateLine(selectedLine.id, { emotion });
  }

  function addLine() {
    if (busy) return;
    const template = selectedLine ?? lines[lines.length - 1];
    const newLine: Line = {
      id: `custom-${Date.now()}-${(lineSeqRef.current += 1)}`,
      actorId: template?.actorId ?? cast[0].id,
      emotion: template?.emotion ?? "happy",
      text: "",
      sounds: [],
    };
    clearStage();
    setScripts((previous) => ({
      ...previous,
      [scene.id]: [...(previous[scene.id] ?? []), newLine],
    }));
    setSelectedId(newLine.id);
    window.setTimeout(() => {
      const textarea = document.getElementById(`cue-text-${newLine.id}`) as HTMLTextAreaElement | null;
      textarea?.focus();
      textarea?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 70);
  }

  function removeLine(lineId: string) {
    if (busy) return;
    if (lines.length <= 1) {
      pushToast("info", "Keep at least one line on the page. A scene needs someone to speak.");
      return;
    }
    const index = lines.findIndex((line) => line.id === lineId);
    if (index < 0) return;
    const nextSelected =
      selectedId === lineId ? lines[index + 1]?.id ?? lines[index - 1]?.id ?? null : selectedId;
    clearStage();
    setScripts((previous) => ({
      ...previous,
      [scene.id]: (previous[scene.id] ?? []).filter((line) => line.id !== lineId),
    }));
    if (nextSelected !== selectedId) setSelectedId(nextSelected);
  }

  function resetScene() {
    if (busy) return;
    const fresh = initialScripts()[scene.id] ?? scene.lines;
    clearStage();
    setScripts((previous) => ({ ...previous, [scene.id]: fresh }));
    setSelectedId(fresh[0]?.id ?? null);
    setPace(1);
    setPitch(0);
    pushToast("info", "Scene reset to the house script.");
  }

  function switchScene(nextId: string) {
    if (busy || nextId === sceneId) return;
    clearStage();
    setSceneId(nextId);
    const nextLines = scripts[nextId] ?? SCENES.find((item) => item.id === nextId)?.lines ?? [];
    setSelectedId(nextLines[0]?.id ?? null);
    setPace(1);
    setPitch(0);
  }

  function changeDial(field: "pace" | "pitch", rawValue: number) {
    if (busy) return;
    const value = Number(rawValue.toFixed(2));
    if ((field === "pace" && value === pace) || (field === "pitch" && value === pitch)) return;
    clearStage();
    if (field === "pace") setPace(value);
    else setPitch(value);
  }

  function resetDials() {
    if (busy || (pace === 1 && pitch === 0)) return;
    clearStage();
    setPace(1);
    setPitch(0);
  }

  function handlePerform() {
    if (busy) return;
    if (!(serverKey || clientKeyRef.current)) {
      setPendingPerform(true);
      setKeyModalOpen(true);
      return;
    }
    void startPerform();
  }

  async function startPerform(overrideKey?: string) {
    if (busy) return;

    // Validate before spending a single request.
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const payload = buildPayload(line.emotion, line.text, line.sounds);
      let problem: string | null = null;
      if (!line.text.trim()) {
        problem = "is blank. Give it something to say.";
      } else if (payload.length > MAX_LINE_CHARS) {
        problem = `is ${payload.length} characters with its tags. The limit is ${MAX_LINE_CHARS}.`;
      }
      if (problem) {
        setSelectedId(line.id);
        window.setTimeout(() => {
          document.getElementById(`cue-${line.id}`)?.scrollIntoView({
            behavior: "smooth",
            block: "center",
          });
          document.getElementById(`cue-text-${line.id}`)?.focus();
        }, 40);
        pushToast("error", `Line ${index + 1} ${problem}`);
        return;
      }
    }

    const workingLines = lines;
    const workingCast = castById;
    const totalLines = workingLines.length;
    const keyForRequests = overrideKey ?? clientKeyRef.current;

    const everyLineDone = workingLines.every(
      (line) => clips[line.id]?.status === "done" && Boolean(clips[line.id]?.audio),
    );

    const results: Record<string, Clip> = {};
    const queue: Line[] = [];

    if (everyLineDone) {
      // "New take": perform the whole scene again.
      queue.push(...workingLines);
    } else {
      for (const line of workingLines) {
        const clip = clips[line.id];
        if (clip?.status === "done" && clip.audio) results[line.id] = clip;
        else queue.push(line);
      }
    }

    if (queue.length === 0) return;

    stopPlayback();
    const previousMix = mixRef.current;
    if (previousMix) URL.revokeObjectURL(previousMix.url);
    mixRef.current = null;
    setMix(null);

    if (everyLineDone) {
      setClips(
        Object.fromEntries(workingLines.map((line) => [line.id, { status: "queued" } as Clip])),
      );
    } else {
      setClips((previous) => {
        const next = { ...previous };
        for (const line of queue) next[line.id] = { status: "queued" };
        return next;
      });
    }

    const doneBefore = everyLineDone ? 0 : Object.values(results).length;
    let processed = doneBefore;
    setProgress({
      done: processed,
      total: totalLines,
      ratio: totalLines > 0 ? processed / totalLines : 0,
    });
    setRecording(true);
    setStitching(false);

    const runId = (runIdRef.current += 1);
    let cursor = 0;
    const fatalRef: { current: { status: number; message: string } | null } = { current: null };

    const worker = async () => {
      while (!fatalRef.current) {
        const line = queue[cursor];
        cursor += 1;
        if (!line) break;

        const actor = workingCast.get(line.actorId);
        if (!actor) {
          results[line.id] = {
            status: "error",
            error: "This line is cast to a voice that is no longer in the company.",
          };
          processed += 1;
          setProgress({
            done: processed,
            total: totalLines,
            ratio: totalLines > 0 ? processed / totalLines : 0,
          });
          if (runIdRef.current !== runId) return;
          continue;
        }

        const payload = buildPayload(line.emotion, line.text, line.sounds);
        setClips((previous) => ({ ...previous, [line.id]: { status: "recording" } }));

        const result = await requestLine({
          text: payload,
          languageCode: scene.languageCode,
          speaker: actor.voice,
          pace,
          pitch,
          apiKey: keyForRequests || undefined,
        });

        if (runIdRef.current !== runId) return;

        processed += 1;

        if (result.ok) {
          const clip: Clip = {
            status: "done",
            audio: result.audio,
            requestId: result.requestId,
            warnings: result.warnings,
          };
          results[line.id] = clip;
          setClips((previous) => ({ ...previous, [line.id]: clip }));
        } else {
          const clip: Clip = {
            status: "error",
            error: result.message,
            requestId: result.requestId ?? null,
          };
          results[line.id] = clip;
          setClips((previous) => ({ ...previous, [line.id]: clip }));
          if (FATAL_STATUSES.has(result.status)) {
            fatalRef.current = { status: result.status, message: result.message };
          }
        }

        setProgress({
          done: processed,
          total: totalLines,
          ratio: totalLines > 0 ? processed / totalLines : 0,
        });
      }
    };

    await Promise.all([worker(), worker()]);
    if (runIdRef.current !== runId) return;

    const fatal = fatalRef.current;
    if (fatal) {
      const fatalClip: Clip = { status: "error", error: fatal.message };
      for (const line of queue) {
        if (!results[line.id]) results[line.id] = fatalClip;
      }
      setClips((previous) => {
        const next = { ...previous };
        for (const line of queue) {
          const current = next[line.id];
          if (!current || current.status === "queued" || current.status === "recording") {
            next[line.id] = results[line.id] ?? fatalClip;
          }
        }
        return next;
      });
      processed = totalLines;
      setProgress({ done: totalLines, total: totalLines, ratio: 1 });
    }

    const missed = workingLines.filter((line) => results[line.id]?.status !== "done");
    if (missed.length > 0) {
      setRecording(false);
      if (fatal) {
        pushToast("error", fatal.message);
      } else {
        pushToast(
          "error",
          `${missed.length} ${missed.length === 1 ? "line" : "lines"} missed the cut. Hit “Retry missed” to take only ${missed.length === 1 ? "that line" : "those lines"} again.`,
        );
      }
      return;
    }

    setRecording(false);
    setStitching(true);

    try {
      const ordered = workingLines.map((line) => ({
        id: line.id,
        audio: results[line.id].audio as string,
      }));
      const nextMix = await stitchAudio(ordered);
      if (runIdRef.current !== runId) {
        URL.revokeObjectURL(nextMix.url);
        return;
      }
      mixRef.current = nextMix;
      setMix(nextMix);
      setCurrentTime(0);
      setIsPlaying(false);
      setStitching(false);
      pushToast("success", `All ${totalLines} takes are in. Hit play to hear the scene.`);

      const flagged = workingLines
        .map((line, index) => ({ index: index + 1, warnings: results[line.id].warnings ?? [] }))
        .find((entry) => entry.warnings.length > 0);
      if (flagged) {
        window.setTimeout(() => {
          pushToast("info", `Bulbul left a note on line ${flagged.index}. It's shown on the cue.`);
        }, 900);
      }
    } catch (error) {
      console.error("Could not stitch audio", error);
      if (runIdRef.current !== runId) return;
      setStitching(false);
      setClips({});
      setProgress({ done: 0, total: totalLines, ratio: 0 });
      pushToast(
        "error",
        "The takes came back, but stitching them into one scene failed. Try a new take.",
      );
    }
  }

  function cancelRecording() {
    if (!recording) return;
    runIdRef.current += 1;
    setRecording(false);
    setStitching(false);
    setClips({});
    setProgress({ done: 0, total: lines.length, ratio: 0 });
    pushToast("info", "Recording stopped. Nothing was stitched.");
  }

  async function togglePlay() {
    const element = audioRef.current;
    const current = mixRef.current;
    if (!element || !current || busy) return;
    if (!element.paused) {
      element.pause();
      setCurrentTime(element.currentTime);
      return;
    }
    try {
      if (element.ended || element.currentTime >= current.duration - 0.03) {
        element.currentTime = 0;
      }
      await element.play();
    } catch {
      pushToast("error", "Your browser blocked playback. Press play once more.");
    }
  }

  function handleAudioPlay() {
    setIsPlaying(true);
  }

  function handleAudioPause() {
    const element = audioRef.current;
    setIsPlaying(false);
    if (element) setCurrentTime(element.currentTime);
  }

  function handleAudioEnded() {
    const current = mixRef.current;
    setIsPlaying(false);
    setCurrentTime(current?.duration ?? 0);
  }

  function seekRatio(ratio: number) {
    const element = audioRef.current;
    const current = mixRef.current;
    if (!element || !current) return;
    const clamped = Math.max(0, Math.min(1, ratio));
    const target =
      clamped >= 1 ? Math.max(0, current.duration - 0.02) : clamped * current.duration;
    element.currentTime = target;
    setCurrentTime(target);
  }

  function downloadMix() {
    const current = mixRef.current;
    if (!current) return;
    const link = document.createElement("a");
    link.href = current.url;
    link.download = `bulbul-backstage-${scene.id}.wav`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    pushToast("info", `Saving your scene as bulbul-backstage-${scene.id}.wav.`);
  }

  function openKeyModal() {
    setPendingPerform(false);
    setKeyModalOpen(true);
  }

  function closeKeyModal() {
    setPendingPerform(false);
    setKeyModalOpen(false);
  }

  function handleSaveKey(nextKey: string) {
    const trimmed = nextKey.trim();
    try {
      if (trimmed) window.sessionStorage.setItem(KEY_STORAGE, trimmed);
      else window.sessionStorage.removeItem(KEY_STORAGE);
    } catch {
      /* sessionStorage can be unavailable in hardened browsers */
    }
    clientKeyRef.current = trimmed;
    setClientKey(trimmed);
    setKeyModalOpen(false);

    const shouldPerform = pendingPerform && (Boolean(trimmed) || serverKey);
    setPendingPerform(false);

    if (trimmed) pushToast("success", "Key saved for this tab. It won't be written to disk.");
    else pushToast("info", serverKey ? "Tab key removed. The server's .env key will be used." : "Key removed from this tab.");

    if (shouldPerform) {
      window.setTimeout(() => {
        void startPerform(trimmed || undefined);
      }, 80);
    }
  }

  function handleShortcut(event: ReactKeyboardEvent<HTMLDivElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
      if (keyModalOpen || methodModalOpen) return;
      event.preventDefault();
      handlePerform();
    }
  }

  const performLabel = busy
    ? stitching
      ? "Stitching takes…"
      : "Recording…"
    : allRecorded
      ? "New take"
      : errorCount > 0
        ? `Retry missed (${errorCount})`
        : "Perform scene";

  const waveformState = busy
    ? "recording"
    : isPlaying
      ? "playing"
      : mix
        ? currentTime > 0.01 && currentTime < mix.duration - 0.05
          ? "paused"
          : "ready"
        : "idle";
  const waveformProgress = mix ? Math.max(0, Math.min(1, currentTime / mix.duration)) : 0;
  const waveformRecordRatio = recording
    ? Math.min(1, progress.done / Math.max(1, total))
    : 1;

  const exampleLine = selectedLine ?? lines[0] ?? scene.lines[0];
  const exampleLabel = selectedLine ? `Line ${selectedIndex + 1}` : "A line";
  const examplePayload = buildPayload(
    exampleLine.emotion,
    exampleLine.text.trim() || "Your words go here.",
    exampleLine.sounds,
  );

  const keyTitle = hasKey
    ? clientKey
      ? "Using the key saved in this tab. Click to change it."
      : "Using SARVAM_API_KEY from the local .env. Click to change it."
    : "Add a Sarvam API key to start performing.";

  return (
    <div className="app" onKeyDown={handleShortcut}>
      <audio
        ref={audioRef}
        src={mix?.url}
        preload="auto"
        onPlay={handleAudioPlay}
        onPause={handleAudioPause}
        onEnded={handleAudioEnded}
        onError={() => {
          if (mixRef.current) {
            pushToast("error", "The stitched audio would not play. Try downloading it or making a new take.");
          }
        }}
      />

      <header className="topbar">
        <div className="brand">
          <BirdMark className="brand-mark" />
          <div className="brand-copy">
            <span className="brand-name">Bulbul Backstage</span>
            <span className="brand-tagline">A radio theatre, performed on demand</span>
          </div>
        </div>
        <div className="top-actions">
          <button
            type="button"
            className="top-btn"
            onClick={() => setMethodModalOpen(true)}
            aria-label="How it works"
          >
            <BookIcon />
            <span>How it works</span>
          </button>
          <button
            type="button"
            className={`top-btn key-btn ${hasKey ? "is-ready" : "needs-key"}`}
            onClick={openKeyModal}
            title={keyTitle}
            aria-label={hasKey ? "API key settings. Key ready." : "Add API key"}
          >
            <KeyIcon />
            <span className="key-dot" aria-hidden="true" />
            <span className="key-label">{hasKey ? "Key ready" : "Add API key"}</span>
          </button>
        </div>
      </header>

      <nav className="bill" aria-label="Tonight's bill">
        <span className="bill-label">Tonight's bill</span>
        <div className="bill-tabs">
          {SCENES.map((item) => {
            const active = item.id === sceneId;
            return (
              <button
                key={item.id}
                type="button"
                className={`scene-tab ${active ? "is-active" : ""} ${item.id === "blank" ? "is-blank" : ""}`}
                aria-current={active ? "page" : undefined}
                onClick={() => switchScene(item.id)}
                disabled={busy}
                title={item.blurb}
              >
                {item.id === "blank" ? <PlusIcon /> : null}
                <span>{item.tabTitle}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main className="workspace">
        <CastPanel
          cast={cast}
          selectedActorId={selectedActor?.id ?? null}
          playingActorId={playingActor?.id ?? null}
          onCast={castSelected}
          disabled={busy}
        />

        <section className="stage-column" aria-label="Script">
          <article className="script-sheet" aria-label={`Script for ${scene.title}`}>
            <span className="tape tape-a" aria-hidden="true" />
            <span className="tape tape-b" aria-hidden="true" />
            <header className="sheet-head">
              <p className="presents">
                <span className="presents-main">Bulbul Backstage presents</span>
                <span className="presents-sub">{scene.subtitle}</span>
              </p>
              <Stamp />
            </header>
            <h1 className="scene-title">{scene.title}</h1>
            <p className="scene-blurb">{scene.blurb}</p>
            <div className="sheet-meta">
              <div className="meta-facts">
                <span>{total} cues</span>
                <span>{cast.length} voices</span>
                <span>about {estimate}s on stage</span>
              </div>
              <button type="button" className="reset-btn" onClick={resetScene} disabled={busy}>
                <ResetIcon />
                <span>Reset scene</span>
              </button>
            </div>

            <div className="script-lines">
              {lines.map((line, index) => {
                const actor = castById.get(line.actorId) ?? cast[0];
                return (
                  <CueRow
                    key={line.id}
                    line={line}
                    index={index}
                    actor={actor}
                    cast={cast}
                    selected={line.id === selectedId}
                    speaking={line.id === playingLineId}
                    disabled={busy}
                    clip={clips[line.id]}
                    onSelect={selectLine}
                    onChangeText={handleText}
                    onChangeActor={handleActorChange}
                    onChangeEmotion={handleEmotionChange}
                    onToggleSound={toggleSound}
                    onRemove={removeLine}
                  />
                );
              })}
            </div>

            <div className="sheet-foot">
              <button type="button" className="add-line-btn" onClick={addLine} disabled={busy}>
                <PlusIcon />
                <span>Add a line</span>
              </button>
              <p className="sheet-note">Every line is one request to Bulbul v4 Pro, tags included.</p>
            </div>
          </article>
        </section>

        <MoodPanel
          selectedLine={selectedLine}
          selectedIndex={selectedIndex}
          selectedActorName={selectedActor?.name ?? null}
          pace={pace}
          pitch={pitch}
          disabled={busy}
          onSetEmotion={directSelected}
          onToggleSound={(soundId) => {
            if (selectedLine) toggleSound(selectedLine.id, soundId);
          }}
          onPace={(value) => changeDial("pace", value)}
          onPitch={(value) => changeDial("pitch", value)}
          onResetDials={resetDials}
        />
      </main>

      <div className="dock-wrap">
        <section className="dock" aria-label="Stage desk">
          <button
            type="button"
            className="perform-btn"
            onClick={handlePerform}
            disabled={busy}
            title="Record this scene with Bulbul v4 Pro (Ctrl or Command + Enter)"
          >
            {busy ? <span className="spinner" aria-hidden="true" /> : <MicIcon />}
            <span>{performLabel}</span>
          </button>

          <button
            type="button"
            className="play-btn"
            onClick={() => void togglePlay()}
            disabled={!mix || busy}
            aria-label={isPlaying ? "Pause scene" : "Play scene"}
            title={mix ? (isPlaying ? "Pause" : "Play") : "Record the scene first"}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>

          <div className="dock-center">
            <div className="dock-status-row">
              <div className="dock-status">
                {isPlaying ? (
                  <span className="onair-pill">
                    <i aria-hidden="true" />
                    On air
                  </span>
                ) : null}

                {recording ? (
                  <>
                    <span className="status-text">
                      Recording… {Math.min(progress.done, total)} of {total} takes back
                    </span>
                    <button type="button" className="status-cancel" onClick={cancelRecording}>
                      Stop
                    </button>
                  </>
                ) : stitching ? (
                  <span className="status-text">Stitching {total} takes into one scene…</span>
                ) : isPlaying ? (
                  playingActor ? (
                    <span className="now-cue">
                      <i style={{ background: playingActor.color }} aria-hidden="true" />
                      Line {playingLineIndex + 1}, {playingActor.name}
                    </span>
                  ) : null
                ) : mix && currentTime > 0.01 && currentTime < mix.duration - 0.05 ? (
                  <>
                    <span className="status-text">Paused</span>
                    {playingActor ? (
                      <span className="now-cue">
                        <i style={{ background: playingActor.color }} aria-hidden="true" />
                        Line {playingLineIndex + 1}, {playingActor.name}
                      </span>
                    ) : null}
                  </>
                ) : mix ? (
                  <span className="status-text is-ready">Scene recorded. Press play.</span>
                ) : errorCount > 0 ? (
                  <span className="status-text is-error">
                    {errorCount} {errorCount === 1 ? "line" : "lines"} missed. Retry to finish the scene.
                  </span>
                ) : (
                  <span className="status-text">
                    {total} cues ready. Bulbul v4 Pro performs each one.
                  </span>
                )}
              </div>
              <span className="dock-time" aria-label="Playback time">
                {formatTime(mix ? currentTime : 0)} / {formatTime(mix?.duration ?? 0)}
              </span>
            </div>

            <Waveform
              peaks={mix?.peaks ?? null}
              progress={waveformProgress}
              state={waveformState}
              recordRatio={waveformRecordRatio}
              onSeek={mix && !busy ? seekRatio : undefined}
            />
          </div>

          <button
            type="button"
            className="download-btn"
            onClick={downloadMix}
            disabled={!mix || busy}
            title={mix ? "Download the stitched scene as a WAV" : "Record the scene first"}
            aria-label="Download WAV"
          >
            <DownloadIcon />
            <span>Download WAV</span>
          </button>
        </section>
      </div>

      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            <span className="toast-mark" aria-hidden="true" />
            <span>{toast.text}</span>
          </div>
        ))}
      </div>

      <Modal
        open={keyModalOpen}
        onClose={closeKeyModal}
        kicker="Backstage pass"
        title="Plug in your Sarvam key"
      >
        <KeyForm
          open={keyModalOpen}
          pendingPerform={pendingPerform}
          hasServerKey={serverKey}
          clientKey={clientKey}
          onSave={handleSaveKey}
        />
      </Modal>

      <Modal
        open={methodModalOpen}
        onClose={() => setMethodModalOpen(false)}
        kicker="Backstage notes"
        title="How a line gets on stage"
      >
        <div className="method-body">
          <p className="modal-lede">
            Bulbul Backstage is a tiny radio theatre built on Sarvam&apos;s Bulbul v4 Pro. Here is
            what happens when you press Perform.
          </p>
          <ol className="method-steps">
            <li>
              <strong>Every cue gets its own take.</strong> Each line is sent on its own to{" "}
              <code>bulbul:v4-pro</code>, wrapped in one emotion tag and up to two sound cues. One
              feeling per request keeps the performance sharp.
            </li>
            <li>
              <strong>Two at a time, ninety seconds each.</strong> Pro is built for finished takes,
              not instant replies, so we run two requests at once and never cut a line off early.
              Every request stays under Bulbul&apos;s 500-character limit, tags included.
            </li>
            <li>
              <strong>The takes get stitched.</strong> Finished WAV clips are joined with a
              0.2-second breath between lines, then played or downloaded as one scene.
            </li>
          </ol>
          <div className="payload-example">
            <span className="payload-label">{exampleLabel} sends exactly this</span>
            <code>{examplePayload}</code>
          </div>
          <p className="modal-small">
            If a line is missed, only the missed lines are retried. If Bulbul attaches a warning to
            a take, it shows up on that cue so you can listen again. Press{" "}
            <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>Enter</kbd> to perform.
          </p>
          <div className="modal-links">
            <a href={DOCS_URL} target="_blank" rel="noreferrer">
              Read the Bulbul v4 Pro docs
            </a>
          </div>
          <div className="modal-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => setMethodModalOpen(false)}
            >
              Back to the stage
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Script cue row                                                      */
/* ------------------------------------------------------------------ */

interface CueRowProps {
  line: Line;
  index: number;
  actor: Actor;
  cast: Actor[];
  selected: boolean;
  speaking: boolean;
  disabled: boolean;
  clip: Clip | undefined;
  onSelect: (lineId: string) => void;
  onChangeText: (lineId: string, text: string) => void;
  onChangeActor: (lineId: string, actorId: string) => void;
  onChangeEmotion: (lineId: string, emotion: EmotionId) => void;
  onToggleSound: (lineId: string, soundId: SoundId) => void;
  onRemove: (lineId: string) => void;
}

function CueRow({
  line,
  index,
  actor,
  cast,
  selected,
  speaking,
  disabled,
  clip,
  onSelect,
  onChangeText,
  onChangeActor,
  onChangeEmotion,
  onToggleSound,
  onRemove,
}: CueRowProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emotion = EMOTION_BY_ID[line.emotion] ?? EMOTIONS[0];
  const payload = buildPayload(line.emotion, line.text, line.sounds);
  const count = payload.length;
  const overLimit = count > MAX_LINE_CHARS;
  const nearLimit = !overLimit && count > MAX_LINE_CHARS - 40;
  const atSoundLimit = line.sounds.length >= MAX_SOUNDS_PER_LINE;

  const resize = useCallback(() => {
    const element = textareaRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.max(32, element.scrollHeight)}px`;
  }, []);

  useLayoutEffect(() => {
    resize();
  }, [line.text, resize]);

  useEffect(() => {
    let alive = true;
    const onResize = () => resize();
    window.addEventListener("resize", onResize);
    void document.fonts?.ready.then(() => {
      if (alive) resize();
    });
    return () => {
      alive = false;
      window.removeEventListener("resize", onResize);
    };
  }, [resize]);

  const classes = [
    "cue",
    selected ? "is-selected" : "",
    speaking ? "is-speaking" : "",
    clip ? `clip-${clip.status}` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      id={`cue-${line.id}`}
      className={classes}
      style={vars({ "--actor": actor.color, "--actor-wash": `${actor.color}33` })}
      onClick={() => onSelect(line.id)}
      aria-current={speaking ? "true" : undefined}
    >
      <div className="cue-head">
        <span className="cue-number" aria-hidden={speaking ? undefined : "true"}>
          {speaking ? <SpeakerBars /> : String(index + 1).padStart(2, "0")}
        </span>

        <PillSelect
          value={line.actorId}
          onChange={(value) => onChangeActor(line.id, value)}
          disabled={disabled}
          bg={actor.color}
          fg={INK}
          ariaLabel={`Voice for line ${index + 1}`}
        >
          {cast.map((member) => (
            <option key={member.id} value={member.id}>
              {member.name}
            </option>
          ))}
        </PillSelect>

        <PillSelect
          value={line.emotion}
          onChange={(value) => onChangeEmotion(line.id, value as EmotionId)}
          disabled={disabled}
          bg={emotion.color}
          fg={emotion.ink}
          ariaLabel={`Emotion for line ${index + 1}`}
        >
          {EMOTIONS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </PillSelect>

        {line.sounds.map((soundId) => (
          <button
            key={soundId}
            type="button"
            className="cue-sound-pill"
            onClick={(event) => {
              event.stopPropagation();
              onToggleSound(line.id, soundId);
            }}
            disabled={disabled}
            aria-label={`Remove sound cue ${soundId} from line ${index + 1}`}
            title={`Remove [${soundId}] cue`}
          >
            [{soundId}]
          </button>
        ))}

        <span className="cue-spacer" />

        {clip?.status === "queued" || clip?.status === "recording" ? (
          <span className="cue-state is-working">
            {clip.status === "recording" ? <span className="spinner spinner-dark" aria-hidden="true" /> : null}
            {clip.status === "recording" ? "taking" : "queued"}
          </span>
        ) : clip?.status === "done" ? (
          <span className="cue-state is-done">
            <CheckIcon />
            take
          </span>
        ) : clip?.status === "error" ? (
          <span className="cue-state is-error">
            <WarningIcon />
            missed
          </span>
        ) : null}

        <span
          className={`cue-count ${overLimit ? "is-over" : nearLimit ? "is-near" : ""}`}
          title="Characters sent to Bulbul, including tags"
        >
          {count}/{MAX_LINE_CHARS}
        </span>

        <button
          type="button"
          className="cue-remove"
          onClick={(event) => {
            event.stopPropagation();
            onRemove(line.id);
          }}
          disabled={disabled}
          aria-label={`Remove line ${index + 1}`}
          title="Remove line"
        >
          <TrashIcon />
        </button>
      </div>

      <textarea
        ref={textareaRef}
        id={`cue-text-${line.id}`}
        className="cue-text"
        value={line.text}
        rows={1}
        placeholder="Write what this voice says..."
        onChange={(event) => onChangeText(line.id, event.target.value)}
        onFocus={() => onSelect(line.id)}
        disabled={disabled}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="sentences"
        aria-label={`Line ${index + 1}, spoken by ${actor.name}`}
      />

      {selected ? (
        <div className="cue-tools">
          <span className="tools-label">Sound cues</span>
          <div className="cue-sound-options">
            {SOUNDS.map((sound) => {
              const isOn = line.sounds.includes(sound.id);
              const blocked = !isOn && atSoundLimit;
              return (
                <button
                  key={sound.id}
                  type="button"
                  className={`cue-sound-option ${isOn ? "is-on" : ""}`}
                  aria-pressed={isOn}
                  disabled={disabled || blocked}
                  title={sound.cue}
                  onClick={(event) => {
                    event.stopPropagation();
                    onToggleSound(line.id, sound.id as SoundId);
                  }}
                >
                  {isOn ? "−" : "+"} [{sound.id}]
                </button>
              );
            })}
          </div>
          <span className="tools-hint">
            {atSoundLimit ? "Two is the limit." : "Plays at the end of the line."}
          </span>
        </div>
      ) : null}

      {clip?.status === "error" && clip.error ? (
        <p className="cue-message is-error">
          <WarningIcon />
          <span>{clip.error}</span>
        </p>
      ) : null}

      {clip?.status === "done" && clip.warnings && clip.warnings.length > 0 ? (
        <p className="cue-message is-note">
          <WarningIcon />
          <span>Bulbul&apos;s note: {clip.warnings.join(" ")}</span>
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Pill select                                                         */
/* ------------------------------------------------------------------ */

interface PillSelectProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  bg: string;
  fg: string;
  ariaLabel: string;
  children: ReactNode;
}

function PillSelect({ value, onChange, disabled, bg, fg, ariaLabel, children }: PillSelectProps) {
  return (
    <span className="pill-select" style={vars({ "--pill-bg": bg, "--pill-fg": fg })}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onClick={(event) => event.stopPropagation()}
        disabled={disabled}
        aria-label={ariaLabel}
      >
        {children}
      </select>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path
          d="m2.6 4.4 3.4 3.4 3.4-3.4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Cast panel                                                          */
/* ------------------------------------------------------------------ */

interface CastPanelProps {
  cast: Actor[];
  selectedActorId: string | null;
  playingActorId: string | null;
  onCast: (actorId: string) => void;
  disabled: boolean;
}

function CastPanel({
  cast,
  selectedActorId,
  playingActorId,
  onCast,
  disabled,
}: CastPanelProps) {
  return (
    <aside className="panel cast-panel" aria-label="The company">
      <header className="panel-head">
        <h2>The Company</h2>
        <p className="panel-lede">Tap a face to cast it in the selected line.</p>
      </header>

      <div className="cast-list">
        {cast.map((actor) => {
          const isCast = selectedActorId === actor.id;
          const isSpeaking = playingActorId === actor.id;
          return (
            <button
              key={actor.id}
              type="button"
              className={`cast-card ${isCast ? "is-cast" : ""} ${isSpeaking ? "is-speaking" : ""}`}
              style={vars({ "--actor": actor.color })}
              onClick={() => onCast(actor.id)}
              disabled={disabled}
              aria-pressed={isCast}
              title={isCast ? `${actor.name} is in the selected line` : `Cast ${actor.name} in the selected line`}
            >
              <Avatar variant={actor.avatar} color={actor.color} speaking={isSpeaking} />
              <span className="cast-copy">
                <span className="cast-name-row">
                  <span className="cast-name">{actor.name}</span>
                  {isSpeaking ? (
                    <span className="cast-onmic">
                      <SpeakerBars />
                      on mic
                    </span>
                  ) : null}
                </span>
                <span className="cast-role">{actor.role}</span>
                <span className="cast-voice">
                  <span className="voice-key">voice</span>
                  {actor.voice}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <p className="panel-note">
        Every cue goes to Bulbul v4 Pro on its own, kept under 500 characters so the feeling stays
        sharp.
      </p>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Mood panel                                                          */
/* ------------------------------------------------------------------ */

interface MoodPanelProps {
  selectedLine: Line | null;
  selectedIndex: number;
  selectedActorName: string | null;
  pace: number;
  pitch: number;
  disabled: boolean;
  onSetEmotion: (emotion: EmotionId) => void;
  onToggleSound: (soundId: SoundId) => void;
  onPace: (value: number) => void;
  onPitch: (value: number) => void;
  onResetDials: () => void;
}

function MoodPanel({
  selectedLine,
  selectedIndex,
  selectedActorName,
  pace,
  pitch,
  disabled,
  onSetEmotion,
  onToggleSound,
  onPace,
  onPitch,
  onResetDials,
}: MoodPanelProps) {
  const currentEmotion = selectedLine ? EMOTION_BY_ID[selectedLine.emotion] : null;
  const soundsUsed = selectedLine?.sounds.length ?? 0;
  const soundLimitReached = soundsUsed >= MAX_SOUNDS_PER_LINE;
  const noLine = !selectedLine;

  return (
    <aside className="panel mood-panel" aria-label="Mood lighting">
      <header className="panel-head">
        <h2>Mood lighting</h2>
        <p className="panel-lede">
          {selectedLine ? (
            <>
              Directing <strong>line {selectedIndex + 1}</strong>
              {selectedActorName ? `, spoken by ${selectedActorName}` : ""}.
            </>
          ) : (
            "Pick a line on the page to direct it."
          )}
        </p>
      </header>

      <div className="mood-director">
        <div className="mood-grid">
          {EMOTIONS.map((emotion) => {
          const isOn = selectedLine?.emotion === emotion.id;
          return (
            <button
              key={emotion.id}
              type="button"
              className={`mood-btn ${isOn ? "is-on" : ""}`}
              style={vars({ "--tag": emotion.color, "--tag-ink": emotion.ink })}
              aria-pressed={isOn}
              disabled={noLine || disabled}
              onClick={() => onSetEmotion(emotion.id)}
              title={`${emotion.label}: ${emotion.cue}`}
            >
              <span className="mood-dot" aria-hidden="true" />
              <span>{emotion.label}</span>
            </button>
          );
        })}
      </div>

      <div className={`mood-cue ${currentEmotion ? "" : "is-empty"}`}>
        {currentEmotion ? (
          <>
            <span className="mood-cue-head">
              <span className="mood-cue-chip" style={{ background: currentEmotion.color, color: currentEmotion.ink }}>
                {currentEmotion.label}
              </span>
              <span className="mood-cue-category">{currentEmotion.cue}</span>
            </span>
            <p>{currentEmotion.hint}</p>
          </>
        ) : (
          <p>Select a cue on the script page, then choose how it should feel.</p>
        )}
      </div>
      </div>

      <div className="panel-rule" />

      <div className="sounds-block">
        <div className="mini-head">
          <h3>Sound cues</h3>
          <span>{soundsUsed}/{MAX_SOUNDS_PER_LINE} on line {noLine ? "–" : selectedIndex + 1}</span>
        </div>
        <p className="mini-lede">Up to two per line. They play where the line ends.</p>
        <div className="sound-grid">
          {SOUNDS.map((sound) => {
            const isOn = Boolean(selectedLine?.sounds.includes(sound.id as SoundId));
            const blocked = !isOn && soundLimitReached;
            return (
              <button
                key={sound.id}
                type="button"
                className={`sound-btn ${isOn ? "is-on" : ""}`}
                aria-pressed={isOn}
                disabled={noLine || disabled || blocked}
                onClick={() => onToggleSound(sound.id as SoundId)}
                title={sound.cue}
              >
                [{sound.id}]
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel-rule" />

      <div className="dials">
        <h3>Stage dials</h3>
        <label className="dial">
          <span className="dial-head">
            <span>Pace</span>
            <output>{pace.toFixed(2)}×</output>
          </span>
          <input
            type="range"
            min={0.7}
            max={1.3}
            step={0.05}
            value={pace}
            disabled={disabled}
            style={vars({ "--fill": `${Math.round(((pace - 0.7) / 0.6) * 100)}%` })}
            onChange={(event) => onPace(Number(event.target.value))}
          />
          <span className="dial-ends">
            <span>Measured</span>
            <span>Brisk</span>
          </span>
        </label>
        <label className="dial">
          <span className="dial-head">
            <span>Pitch</span>
            <output>{pitch > 0 ? "+" : ""}{pitch.toFixed(2)}</output>
          </span>
          <input
            type="range"
            min={-0.3}
            max={0.3}
            step={0.05}
            value={pitch}
            disabled={disabled}
            style={vars({ "--fill": `${Math.round(((pitch + 0.3) / 0.6) * 100)}%` })}
            onChange={(event) => onPitch(Number(event.target.value))}
          />
          <span className="dial-ends">
            <span>Deeper</span>
            <span>Brighter</span>
          </span>
        </label>
        <div className="dials-foot">
          <button
            type="button"
            className="text-button"
            onClick={onResetDials}
            disabled={disabled || (pace === 1 && pitch === 0)}
          >
            Reset dials
          </button>
          <span>Small moves sound best.</span>
        </div>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Key form                                                            */
/* ------------------------------------------------------------------ */

interface KeyFormProps {
  open: boolean;
  pendingPerform: boolean;
  hasServerKey: boolean;
  clientKey: string;
  onSave: (key: string) => void;
}

function KeyForm({ open, pendingPerform, hasServerKey, clientKey, onSave }: KeyFormProps) {
  const [value, setValue] = useState(clientKey);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  useEffect(() => {
    if (!open) return;
    setValue(clientKey);
    setShow(false);
    setError("");
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open, clientKey]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      setError("Paste your Sarvam API key first.");
      inputRef.current?.focus();
      return;
    }
    onSave(trimmed);
  }

  return (
    <form className="key-form" onSubmit={submit}>
      <p className="modal-lede">
        Bulbul v4 Pro is limited-access, so use a Sarvam API subscription key from an account
        where it has been switched on.
      </p>

      {hasServerKey ? (
        <div className="key-server-note">
          <CheckIcon />
          <span>
            This server already has a key loaded from <code>.env</code>. A key saved here takes
            priority for requests sent from this tab.
          </span>
        </div>
      ) : null}

      <label className="field-label" htmlFor={inputId}>
        Sarvam API key
      </label>
      <div className="key-field">
        <input
          ref={inputRef}
          id={inputId}
          name="sarvam-key"
          type={show ? "text" : "password"}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError("");
          }}
          placeholder="Paste your Sarvam API key"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${inputId}-error` : undefined}
        />
        <button
          type="button"
          className="key-show"
          onClick={() => setShow((previous) => !previous)}
          aria-label={show ? "Hide key" : "Show key"}
          aria-pressed={show}
        >
          {show ? "Hide" : "Show"}
        </button>
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="field-error" role="alert">
          {error}
        </p>
      ) : null}

      <p className="key-trust">
        The key stays in this tab&apos;s sessionStorage and goes only to the local server, which
        passes it to Sarvam. It is never written into this project.
      </p>

      {pendingPerform ? (
        <p className="key-pending">Your scene starts recording as soon as the key is saved.</p>
      ) : null}

      <div className="key-actions">
        <button type="submit" className="primary-btn">
          {pendingPerform ? "Save key & perform" : "Save key"}
        </button>
        {clientKey ? (
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              setValue("");
              onSave("");
            }}
          >
            Remove from this tab
          </button>
        ) : null}
      </div>

      <div className="modal-links">
        <a href={DOCS_URL} target="_blank" rel="noreferrer">
          Read the Bulbul v4 Pro docs
        </a>
        <a href="https://docs.sarvam.ai/api/developer-tools/build-with-ai.md" target="_blank" rel="noreferrer">
          API setup notes for agents
        </a>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Little printed bits                                                 */
/* ------------------------------------------------------------------ */

function Stamp() {
  const pathId = useId().replace(/:/g, "");
  return (
    <svg className="stamp" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <path
          id={pathId}
          d="M60 60 m -43 0 a 43 43 0 1 1 86 0 a 43 43 0 1 1 -86 0"
        />
      </defs>
      <circle cx="60" cy="60" r="56" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <circle
        cx="60"
        cy="60"
        r="34"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeDasharray="1.5 3.5"
      />
      <text
        fill="currentColor"
        fontSize="11.5"
        fontWeight="700"
        letterSpacing="1.5"
        fontFamily="'Bricolage Grotesque', 'Segoe UI', sans-serif"
      >
        <textPath href={`#${pathId}`} startOffset="0">
          BULBUL v4 PRO • TONIGHT ONLY •
        </textPath>
      </text>
      <path
        d="M60 43.5 64.6 53.8 75.6 55.1 67.4 62.8 69.7 73.8 60 68.3 50.3 73.8 52.6 62.8 44.4 55.1 55.4 53.8Z"
        fill="currentColor"
      />
    </svg>
  );
}
