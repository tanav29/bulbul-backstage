import { useCallback, useEffect, useRef } from "react";
import type { KeyboardEvent, MouseEvent } from "react";

export type WaveState = "idle" | "recording" | "ready" | "playing" | "paused";

interface WaveformProps {
  peaks: number[] | null;
  progress: number;
  state: WaveState;
  recordRatio?: number;
  onSeek?: (ratio: number) => void;
}

const IDLE_BARS = 120;
const IDLE_PATTERN = Array.from({ length: IDLE_BARS }, (_, i) => {
  const a = Math.abs(Math.sin(i * 0.33 + 0.8) * Math.sin(i * 0.13 + 0.2));
  const b = Math.abs(Math.sin(i * 0.87 + 1.4));
  return 0.14 + 0.62 * a + 0.24 * b;
});

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function healthBarColor(index: number, count: number, progress: number, active: boolean): string {
  if (active) return "#FF5A4F";
  return index / count < progress ? "#FFD23F" : "rgba(255,246,216,0.24)";
}

export function Waveform({ peaks, progress, state, recordRatio = 0, onSeek }: WaveformProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef(0);
  const live = useRef({ peaks, progress, state, recordRatio });
  live.current = { peaks, progress, state, recordRatio };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = wrap.getBoundingClientRect();
    const width = Math.max(120, Math.round(rect.width));
    const height = Math.max(32, Math.round(rect.height));
    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const { peaks: currentPeaks, progress: rawProgress, state: currentState, recordRatio: rawRecord } = live.current;
    const progress = clamp01(rawProgress);
    const record = clamp01(rawRecord);
    const count = Math.max(26, Math.floor((width + 2) / 5.2));
    const step = width / count;
    const barWidth = Math.min(5, Math.max(2.2, step * 0.56));
    const maxBar = height - 4;
    const phase = phaseRef.current;

    for (let i = 0; i < count; i += 1) {
      const position = (i + 0.5) / count;
      let value: number;

      if (currentState === "recording") {
        const wobble =
          0.16 +
          0.34 * Math.abs(Math.sin(i * 0.31 + phase * 0.7) * Math.cos(i * 0.11 - phase * 0.35)) +
          0.24 * Math.abs(Math.sin(i * 0.61 + phase * 1.1));
        value = Math.min(1, wobble);
      } else if (currentPeaks && currentPeaks.length > 0) {
        const from = Math.floor((i / count) * currentPeaks.length);
        const to = Math.max(from + 1, Math.floor(((i + 1) / count) * currentPeaks.length));
        let max = 0;
        for (let j = from; j < to && j < currentPeaks.length; j += 1) {
          if (currentPeaks[j] > max) max = currentPeaks[j];
        }
        value = max;
      } else {
        const sampleIndex = Math.floor(position * IDLE_PATTERN.length) % IDLE_PATTERN.length;
        value = IDLE_PATTERN[sampleIndex];
      }

      let color: string;
      let heightRatio: number;

      if (currentState === "recording") {
        const done = position <= record;
        const leading = done && position > record - 0.075;
        heightRatio = value * (done ? 0.9 : 0.58);
        if (leading) heightRatio = Math.min(1, heightRatio + 0.18 * Math.abs(Math.sin(phase * 2.3)) + 0.08);
        color = leading ? "#FF5A4F" : done ? "#FFD23F" : "rgba(255,246,216,0.18)";
      } else if (currentState === "idle") {
        heightRatio = value * 0.92;
        color = "rgba(255,246,216,0.28)";
      } else if (currentState === "ready") {
        heightRatio = value * 0.88;
        color = "rgba(255,210,63,0.66)";
      } else {
        heightRatio = value * 0.96;
        const isPlayed = position <= progress;
        const isHead =
          progress > 0 &&
          progress < 1 &&
          Math.abs(position - progress) < 1 / count;
        color = healthBarColor(i, count, progress, isHead);
        if (!isPlayed && !isHead) color = "rgba(255,246,216,0.24)";
      }

      const barHeight = Math.max(3, Math.round(maxBar * heightRatio));
      const x = i * step + (step - barWidth) / 2;
      const y = (height - barHeight) / 2;

      ctx.fillStyle = color;
      ctx.beginPath();
      const radius = barWidth / 2;
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, barWidth, barHeight, radius);
      } else {
        ctx.rect(x, y, barWidth, barHeight);
      }
      ctx.fill();
    }
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(wrap);
    schedule();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [draw]);

  useEffect(() => {
    if (state !== "recording" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const frame = requestAnimationFrame(draw);
      return () => cancelAnimationFrame(frame);
    }

    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      if (now - last > 32) {
        phaseRef.current += now - last > 120 ? 0.04 : 0.085;
        last = now;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state, progress, peaks, recordRatio, draw]);

  const handleClick = (event: MouseEvent<HTMLCanvasElement>) => {
    if (!onSeek) return;
    const rect = event.currentTarget.getBoundingClientRect();
    onSeek(clamp01((event.clientX - rect.left) / rect.width));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    if (!onSeek) return;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      onSeek(clamp01(progress + 0.04));
    } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      onSeek(clamp01(progress - 0.04));
    } else if (event.key === "Home") {
      event.preventDefault();
      onSeek(0);
    } else if (event.key === "End") {
      event.preventDefault();
      onSeek(1);
    }
  };

  return (
    <div className="waveform" ref={wrapRef}>
      <canvas
        ref={canvasRef}
        className={`waveform-canvas ${onSeek ? "is-seekable" : ""}`}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={onSeek ? 0 : undefined}
        role={onSeek ? "slider" : "img"}
        aria-label={onSeek ? "Scene waveform. Use the arrow keys to seek." : "Audio waveform"}
        aria-valuemin={onSeek ? 0 : undefined}
        aria-valuemax={onSeek ? 100 : undefined}
        aria-valuenow={onSeek ? Math.round(progress * 100) : undefined}
      />
    </div>
  );
}
