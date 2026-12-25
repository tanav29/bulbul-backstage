import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export function BirdMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 56 56" role="img" aria-label="Bulbul Backstage">
      <circle cx="28" cy="28" r="27" fill="#FFB627" />
      <circle cx="28" cy="28" r="25" fill="none" stroke="#1D1528" strokeWidth="1.4" strokeDasharray="2 5" opacity=".55" />
      {/* tail */}
      <path d="M13 31 3.5 27.5l6.2 5.2-6 4.3 9.8-2.2z" fill="#1D1528" />
      {/* body */}
      <path d="M14.5 32.5c0-9.2 6.6-15 15-15 5.8 0 10.4 3.2 12.2 8.1l8.2-2.6-5.4 7c1.3 1.8 2 4 2 6.2 0 6.4-6.8 10.3-15.5 10.3-9.2 0-16.5-5.2-16.5-14z" fill="#1D1528" />
      {/* crest */}
      <path d="M30 19.5c.6-4.6 4.8-8 9.8-7.4-2.8 1.6-4.6 4.2-5.2 7.7z" fill="#1D1528" />
      {/* wing */}
      <path d="M21 32c4.4 1.6 9.2 1.2 13.7-1.4-2.6 5.2-7.2 7.8-12.2 6.8-1.7-.4-2.3-3.4-1.5-5.4z" fill="#FFB627" />
      <path d="M24.5 34.2c3-.5 6-1.7 8.6-3.4" stroke="#1D1528" strokeWidth="1.3" strokeLinecap="round" fill="none" />
      {/* eye and beak */}
      <circle cx="39.3" cy="27.8" r="1.9" fill="#FFF0D6" />
      <circle cx="39.8" cy="28" r=".85" fill="#1D1528" />
      <path d="m44.8 27.4 8.1 3.7-8.3 2.5z" fill="#FF625E" />
      <path d="m46.2 30.9 6.7.2" stroke="#1D1528" strokeWidth=".9" strokeLinecap="round" opacity=".5" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M8.2 5.6v12.8c0 .9 1 1.4 1.7.9l9.6-6.4c.7-.4.7-1.4 0-1.8L9.9 4.7c-.7-.5-1.7 0-1.7.9z" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function PauseIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="6.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
      <rect x="13.5" y="5" width="4" height="14" rx="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DownloadIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 3.5v11" />
      <path d="m7.8 10.5 4.2 4.2 4.2-4.2" />
      <path d="M4.5 17.5v1.6c0 .8.6 1.4 1.4 1.4h12.2c.8 0 1.4-.6 1.4-1.4v-1.6" />
    </svg>
  );
}

export function MicIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.2a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.8V21M8.5 21h7" />
    </svg>
  );
}

export function KeyIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <circle cx="8" cy="15.5" r="4" />
      <path d="m10.8 12.7 8.7-8.7M16 7.5l2.7 2.7M13.2 10.3l2 2" />
    </svg>
  );
}

export function BookIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 5.5c2.8-.8 5.4-.5 8 1 2.6-1.5 5.2-1.8 8-1v12.6c-2.8-.8-5.4-.5-8 1-2.6-1.5-5.2-1.8-8-1z" />
      <path d="M12 6.5v12.6" />
    </svg>
  );
}

export function XIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ResetIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4.5 8.5V4.2m0 0h4.3M4.5 4.2A8.5 8.5 0 1 1 3.7 14" />
    </svg>
  );
}

export function TrashIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.8 12.2h9.4L17.5 7M10 10.8v5M14 10.8v5" />
    </svg>
  );
}

export function WarningIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M12 4 3 19.5h18z" />
      <path d="M12 9.5v4.3M12 16.8v.2" />
    </svg>
  );
}

export function CheckIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="m5 12.5 4.5 4.5L19 6.8" />
    </svg>
  );
}

export function StopIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WaveIcon(props: IconProps) {
  return (
    <svg {...base} {...props}>
      <path d="M4 10v4M8 6.5v11M12 3.5v17M16 7.5v9M20 10v4" />
    </svg>
  );
}

export function SpeakerBars({ className }: { className?: string }) {
  return (
    <span className={`speaker-bars ${className ?? ""}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
