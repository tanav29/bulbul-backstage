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
import {
  Angry, AudioLines, BookOpen, Check as CheckIcon, ChevronDown, Clock3,
  Cable, CloudCheck, CloudOff, CloudUpload, Download, Frown, Heart, KeyRound,
  Laugh, List, Megaphone, Menu, MessageCircle, Mic, Pause, Pencil, Play,
  Plus, RotateCcw, SlidersHorizontal, Smile, Trash2, Users,
  TriangleAlert as WarningIcon, Wind, Droplets, CircleHelp, Annoyed, X,
} from "lucide-react";
import { SpeakerBars } from "./components/Icons";
import { CastPanel } from "./components/CastPanel";
import { SidePanel } from "./components/SidePanel";
import { Avatar } from "./components/Avatar";
import { Modal } from "./components/Modal";
import { AgentAccess } from "./components/AgentAccess";
import { Waveform } from "./components/Waveform";
import {
  estimateRuntime,
  formatTime,
  stitchAudio,
} from "./lib/audio";
import { proVoices } from "./data/voices.js";
import {
  buildPayload, characterCount, languages, MAX_LINE_CHARS, MAX_SOUNDS_PER_LINE,
  paceRange, payloadProblem, pitchRange, soundCount, splitDialogue,
} from "./lib/pro.js";
import type { Mix } from "./lib/audio";
import {
  EMOTIONS,
  SOUNDS,
  SCENES,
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
const moods = {
  happy: Smile, sad: Frown, angry: Angry, fear: Annoyed,
  confused: CircleHelp, lust: Heart, whisper: MessageCircle, shout: Megaphone,
};
const soundIcons = { LAUGH: Laugh, CRY: Droplets, SIGH: Wind, COUGH: AudioLines };

function soundLabel(id: SoundId) {
  return id[0] + id.slice(1).toLowerCase();
}
const DOCS_URL =
  "https://sarvam-preview-01a2a6dd-b898-7320-b77f-85dbd2eaa570.docs.buildwithfern.com/api/api-guides-tutorials/text-to-speech/bulbul-v4-pro";

const EMOTION_BY_ID = Object.fromEntries(EMOTIONS.map((emotion) => [emotion.id, emotion])) as Record<
  EmotionId,
  Emotion
>;

const CONFETTI_COLORS = ["#FFD23F", "#FF5A4F", "#2DD4BF", "#9B7BFF", "#FF6FAE", "#5B9BFF"];
const CONFETTI = Array.from({ length: 36 }, (_, index) => {
  const angle = (index / 36) * Math.PI * 2 + 0.15;
  const distance = 170 + ((index * 61) % 210);
  return {
    dx: Math.round(Math.cos(angle) * distance),
    dy: Math.round(Math.sin(angle) * distance * 0.82) - 70,
    rot: ((index * 137) % 720) - 360,
    color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
    delay: (index % 6) * 0.025,
    round: index % 3 === 0,
  };
});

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
  | { ok: false; status: number; message: string; retryAt?: number; requestId?: string | null };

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
    const retry = response.headers.get("Retry-After");
    const retryAt = !retry ? 0 : /^\d+$/.test(retry) ? Date.now() + Number(retry) * 1000 : Date.parse(retry);
    return {
      retryAt: Number.isFinite(retryAt) && retryAt > Date.now() ? retryAt : undefined,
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

interface StudioProps {
  scene: Scene;
  onUpdate: (scene: Scene) => void;
  library: ReactNode;
  status: string;
}

export default function App({ scene, onUpdate, library, status }: StudioProps) {
  const [panel, setPanel] = useState<"left" | "right" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const SaveIcon = status === "Saved" ? CloudCheck : status === "Saving…" ? CloudUpload : CloudOff;
  const scripts: Record<string, Line[]> = { [scene.id]: scene.lines };
  const setScripts = (update: (previous: Record<string, Line[]>) => Record<string, Line[]>) => {
    onUpdate({ ...scene, lines: update(scripts)[scene.id] ?? [] });
  };
  const lines = scene.lines;
  const cast = scene.cast;
  const castById = useMemo(() => new Map(cast.map((actor) => [actor.id, actor])), [cast]);

  const [selectedId, setSelectedId] = useState<string | null>(scene.lines[0]?.id ?? null);
  const [pace, setPace] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [retryAt, setRetryAt] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setTimeout(() => setRetryAt(0), Math.max(0, retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [retryAt]);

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
  const [agentAccessOpen, setAgentAccessOpen] = useState(false);
  const [pendingPerform, setPendingPerform] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [party, setParty] = useState(0);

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
    if (!party) return;
    const timer = window.setTimeout(() => setParty(0), 1800);
    return () => window.clearTimeout(timer);
  }, [party]);

  useEffect(() => {
    mixRef.current = mix;
  }, [mix]);

  useEffect(
    () => () => {
      // Switching scripts must stop the previous script's workers from queuing takes.
      runIdRef.current += 1;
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
    if (!hasSound && target.sounds.length + soundCount(target.text) >= MAX_SOUNDS_PER_LINE) {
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
      textarea?.scrollIntoView({ behavior: "auto", block: "center" });
    }, 70);
  }

  function splitLine(index: number) {
    if (busy) return;
    const line = lines[index];
    const parts = splitDialogue(line, scene.languageCode);
    if (!parts) {
      pushToast("info", "Shorten the longest sentence or add a sentence break before splitting.");
      return;
    }
    const takes = parts.map((text, i) => ({
      ...line, text, id: i ? crypto.randomUUID() : line.id,
      sounds: i === parts.length - 1 ? line.sounds : [],
    }));
    clearStage();
    onUpdate({ ...scene, lines: [...lines.slice(0, index), ...takes, ...lines.slice(index + 1)] });
    setSelectedId(line.id);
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
    const fresh = structuredClone(SCENES.find(item => item.id === scene.id)?.lines ?? scene.lines);
    clearStage();
    setScripts((previous) => ({ ...previous, [scene.id]: fresh }));
    setSelectedId(fresh[0]?.id ?? null);
    setPace(1);
    setPitch(0);
    pushToast("info", "Scene reset to the house script.");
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
    if (busy || !total || retryAt) return;
    void startPerform();
  }

  async function startPerform(overrideKey?: string) {
    if (busy || retryAt) return;
    if (!Object.hasOwn(languages, scene.languageCode)) {
      pushToast("error", "Choose a language in Scene settings.");
      return;
    }

    // Validate before spending a single request.
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      const payload = buildPayload(line.emotion, line.text, line.sounds);
      const actor = castById.get(line.actorId);
      const problem = !actor ? "Select a character for this line."
        : !proVoices.has(actor.voice) ? `Choose a Pro voice for ${actor.name} in Cast.`
        : payloadProblem(payload);
      if (problem) {
        setSelectedId(line.id);
        window.setTimeout(() => {
          document.getElementById(`cue-${line.id}`)?.scrollIntoView({
            behavior: "auto",
            block: "center",
          });
          document.getElementById(`cue-text-${line.id}`)?.focus();
        }, 40);
        pushToast("error", `Line ${index + 1}. ${problem}`);
        return;
      }
    }

    if (!(overrideKey || serverKey || clientKeyRef.current)) {
      setPendingPerform(true);
      setKeyModalOpen(true);
      return;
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
          if (result.retryAt && result.retryAt > Date.now()) {
            const until = result.retryAt;
            setRetryAt(previous => Math.max(previous, until));
          }
          if (FATAL_STATUSES.has(result.status) || result.status === 429 || result.retryAt) {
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
      pushToast("success", "Scene ready to play.");
      if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setParty((count) => count + 1);
      }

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
    } catch (error) {
      // Pausing before play() resolves cancels the pending playback.
      if (error instanceof DOMException && error.name === "AbortError") return;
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
      if (event.target instanceof Element && event.target.closest("dialog")) return;
      event.preventDefault();
      handlePerform();
    }
  }

  const performLabel = busy
    ? stitching
      ? "Stitching takes…"
      : "Recording…"
    : retryAt
      ? `Retry after ${new Date(retryAt).toLocaleTimeString()}`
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

  const exampleLine = selectedLine ?? lines[0] ?? { emotion: "happy" as const, text: "", sounds: [] };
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
    <div
      className={`app${busy || isPlaying ? " is-live" : ""}${busy ? " is-recording" : ""}`}
      onKeyDown={handleShortcut}
    >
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
        <button className="icon-btn library-toggle" aria-label="Scripts and cast" onClick={() => setPanel("left")}><Menu /></button>
        <div className="brand">
          <img className="brand-mark" src="/favicon.svg" alt="" width="38" height="38" />
          <span className="brand-name">Bulbul <em>Backstage</em></span>
          <span className="brand-tag">Radio theatre</span>
        </div>
        <div className={`save-status ${SaveIcon === CloudOff ? "is-error" : ""}`} role="status" title={status}>
          <SaveIcon /><span>{status}</span>
        </div>
        <div className="top-actions">
          <button type="button" className="top-btn" onClick={() => setAgentAccessOpen(true)} aria-label="Agent access">
            <Cable />
            <span>Agent access</span>
          </button>
          <button
            type="button"
            className="top-btn"
            onClick={() => setMethodModalOpen(true)}
            aria-label="How it works"
          >
            <BookOpen />
            <span>How it works</span>
          </button>
          <button
            type="button"
            className={`top-btn key-btn ${hasKey ? "is-ready" : "needs-key"}`}
            onClick={openKeyModal}
            title={keyTitle}
            aria-label={hasKey ? "API key settings. Key ready." : "Add API key"}
          >
            <KeyRound />
            <span className="key-dot" aria-hidden="true" />
            <span className="key-label">{hasKey ? "Key ready" : "Add API key"}</span>
          </button>
        </div>
        <span className="marquee-lights" aria-hidden="true" />
      </header>

      <main className="workspace">
        <SidePanel side="left" open={panel === "left"} onClose={() => setPanel(null)}>
          {library}
          <CastPanel
            languageCode={scene.languageCode}
            cast={cast}
            selectedActorId={selectedActor?.id}
            playingActorId={playingActor?.id}
            onCast={id => { castSelected(id); setPanel(null); }}
            onSave={actor => {
              const previous = castById.get(actor.id);
              if (previous && previous.voice !== actor.voice) clearStage();
              onUpdate({ ...scene, cast: previous
                ? cast.map(member => member.id === actor.id ? actor : member)
                : [...cast, actor] });
            }}
            disabled={busy}
          />
        </SidePanel>

        <section className="stage-column" aria-label="Script">
          <article className="script-sheet" aria-label={`Script for ${scene.title}`}>
            <header className="sheet-head">
              <div className="scene-info">
                <label className="scene-title" data-title={scene.title || "Untitled script"}>
                  <input
                    aria-label="Script title"
                    placeholder="Untitled script"
                    value={scene.title}
                    disabled={busy}
                    onChange={event => onUpdate({ ...scene, title: event.target.value, tabTitle: event.target.value })}
                  />
                  <Pencil />
                </label>
                {scene.subtitle ? <p className="scene-blurb">{scene.subtitle}</p> : null}
                <div className="meta-facts">
                  <span><List />{total} {total === 1 ? "line" : "lines"}</span>
                  <span><Users />{cast.length} {cast.length === 1 ? "voice" : "voices"}</span>
                  <span><Clock3 />~{formatTime(total ? estimate : 0)}</span>
                </div>
              </div>
              <div className="sheet-actions">
                {SCENES.some(item => item.id === scene.id) && (
                  <button className="icon-btn reset-btn" title="Reset scene" aria-label="Reset scene" onClick={() => setConfirmReset(true)} disabled={busy}>
                    <RotateCcw />
                  </button>
                )}
                <button className="add-line-btn" onClick={addLine} disabled={busy}>
                  <Plus /> Add line
                </button>
              </div>
            </header>
            {!total && <div className="empty">
              <AudioLines />
              <h2>Start your script</h2>
              <p>Add a line, then choose who speaks it and how it sounds.</p>
            </div>}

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
                    onDirect={() => setPanel("right")}
                    clip={clips[line.id]}
                    onSelect={selectLine}
                    onChangeText={handleText}
                    onChangeActor={handleActorChange}
                    onChangeEmotion={handleEmotionChange}
                    onToggleSound={toggleSound}
                    onRemove={removeLine}
                    onSplit={splitLine}
                  />
                );
              })}
            </div>

            <div className="sheet-foot">
              <button type="button" className="add-line-btn" onClick={addLine} disabled={busy}>
                <Plus />
                <span>{total ? "Add line" : "Add first line"}</span>
              </button>
            </div>
          </article>
        </section>

        <SidePanel side="right" open={panel === "right"} onClose={() => setPanel(null)}>
          <MoodPanel
            languageCode={scene.languageCode}
            onLanguage={languageCode => {
              clearStage();
              onUpdate({ ...scene, languageCode });
            }}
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
        </SidePanel>
      </main>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} kicker="Scene change" title="Reset scene?">
        <p className="modal-lede">This replaces your dialogue with the original script and resets pace and pitch. Character edits will stay.</p>
        <div className="modal-actions">
          <button className="secondary-btn" onClick={() => setConfirmReset(false)}>Cancel</button>
          <button className="primary-btn" onClick={() => { resetScene(); setConfirmReset(false); }}>Reset scene</button>
        </div>
      </Modal>

      <div className="dock-wrap">
        <section className="dock" aria-label="Stage desk">
          <button
            type="button"
            className="perform-btn"
            onClick={handlePerform}
            disabled={busy || !total || !!retryAt}
            title="Record this scene with Bulbul v4 Pro (Ctrl or Command + Enter)"
          >
            {busy ? <span className="spinner" aria-hidden="true" /> : <Mic />}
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
            {isPlaying ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>

          <div className="dock-center">
            <div className="dock-status-row">
              <div className="dock-status" role="status">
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
                  null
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
            <Download />
            <span>Download</span>
          </button>
        </section>
      </div>

      {party > 0 && !busy ? (
        <div className="confetti" key={party} aria-hidden="true">
          {CONFETTI.map((piece, index) => (
            <i
              key={index}
              className={piece.round ? "is-round" : ""}
              style={vars({
                "--dx": `${piece.dx}px`,
                "--dy": `${piece.dy}px`,
                "--rot": `${piece.rot}deg`,
                "--c": piece.color,
                "--delay": `${piece.delay}s`,
              })}
            />
          ))}
        </div>
      ) : null}

      <div className="toast-stack" aria-live="polite" aria-atomic="false">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            <span className="toast-mark" aria-hidden="true" />
            <span>{toast.text}</span>
          </div>
        ))}
      </div>

      <AgentAccess open={agentAccessOpen} onClose={() => setAgentAccessOpen(false)} />

      <Modal
        open={keyModalOpen}
        onClose={closeKeyModal}
        kicker="Backstage pass"
        title="Sarvam API key"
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
        kicker="The playbook"
        title="How it works"
      >
        <div className="method-body">
          <p className="modal-lede">
            Each line becomes a separate Bulbul v4 Pro recording. The studio joins them into a WAV with a short pause between lines.
          </p>
          <ol className="method-steps">
            <li><strong>Cast a voice.</strong> Edit a character to search by language or use case. For whispers, try a soft voice and a single short sentence.</li>
            <li><strong>Set the scene language.</strong> Use native scripts for Indian names and places, even in English dialogue. Spell out ambiguous dates and numbers.</li>
            <li><strong>Direct each line.</strong> Pick one emotion. Sound buttons add cues at the end. Type [LAUGH], [SIGH], [CRY] or [COUGH] at a pause for precise timing. Use up to two sounds in total.</li>
            <li><strong>Keep it short.</strong> Emotion can fade after the first sentence. Split long dialogue at a sentence break to fit 500 characters including tags.</li>
            <li><strong>Review before sharing.</strong> Listen for missed words or cues and disclose AI-generated speech if listeners might mistake it for a real recording.</li>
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
  onDirect: () => void;
  onChangeText: (lineId: string, text: string) => void;
  onChangeActor: (lineId: string, actorId: string) => void;
  onChangeEmotion: (lineId: string, emotion: EmotionId) => void;
  onToggleSound: (lineId: string, soundId: SoundId) => void;
  onRemove: (lineId: string) => void;
  onSplit: (index: number) => void;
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
  onDirect,
  onChangeText,
  onChangeActor,
  onChangeEmotion,
  onToggleSound,
  onRemove,
  onSplit,
}: CueRowProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const emotion = EMOTION_BY_ID[line.emotion] ?? EMOTIONS[0];
  const payload = buildPayload(line.emotion, line.text, line.sounds);
  const count = characterCount(payload);
  const problem = line.text.trim() ? payloadProblem(payload) : null;
  const overLimit = count > MAX_LINE_CHARS;
  const nearLimit = !overLimit && count > MAX_LINE_CHARS - 40;
  const MoodIcon = moods[emotion.id];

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
    const element = textareaRef.current;
    if (!element) return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      resize();
    });
    observer.observe(element);
    void document.fonts?.ready.then(() => {
      if (alive) resize();
    });
    return () => {
      alive = false;
      observer.disconnect();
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
      style={vars({ "--actor": actor.color || "#FFD23F" })}
      onFocus={() => onSelect(line.id)}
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
          label={actor.name || "Unnamed"}
          icon={<Avatar variant={actor.avatar} color={actor.color} size="sm" />}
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
          label={emotion.label}
          icon={<MoodIcon />}
          mood={emotion.id}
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
            <AudioLines />{soundLabel(soundId)}<X />
          </button>
        ))}

        <span className="cue-spacer" />
        <button className="icon-btn direction-toggle" aria-label={`Direct line ${index + 1}`} onClick={onDirect}>
          <SlidersHorizontal />
        </button>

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
          <Trash2 />
        </button>
      </div>

      <div className="cue-editor">
      <div className="cue-text cue-highlight" aria-hidden="true">
        {line.text.split(/(\[(?:LAUGH|CRY|SIGH|COUGH)\])/g).map((part, i) =>
          /^\[(?:LAUGH|CRY|SIGH|COUGH)\]$/.test(part)
            ? <span className="inline-sound-badge" key={i}>{part}</span>
            : part)}{line.text.endsWith("\n") ? "\u200b" : ""}
      </div>
      <textarea
        ref={textareaRef}
        id={`cue-text-${line.id}`}
        className="cue-text"
        value={line.text}
        rows={1}
        placeholder="Write what this voice says..."
        onChange={(event) => onChangeText(line.id, event.target.value)}
        disabled={disabled}
        spellCheck={false}
        autoCorrect="off"
        autoCapitalize="sentences"
        aria-label={`Line ${index + 1}, spoken by ${actor.name}`}
      />
      </div>

      {Array.from(line.text.matchAll(/\[(LAUGH|CRY|SIGH|COUGH)\]/g)).length > 0 && (
        <div className="inline-cue-list" aria-label={`Remove sound cues from line ${index + 1}`}>
          {Array.from(line.text.matchAll(/\[(LAUGH|CRY|SIGH|COUGH)\]/g)).map((match) => (
            <button key={match.index} type="button" className="cue-sound-pill" disabled={disabled}
              aria-label={`Remove ${soundLabel(match[1] as SoundId)} sound cue at character ${(match.index ?? 0) + 1} from line ${index + 1}`}
              onClick={() => {
                const start = match.index ?? 0;
                onChangeText(line.id, line.text.slice(0, start) + line.text.slice(start + match[0].length));
              }}>
              <AudioLines />{soundLabel(match[1] as SoundId)}<X />
            </button>
          ))}
        </div>
      )}

      <div className="inline-sounds" aria-label={`Insert sound cue in line ${index + 1}`}>
        <span>Insert at cursor:</span>
        {SOUNDS.map(sound => (
          <button key={sound.id} type="button" className="split-btn"
            disabled={disabled || line.sounds.length + soundCount(line.text) >= MAX_SOUNDS_PER_LINE}
            onClick={() => {
              const element = textareaRef.current;
              if (!element) return;
              const position = element.selectionStart;
              const before = line.text.slice(0, position);
              const after = line.text.slice(position);
              // Do not insert inside an existing cue.
              if (before.lastIndexOf("[") > before.lastIndexOf("]")) return;
              const insertion = `${before && !/\s$/.test(before) ? " " : ""}[${sound.id}]${after && !/^\s/.test(after) ? " " : ""}`;
              onChangeText(line.id, before + insertion + after);
              requestAnimationFrame(() => {
                element.focus();
                element.setSelectionRange(position + insertion.length, position + insertion.length);
              });
            }}
            title={`Insert [${sound.id}] at the cursor`}>
            {soundLabel(sound.id)}
          </button>
        ))}
      </div>

      {problem && (
        <div className="cue-message is-error">
          <WarningIcon />
          <span>{problem}</span>
          {overLimit && <button type="button" className="split-btn" disabled={disabled} onClick={() => onSplit(index)}>Split line</button>}
        </div>
      )}
      {clip?.status === "error" && clip.error ? (
        <p className="cue-message is-error">
          <WarningIcon />
          <span>{clip.error} {clip.requestId && <small>Request ID {clip.requestId}</small>}</span>
        </p>
      ) : null}

      {clip?.status === "done" && clip.warnings && clip.warnings.length > 0 ? (
        <p className="cue-message is-note">
          <WarningIcon />
          <span>{clip.warnings.join(" ")} {clip.requestId && <small>Request ID {clip.requestId}</small>}</span>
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
  label: string;
  icon: ReactNode;
  mood?: EmotionId;
  ariaLabel: string;
  children: ReactNode;
}

function PillSelect({ value, onChange, disabled, label, icon, mood, ariaLabel, children }: PillSelectProps) {
  return (
    <span className="pill-select" data-mood={mood}>
      {icon}<span>{label}</span><ChevronDown />
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        disabled={disabled}
        aria-label={ariaLabel}
      >
        {children}
      </select>
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Mood panel                                                          */
/* ------------------------------------------------------------------ */

interface MoodPanelProps {
  languageCode: string;
  onLanguage: (code: string) => void;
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
  languageCode,
  onLanguage,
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

  const soundsUsed = selectedLine ? selectedLine.sounds.length + soundCount(selectedLine.text) : 0;
  const soundLimitReached = soundsUsed >= MAX_SOUNDS_PER_LINE;
  const noLine = !selectedLine;

  return (
    <section className="mood-panel" aria-label="Direction">
      <header className="panel-head">
        <h2>Line direction</h2>
        <span className="directed-actor">{selectedActorName}</span>
        <span className="line-badge" title={selectedActorName ?? undefined}>
          {noLine ? "No line" : `Line ${String(selectedIndex + 1).padStart(2, "0")}`}
        </span>
      </header>

      <div className="mood-director">
        <h3>Emotion</h3>
        <div className="mood-grid">
          {EMOTIONS.map((emotion) => {
            const isOn = selectedLine?.emotion === emotion.id;
            const Icon = moods[emotion.id];
            return (
              <button
                key={emotion.id}
                type="button"
                className={`mood-btn ${isOn ? "is-on" : ""}`}
                data-mood={emotion.id}
                aria-pressed={isOn}
                disabled={noLine || disabled}
                onClick={() => onSetEmotion(emotion.id)}
                title={`${emotion.cue}. ${emotion.hint}`}
              >
                <Icon />
                <span>{emotion.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="sounds-block">
        <div className="mini-head">
          <h3>Sound cues</h3>
          <span>{soundsUsed}/{MAX_SOUNDS_PER_LINE}</span>
        </div>

        <div className="sound-grid">
          {SOUNDS.map((sound) => {
            const isOn = Boolean(selectedLine?.sounds.includes(sound.id as SoundId));
            const blocked = !isOn && soundLimitReached;
            const Icon = soundIcons[sound.id];
            return (
              <button
                key={sound.id}
                type="button"
                className={`sound-btn ${isOn ? "is-on" : ""}`}
                aria-pressed={isOn}
                disabled={noLine || disabled || blocked}
                onClick={() => onToggleSound(sound.id as SoundId)}
                title={`${sound.cue}. Plays at the end of the line.`}
              >
                <Icon /> {soundLabel(sound.id)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="panel-rule" />

      <div className="dials">
        <header className="panel-head">
          <h2>Scene settings</h2>
          <button
            type="button"
            className="icon-btn"
            title="Reset pace and pitch"
            aria-label="Reset pace and pitch"
            onClick={onResetDials}
            disabled={disabled || (pace === 1 && pitch === 0)}
          >
            <RotateCcw />
          </button>
        </header>
        <label className="scene-language">Language
          <select value={languageCode} disabled={disabled} onChange={event => onLanguage(event.target.value)}>
            {!Object.hasOwn(languages, languageCode) && <option value={languageCode}>Choose language</option>}
            {Object.entries(languages).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
        </label>
        <label className="dial">
          <span className="dial-head">
            <span>Pace</span>
            <output>{pace.toFixed(2)}×</output>
          </span>
          <input
            type="range"
            {...paceRange}
            step={0.05}
            value={pace}
            disabled={disabled}
            style={vars({ "--fill": `${Math.round(((pace - paceRange.min) / (paceRange.max - paceRange.min)) * 100)}%` })}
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
            {...pitchRange}
            step={0.05}
            value={pitch}
            disabled={disabled}
            style={vars({ "--fill": `${Math.round(((pitch - pitchRange.min) / (pitchRange.max - pitchRange.min)) * 100)}%` })}
            onChange={(event) => onPitch(Number(event.target.value))}
          />
          <span className="dial-ends">
            <span>Deeper</span>
            <span>Brighter</span>
          </span>
        </label>
      </div>
    </section>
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
      </div>
    </form>
  );
}
