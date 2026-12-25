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
