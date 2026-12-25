// Shared by the editor and the local /api/perform route.
export const languages = {
  "en-IN": "English", "hi-IN": "Hindi", "bn-IN": "Bengali", "gu-IN": "Gujarati",
  "kn-IN": "Kannada", "ml-IN": "Malayalam", "mr-IN": "Marathi", "od-IN": "Odia",
  "pa-IN": "Punjabi", "ta-IN": "Tamil", "te-IN": "Telugu",
};

export const MAX_LINE_CHARS = 500;
export const MAX_SOUNDS_PER_LINE = 2;
export const paceRange = { min: 0.5, max: 2 };
export const pitchRange = { min: -0.5, max: 0.5 };
export const emotionIds = /** @type {const} */ (["happy", "sad", "angry", "fear", "confused", "lust", "whisper", "shout"]);
export const soundIds = /** @type {const} */ (["LAUGH", "CRY", "SIGH", "COUGH"]);
const emotions = new Set(emotionIds);
const soundPattern = new RegExp(`\\[(${soundIds.join("|")})\\]`, "g");

/** @param {string} text */
export function soundCount(text) {
  return text.match(soundPattern)?.length ?? 0;
}

/** @param {string} text */
export function characterCount(text) {
  return Array.from(text).length;
}

/** Validate one studio take, including any cues typed at a pause.
 * @param {string} text
 */
export function payloadProblem(text) {
  const length = characterCount(text);
  if (length > MAX_LINE_CHARS) return `Split this line. It has ${length} characters including tags, and the limit is ${MAX_LINE_CHARS}.`;
  const opening = text.match(/^<([a-z]+)>/);
  let words = text;
  if (opening && emotions.has(opening[1])) {
    words = text.slice(opening[0].length);
    const closing = `</${opening[1]}>`;
    if (words.endsWith(closing)) words = words.slice(0, -closing.length);
  }
  if (soundCount(words) > MAX_SOUNDS_PER_LINE) return "Use at most two sounds per line, including typed cues.";
  words = words.replace(soundPattern, "");
  if (/[<>]/.test(words)) return "Choose the emotion in Line direction and remove markup from the dialogue.";
  if (/[\[\]]/.test(words)) return "Use only [LAUGH], [CRY], [SIGH] or [COUGH] for sounds.";
  if (!/[\p{L}\p{N}]/u.test(words)) return "Add words for the character to say.";
  return null;
}

/** @param {string} emotion @param {string} text @param {string[]} sounds */
export function buildPayload(emotion, text, sounds) {
  const cues = sounds.map(sound => `[${sound}]`).join(" ");
  return `<${emotion}>${text.trim()}${cues ? ` ${cues}` : ""}</${emotion}>`;
}

/** Make an explicit split only when every resulting take can be sent.
 * Keep end cues on the last part and leave typed cues in place.
 * @param {{text: string, emotion: string, sounds: string[]}} line
 * @param {string} languageCode
 */
export function splitDialogue(line, languageCode) {
  if (!Object.hasOwn(languages, languageCode) || !Intl.Segmenter) return null;
  // Intl uses or-IN for Odia. Sarvam REST requires od-IN.
  const locale = languageCode === "od-IN" ? "or-IN" : languageCode;
  const sentences = new Intl.Segmenter(locale, { granularity: "sentence" }).segment(line.text.trim());
  const parts = [];
  let part = "";
  for (const { segment } of sentences) {
    if (part && payloadProblem(buildPayload(line.emotion, part + segment, line.sounds))) {
      parts.push(part.trim());
      part = "";
    }
    part += segment;
  }
  if (part) parts.push(part.trim());
  if (parts.length < 2 || parts.some((text, i) =>
    payloadProblem(buildPayload(line.emotion, text, i === parts.length - 1 ? line.sounds : []))
  )) return null;
  return parts;
}
