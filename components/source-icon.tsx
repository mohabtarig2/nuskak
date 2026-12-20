import { SOURCES, type KnownSource } from "@/lib/sources";

const W = { fill: "none", stroke: "#fff", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** شارة ملوّنة لكل مصدر: أيقونة بلون المنصة */
function Glyph({ k }: { k: string }) {
  switch (k) {
    case "fb": return <path fill="#fff" d="M13.4 20v-6.6h2.3l.35-2.7H13.4V9c0-.8.25-1.3 1.35-1.3h1.4V5.3c-.25 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5v2H8.5v2.7h2.25V20z" />;
    case "ig": return <g {...W}><rect x="5.5" y="5.5" width="13" height="13" rx="4" /><circle cx="12" cy="12" r="3" /><circle cx="15.8" cy="8.2" r=".6" fill="#fff" /></g>;
    case "tt": return <g fill="none" strokeWidth="2.1" strokeLinecap="round"><path stroke="#25F4EE" transform="translate(-.8 -.6)" d="M13.5 5v9a3 3 0 1 1-3-3M13.5 5c.4 2 1.8 3.3 3.8 3.5" /><path stroke="#FE2C55" transform="translate(.8 .6)" d="M13.5 5v9a3 3 0 1 1-3-3M13.5 5c.4 2 1.8 3.3 3.8 3.5" /><path stroke="#fff" d="M13.5 5v9a3 3 0 1 1-3-3M13.5 5c.4 2 1.8 3.3 3.8 3.5" /></g>;
    case "x": return <g fill="none" stroke="#fff" strokeLinecap="round"><path strokeWidth="2.6" d="M7 6l10 12" /><path strokeWidth="1.6" d="M17 6L7 18" /></g>;
    case "wa": return <g {...W}><path d="M4.5 19.5l1.2-3.7A7.2 7.2 0 1 1 8.4 18.4z" /><path d="M9.6 9.6c0 2.6 2.2 4.8 4.8 4.8l.9-1.4-1.7-.9-.9.7a3.6 3.6 0 0 1-1.5-1.5l.7-.9-.9-1.7z" fill="#fff" strokeWidth="1" /></g>;
    case "sc": return <path fill="#fff" stroke="#111" strokeWidth="1.2" strokeLinejoin="round" d="M12 4.5c2.8 0 4.2 2 4.2 4.4v1.9l1.5.4-1.2 1c.6 1.3 1.5 2.1 2.8 2.6-.9.6-1.9.6-2.4.9l-.4 1.1c-.9 0-1.8-.2-2.6.4-.8.5-1.3 1-1.9 1s-1.1-.5-1.9-1c-.8-.6-1.7-.4-2.6-.4l-.4-1.1c-.5-.3-1.5-.3-2.4-.9 1.3-.5 2.2-1.3 2.8-2.6l-1.2-1 1.5-.4V8.9c0-2.4 1.4-4.4 4.2-4.4z" />;
    case "tg": return <path fill="#fff" d="M5 11.6l12.6-4.9c.6-.2 1.1.2.9.9l-2.1 10c-.15.7-.6.85-1.2.55l-3.3-2.4-1.6 1.5c-.2.2-.35.3-.7.3l.25-3.4 6.1-5.5c.25-.25-.05-.35-.4-.15l-7.6 4.8-3.2-1c-.7-.2-.7-.7.2-1z" />;
    case "yt": return <path fill="#fff" d="M10 8.3v7.4l6.2-3.7z" />;
    case "google": return <text x="12" y="16.6" textAnchor="middle" fontSize="13.5" fontWeight="800" fontFamily="Arial, sans-serif" fill="#4285F4">G</text>;
    case "bing": return <text x="12" y="16.6" textAnchor="middle" fontSize="13.5" fontWeight="800" fontFamily="Arial, sans-serif" fill="#fff">b</text>;
    case "contest": return <path fill="#fff" d="M8 5h8v3a4 4 0 0 1-8 0zM6 6h2v2a2 2 0 0 1-2-2zm10 0h2a2 2 0 0 1-2 2zM11 12h2v3h2v2H9v-2h2z" />;
    case "card": return <path fill="#fff" d="M12 19s-6.5-3.9-6.5-8.4A3.6 3.6 0 0 1 12 8.4a3.6 3.6 0 0 1 6.5 2.2C18.5 15.1 12 19 12 19z" />;
    case "direct": return <path fill="#fff" d="M8 5l9.5 7-4.3.9 2.4 4.9-1.9 1-2.4-5-3.3 3z" />;
    default:
      if (k.startsWith("tag:")) return <g {...W}><path d="M5 12V5.5h6.5l7.5 7.5-6.5 6.5z" /><circle cx="8.6" cy="9" r="1" fill="#fff" /></g>;
      return <g {...W} strokeWidth="1.6"><circle cx="12" cy="12" r="7" /><ellipse cx="12" cy="12" rx="3" ry="7" /><path d="M5 12h14" /></g>;
  }
}

export function SourceIcon({ k, size = 30 }: { k: string; size?: number }) {
  const known = SOURCES[k as KnownSource];
  const bg = k === "ig" ? "url(#src-ig)" : k === "google" ? "#fff" : known?.color ?? (k.startsWith("tag:") ? "#B8893A" : "#475569");
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="src-ico">
      {k === "ig" ? <defs><linearGradient id="src-ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#F58529" /><stop offset=".5" stopColor="#DD2A7B" /><stop offset="1" stopColor="#8134AF" /></linearGradient></defs> : null}
      <rect width="24" height="24" rx="7" fill={bg} stroke={k === "google" ? "#DADCE0" : "none"} />
      <Glyph k={k} />
    </svg>
  );
}
