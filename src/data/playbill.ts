import { SCENES } from "./scenes.js";
import { emotionIds, soundIds } from "../lib/pro.js";

export type EmotionId = (typeof emotionIds)[number];
export type SoundId = (typeof soundIds)[number];

export interface Emotion {
  id: EmotionId;
  label: string;
  cue: string;
  hint: string;
  color: string;
  ink: string;
}

export interface Sound {
  id: SoundId;
  cue: string;
}

export interface Actor {
  id: string;
  name: string;
  role: string;
  voice: string;
  color: string;
  avatar: 0 | 1 | 2 | 3;
}

export interface Line {
  id: string;
  actorId: string;
  emotion: EmotionId;
  text: string;
  sounds: SoundId[];
}

export interface Scene {
  id: string;
  title: string;
  tabTitle: string;
  blurb: string;
  subtitle: string;
  languageCode: string;
  cast: Actor[];
  lines: Line[];
}

/**
 * The twelve tags Bulbul v4 Pro understands. Anything else is ignored or read
 * aloud, so the UI only ever emits values from these two lists.
 */
export const EMOTIONS: Emotion[] = [
  {
    id: "happy",
    label: "Happy",
    cue: "Joy, good news",
    hint: "Lift the corners. Exclamation marks and a little laugh go a long way.",
    color: "#FFC43D",
    ink: "#2B1A00",
  },
  {
    id: "sad",
    label: "Sad",
    cue: "Grief, a goodbye",
    hint: "Slow down. Let the sentence trail off... and give it room to land.",
    color: "#76A3FF",
    ink: "#07152E",
  },
  {
    id: "angry",
    label: "Angry",
    cue: "Anger, confrontation",
    hint: "Short, clipped sentences. Let the consonants bite.",
    color: "#FF625E",
    ink: "#2B0707",
  },
  {
    id: "fear",
    label: "Fear",
    cue: "Panic, suspense",
    hint: "Break the sentence. Leave the thought unfinished.",
    color: "#A78BFA",
    ink: "#190D3D",
  },
  {
    id: "confused",
    label: "Confused",
    cue: "Doubt, puzzlement",
    hint: "Questions work harder than statements. Pause before the turn.",
    color: "#57DDC6",
    ink: "#032B26",
  },
  {
    id: "lust",
    label: "Lust",
    cue: "Adult romance",
    hint: "Low and close. Keep it playful, and keep it for grown-ups.",
    color: "#FF88B4",
    ink: "#3A0A1F",
  },
  {
    id: "whisper",
    label: "Whisper",
    cue: "Secrets, night scenes",
    hint: "One short line, said quietly. Some voices whisper better than others.",
    color: "#C7C1F2",
    ink: "#1A1640",
  },
  {
    id: "shout",
    label: "Shout",
    cue: "Warnings, calling out",
    hint: "One big line at a time. Don't stack two shouts back to back.",
    color: "#FF9345",
    ink: "#2E1200",
  },
];

export const SOUNDS: Sound[] = [
  { id: "LAUGH", cue: "Amusement, relief" },
  { id: "CRY", cue: "Grief, overwhelmed" },
  { id: "SIGH", cue: "Tired, giving in" },
  { id: "COUGH", cue: "Illness, awkward pause" },
];

export const EMOTION_IDS = EMOTIONS.map((emotion) => emotion.id);
export const SOUND_IDS = SOUNDS.map((sound) => sound.id);

export { SCENES };

/** Clone the script lines so each scene's edits live independently in memory. */
export function initialScripts(): Record<string, Line[]> {
  return Object.fromEntries(
    SCENES.map((scene) => [scene.id, scene.lines.map((line) => ({ ...line, sounds: [...line.sounds] }))]),
  );
}
