import { Clapperboard, FileText } from "lucide-react";

export function Cover({ scene }: { scene: string }) {
  if (scene === "chai") return (
    <svg className="cover" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1">
          <stop stopColor="#282358" /><stop offset=".7" stopColor="#b55179" />
        </linearGradient>
      </defs>
      <path fill="url(#dusk)" d="M0 0h48v48H0z" />
      <circle fill="#fff3b8" cx="36" cy="10" r="5" />
      <path fill="#35203e" d="M0 18h4v-4h5v22h24V21h7v-5h4v-3h4v35H0z" />
      <path fill="#ffab47" d="M8 22h25v14H8z" />
      <path fill="#381b35" d="M6 34h29v10H6zM7 19h2v16H7zm23 0h2v16h-2zm-14 0h1v16h-1z" />
      <path fill="#fa7352" d="M9 15h21l6 8H3z" />
      <path fill="#ffdaa0" d="M12 15h3l-3 8H7zm7 0h3l1 8h-5zm7 0h2l5 8h-5z" />
      <path d="M6 35h28M12 24v4m14-4v4" stroke="#fff0ad" strokeWidth="2" />
      <path fill="#311934" d="M19 28h5v5h-5zM0 41h48v7H0z" />
      <path d="M7 8h1m10-3h1m6 5h1M9 43h18m6-5h10" stroke="#fcbe90" />
    </svg>
  );
  if (scene === "varanasi") return (
    <svg className="cover" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="sunset" x2="0" y2="1">
          <stop stopColor="#e9754c" /><stop offset=".6" stopColor="#ffd182" />
        </linearGradient>
      </defs>
      <path fill="url(#sunset)" d="M0 0h48v48H0z"/>
      <circle cx="14" cy="16" r="8" fill="#fff7cd" />
      <path fill="#a44537" d="M0 21l7-1 12 6 18-9 11 2v29H0z" />
      <path fill="#452438" d="M0 27l7-3 10 4 31-3v23H0z" />
      <path d="M0 47l23-14M38 48L27 33" stroke="#ffb061" strokeWidth="2"/>
      <path fill="#251f36" d="M15 33V21q0-10 11-10h5l17 12v10H15z" />
      <path d="M18 19h6v6h-6zm8 0h6v6h-6zm10 0 4 3v5l-4-1zm6 4 3 1v4l-3-1z" fill="#ffc774" />
      <path d="M15 28h18l15 2" stroke="#ef6741" strokeWidth="2" />
      <circle fill="#fff6ad" cx="25" cy="15" r="2" />
      <path stroke="#fff6ad" strokeWidth="2" d="M18 31h3m8 0h3"/>
    </svg>
  );
  if (scene === "monsoon") return (
    <svg className="cover" viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id="rain" x2="0" y2="1">
          <stop stopColor="#204056" /><stop offset=".65" stopColor="#82c4cf" /><stop offset="1" stopColor="#154157" />
        </linearGradient>
      </defs>
      <path fill="url(#rain)" d="M0 0h48v48H0z"/>
      <path fill="#19384a" d="M0 11h7v8h5v10h6v3h18V15h5V7h7v31L24 33 0 39z" />
      <path d="M6 0 0 12m16-9L8 18m15-8-6 12M34 1l-7 14M45 5l-8 15M11 22 3 39m45-12-7 15" stroke="#d2f2f8" opacity=".55" />
      <path fill="#182735" d="M23 15h2v13h-2zM21 27h6l2 11h-2v5h-2v-5h-2v5h-2v-5h-2z" />
      <path fill="#ff9c41" d="M10 26q14-19 28 0q-7-3-14 0-7-3-14 0" />
      <path fill="#fa6434" d="M17 25q7-15 14 0l-7 1z"/>
      <path d="M3 42h14m14-2h12M14 46h16" stroke="#7bc2cd" />
    </svg>
  );
  return <span className="cover">{scene === "blank" ? <Clapperboard /> : <FileText />}</span>;
}
