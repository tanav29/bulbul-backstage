export const MAX_LINE_CHARS = 500;
export const MAX_SOUNDS_PER_LINE = 2;
export const SILENCE_BETWEEN_LINES = 0.2;

export interface Segment {
  id: string;
  start: number;
  end: number;
}

export interface Mix {
  url: string;
  blob: Blob;
  duration: number;
  segments: Segment[];
  peaks: number[];
}

/** Build the exact string sent to Bulbul v4 Pro: one emotion, words, then sound cues. */
export function buildPayload(emotion: string, text: string, sounds: string[]): string {
  const body = text.trim();
  const cues = sounds.map((sound) => `[${sound}]`).join(" ");
  return `<${emotion}>${body}${cues ? ` ${cues}` : ""}</${emotion}>`;
}

export function estimateRuntime(
  lines: { text: string; sounds: string[] }[],
  pace: number,
): number {
  const total = lines.reduce((seconds, line) => {
    const words = line.text.trim().split(/\s+/).filter(Boolean).length;
    return seconds + Math.max(1.5, words / 2.45) + line.sounds.length * 0.55 + 0.9;
  }, 0);
  return Math.max(1, Math.round(total / Math.max(0.5, pace)));
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Decode every line, join them with a breath of silence, and return one WAV.
 * Segments map the joined timeline back to the line that is speaking.
 */
export async function stitchAudio(
  clips: { id: string; audio: string }[],
  gapSeconds = SILENCE_BETWEEN_LINES,
): Promise<Mix> {
  if (clips.length === 0) throw new Error("No clips to stitch.");

  const context = new OfflineAudioContext(1, 1, 44100);
  const decoded: AudioBuffer[] = [];
  for (const clip of clips) {
    const buffer = await context.decodeAudioData(base64ToArrayBuffer(clip.audio));
    decoded.push(buffer);
  }

  const sampleRate = decoded[0].sampleRate;
  const channels = Math.max(1, ...decoded.map((buffer) => buffer.numberOfChannels));
  const gapFrames = Math.round(gapSeconds * sampleRate);
  const totalFrames =
    decoded.reduce((sum, buffer) => sum + buffer.length, 0) +
    gapFrames * Math.max(0, decoded.length - 1);

  const joined = context.createBuffer(channels, totalFrames, sampleRate);
  const segments: Segment[] = [];
  let cursor = 0;

  decoded.forEach((buffer, index) => {
    for (let channel = 0; channel < channels; channel += 1) {
      const source = buffer.getChannelData(Math.min(channel, buffer.numberOfChannels - 1));
      joined.copyToChannel(source, channel, cursor);
    }
    segments.push({
      id: clips[index].id,
      start: cursor / sampleRate,
      end: (cursor + buffer.length) / sampleRate,
    });
    cursor += buffer.length + (index < decoded.length - 1 ? gapFrames : 0);
  });

  const peaks = computePeaks(joined, 120);
  const blob = encodeWav(joined);

  return {
    url: URL.createObjectURL(blob),
    blob,
    duration: joined.duration,
    segments,
    peaks,
  };
}

function computePeaks(buffer: AudioBuffer, buckets: number): number[] {
  const channel = buffer.getChannelData(0);
  const bucketSize = Math.max(1, Math.floor(channel.length / buckets));
  const raw: number[] = [];

  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = bucket * bucketSize;
    const end = Math.min(channel.length, start + bucketSize);
    let peak = 0;
    for (let i = start; i < end; i += 1) {
      const value = Math.abs(channel[i]);
      if (value > peak) peak = value;
    }
    raw.push(peak);
  }

  const loudest = Math.max(0.001, ...raw);
  return raw.map((peak) => Math.min(1, Math.max(0.04, Math.pow(peak / loudest, 0.72))));
}

function encodeWav(buffer: AudioBuffer): Blob {
  const channels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const frames = buffer.length;
  const blockAlign = channels * 2;
  const dataSize = frames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, dataSize, true);

  const sources: Float32Array[] = [];
  for (let channel = 0; channel < channels; channel += 1) {
    sources.push(buffer.getChannelData(channel));
  }

  let offset = 44;
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, sources[channel][frame]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeAscii(view: DataView, offset: number, value: string): void {
  for (let i = 0; i < value.length; i += 1) view.setUint8(offset + i, value.charCodeAt(i));
}
