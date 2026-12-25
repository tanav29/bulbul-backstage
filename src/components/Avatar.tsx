interface AvatarProps {
  variant: 0 | 1 | 2 | 3;
  color: string;
  speaking?: boolean;
  size?: "sm" | "md";
}

/**
 * Hand-drawn SVG cast portraits. Geometric, high-contrast, and clear at 56px.
 */
export function Avatar({ variant, color, speaking = false, size = "md" }: AvatarProps) {
  return (
    <span
      className={`avatar avatar-${size} ${speaking ? "is-speaking" : ""}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" focusable="false">
        {variant === 0 && <PortraitBun />}
        {variant === 1 && <PortraitSpectacles />}
        {variant === 2 && <PortraitHeadphones />}
        {variant === 3 && <PortraitShades />}
      </svg>
    </span>
  );
}

function PortraitBun() {
  return (
    <>
      <path d="M6 64c1.5-11 11-16.5 26-16.5S56.5 53 58 64z" fill="#1D1528" />
      <path d="M27 43h10v9c-1.5 2.4-8.5 2.4-10 0z" fill="#FFF0D6" />
      <path d="M27 48c3 1.6 7 1.6 10 0v4c-1.5 2.4-8.5 2.4-10 0z" fill="#E8D4B4" />
      <circle cx="48.5" cy="14.5" r="6.5" fill="#1D1528" />
      <ellipse cx="32" cy="31.5" rx="14.2" ry="16" fill="#FFF0D6" />
      <path d="M17.2 29.5C15.5 16.5 25 8.8 35.5 10.4c9 1.4 13.3 9.2 11.2 19.2-2.3-5.4-5.8-8.8-10.3-10.4-5.2 2.8-11.3 4.4-16 3.7-.8 2-1.8 4.2-3.2 6.6z" fill="#1D1528" />
      <path d="M19.2 31c-2.6-.6-4.3 1.2-4 3.7.3 2.5 2.3 3.7 4.6 3z" fill="#E8D4B4" />
      <path d="M44.8 31c2.6-.6 4.3 1.2 4 3.7-.3 2.5-2.3 3.7-4.6 3z" fill="#E8D4B4" />
      <circle cx="15.8" cy="40.2" r="2" fill="#FF625E" />
      <circle cx="48.2" cy="40.2" r="2" fill="#FF625E" />
      <circle cx="32" cy="24.4" r="1.5" fill="#FF625E" />
      <path d="M24 29.7c1.5-1 3.5-1 5 0M35 29.7c1.5-1 3.5-1 5 0" stroke="#1D1528" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <circle cx="26.7" cy="33" r="1.55" fill="#1D1528" />
      <circle cx="37.3" cy="33" r="1.55" fill="#1D1528" />
      <path d="M32 33.4c.6 1.8.4 3.2-.7 4.2" stroke="#1D1528" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M26.8 40.2c2.4 2.6 8 2.6 10.4 0-2.9 1-7.5 1-10.4 0z" fill="#1D1528" />
      <path d="M26.8 40.2c2.9-.9 7.5-.9 10.4 0" stroke="#FF625E" strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  );
}

function PortraitSpectacles() {
  return (
    <>
      <path d="M5 64c2-11 11.5-16.5 27-16.5S57 53 59 64z" fill="#1D1528" />
      <path d="M27 42h10v10c-1.5 2.4-8.5 2.4-10 0z" fill="#FFF0D6" />
      <path d="M27 48c3 1.6 7 1.6 10 0v4c-1.5 2.4-8.5 2.4-10 0z" fill="#E8D4B4" />
      <rect x="18.5" y="18.5" width="27" height="29" rx="12" fill="#FFF0D6" />
      <path d="M16.8 27C15.8 14.5 25 8 35.5 9.4 44.7 10.6 48.8 17.4 47 26.5c-4.2-4.4-9.6-5.6-13.8-5.2-5.6.6-11.2 2.8-16.4 5.7z" fill="#1D1528" />
      <path d="M17.6 27c4.6-3.6 11-4.8 16.5-2.6 4.6-1.8 9.6-1.2 13.2 1" stroke="#FFF0D6" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity=".25" />
      <path d="M17 31.5c-2.5-.6-4.2.9-4.2 3.4 0 2.4 1.9 4 4.4 3.4zM47 31.5c2.5-.6 4.2.9 4.2 3.4 0 2.4-1.9 4-4.4 3.4z" fill="#E8D4B4" />
      <circle cx="26" cy="32" r="5.3" fill="rgba(255,255,255,.28)" stroke="#1D1528" strokeWidth="1.7" />
      <circle cx="38" cy="32" r="5.3" fill="rgba(255,255,255,.28)" stroke="#1D1528" strokeWidth="1.7" />
      <path d="M31.3 31.8c.5-.4 1-.4 1.4 0" stroke="#1D1528" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <circle cx="26" cy="32.2" r="1.4" fill="#1D1528" />
      <circle cx="38" cy="32.2" r="1.4" fill="#1D1528" />
      <path d="M23.4 27.3c1.5-.8 3.4-.8 4.9-.1M35.7 27.2c1.5-.7 3.4-.7 4.9.1" stroke="#1D1528" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <path d="M32 33.5c.5 1.6.3 2.9-.6 3.7" stroke="#1D1528" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M23.2 40.4c2.4-1.8 5.3-2 8.8-.6 3.5-1.4 6.4-1.2 8.8.6-1.7 3.6-5 4.8-8.8 2.2-3.8 2.6-7.1 1.4-8.8-2.2z" fill="#1D1528" />
      <path d="M29 44.8c2 .6 4 .6 6 0" stroke="#FF625E" strokeWidth="1.5" strokeLinecap="round" fill="none" />
    </>
  );
}

function PortraitHeadphones() {
  return (
    <>
      <path d="M5 64c2-11 11.5-16.5 27-16.5S57 53 59 64z" fill="#1D1528" />
      <path d="M27 42h10v10c-1.5 2.4-8.5 2.4-10 0z" fill="#FFF0D6" />
      <path d="M27 48c3 1.6 7 1.6 10 0v4c-1.5 2.4-8.5 2.4-10 0z" fill="#E8D4B4" />
      <ellipse cx="32" cy="31.5" rx="14" ry="16" fill="#FFF0D6" />
      <path d="M18 29c-1.3-11.5 6.2-19.2 15.5-19 8.5.2 13.5 6.5 12.6 15.8-3.8-4-8.4-5.4-13.2-5-5.5.4-10.4 3-14.9 8.2z" fill="#1D1528" />
      <path d="M14.5 39C11.2 18.6 20.6 6.5 32 6.5S52.8 18.6 49.5 39" stroke="#1D1528" strokeWidth="4.6" strokeLinecap="round" fill="none" />
      <rect x="9.5" y="27" width="9" height="16" rx="4.5" fill="#1D1528" />
      <rect x="45.5" y="27" width="9" height="16" rx="4.5" fill="#1D1528" />
      <rect x="12.2" y="30.5" width="3.6" height="9" rx="1.8" fill="#FFF0D6" />
      <rect x="48.2" y="30.5" width="3.6" height="9" rx="1.8" fill="#FFF0D6" />
      <path d="M24 29.6c1.5-1 3.4-1 4.8 0M35.2 29.6c1.5-1 3.4-1 4.8 0" stroke="#1D1528" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <path d="M24.2 33.2c1.1 1 2.3 1 3.4 0M36.4 33.2c1.1 1 2.3 1 3.4 0" stroke="#1D1528" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <path d="M32 33.5c.5 1.5.2 2.8-.6 3.6" stroke="#1D1528" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <ellipse cx="32" cy="42.4" rx="3.4" ry="4.1" fill="#1D1528" />
      <path d="M29.6 41.5c1.5-.8 3.3-.8 4.8 0" stroke="#FF625E" strokeWidth="1.7" strokeLinecap="round" fill="none" />
    </>
  );
}

function PortraitShades() {
  return (
    <>
      <path d="M5 64c2-11 11.5-16.5 27-16.5S57 53 59 64z" fill="#1D1528" />
      <path d="M27 42h10v10c-1.5 2.4-8.5 2.4-10 0z" fill="#FFF0D6" />
      <path d="M27 48c3 1.6 7 1.6 10 0v4c-1.5 2.4-8.5 2.4-10 0z" fill="#E8D4B4" />
      <rect x="18.5" y="19" width="27" height="28" rx="12" fill="#FFF0D6" />
      <path d="M16.8 27.5C15.6 15 25.5 8.2 36.5 9.7c9 1.3 13.2 8.3 10.7 17.8-2.8-3.6-6.7-5.7-11.4-6.1-4.2 1.5-9.3 1.9-14.5.8-1.4 1.6-2.9 3.4-4.5 5.3z" fill="#1D1528" />
      <path d="M21 22.4c3.8-5.2 9.8-7.2 15.7-5.2" stroke="#FFF0D6" strokeWidth="1.3" strokeLinecap="round" fill="none" opacity=".2" />
      <path d="M17.3 31.2c-2.6-.6-4.2 1-4.1 3.4.1 2.3 2 3.8 4.3 3.2zM46.7 31.2c2.6-.6 4.2 1 4.1 3.4-.1 2.3-2 3.8-4.3 3.2z" fill="#E8D4B4" />
      <rect x="19" y="28.4" width="11.6" height="8.2" rx="3.4" fill="#1D1528" />
      <rect x="33.4" y="28.4" width="11.6" height="8.2" rx="3.4" fill="#1D1528" />
      <path d="M30.3 30.4c1.1-.8 2.3-.8 3.4 0" stroke="#1D1528" strokeWidth="2.1" strokeLinecap="round" fill="none" />
      <path d="m22 31 2.6-1.1M36.4 31l2.6-1.1" stroke="#FFF0D6" strokeWidth="1.2" strokeLinecap="round" opacity=".45" />
      <path d="M32 34.4c.4 1.4.2 2.4-.5 3.2" stroke="#1D1528" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <path d="M25.5 41.2c3.7 4.2 9.3 4.2 13 0-3.9 1.8-9.1 1.8-13 0z" fill="#1D1528" />
      <path d="M28.6 44.2c2.2.8 4.6.8 6.8 0" stroke="#FF625E" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <path d="m26.8 53.2 5.2 3.2 5.2-3.2 2.8 7.2-8-1.6-8 1.6z" fill="#FFF0D6" />
      <rect x="30.4" y="55.4" width="3.2" height="3.2" rx="1" fill="#FF625E" />
    </>
  );
}
