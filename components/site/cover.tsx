import { mediaSize } from "@/lib/articles";

/** غلاف المقال: يُرسم من قسمه، فلا يحتاج صورة */
const ART: Record<string, React.ReactNode> = {
  apply: <><rect x="130" y="34" width="84" height="112" rx="10" fill="#F3EBDD" /><circle cx="172" cy="78" r="18" fill="none" stroke="#14231C" strokeWidth="5" /><path d="M150 120h44" stroke="#14231C" strokeWidth="6" strokeLinecap="round" /><circle cx="216" cy="136" r="22" fill="#D9A852" /><path d="M206 136l8 8 13-15" fill="none" stroke="#14231C" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></>,
  money: <><rect x="104" y="58" width="124" height="74" rx="12" fill="#F3EBDD" /><circle cx="166" cy="95" r="17" fill="none" stroke="#14231C" strokeWidth="5" /><circle cx="226" cy="54" r="24" fill="#D9A852" /></>,
  travel: <><path d="M70 136 Q160 20 250 70" fill="none" stroke="#F3EBDD" strokeOpacity=".5" strokeWidth="4" strokeDasharray="8 10" strokeLinecap="round" /><circle cx="70" cy="136" r="9" fill="#F3EBDD" /><circle cx="250" cy="70" r="18" fill="#D9A852" /></>,
  rites: <><circle cx="160" cy="92" r="62" fill="none" stroke="#F3EBDD" strokeOpacity=".3" strokeWidth="12" /><rect x="138" y="70" width="44" height="44" fill="#070C09" stroke="#D9A852" strokeWidth="4" transform="rotate(45 160 92)" /><circle cx="204" cy="48" r="12" fill="#D9A852" /></>,
  general: <><g fill="#F3EBDD"><rect x="104" y="84" width="30" height="58" rx="15" transform="rotate(-18 119 113)" /><rect x="146" y="50" width="30" height="58" rx="15" transform="rotate(-18 161 79)" /></g><circle cx="204" cy="44" r="14" fill="#D9A852" /></>,
};
/** صورة الغلاف لو مرفوعة، وإلا رسمة القسم. first: أول صورة في الصفحة، تنزل قبل غيرها */
export function Cover({ category, src, alt, first }: { category: string; src?: string; alt?: string; first?: boolean }) {
  const size = src ? mediaSize(src) : null;
  if (src && size) return <img className="zs-cover is-photo" src={src} srcSet={`${src}?w=800 800w, ${src} 1600w`} sizes="(max-width: 820px) 92vw, 560px" {...size} alt={alt ?? ""} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : undefined} decoding="async" />;
  return (
    <svg className="zs-cover" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <rect width="320" height="180" fill="#14231C" />
      <g fill="#1C3027">{[-10, 40, 250, 300].map((x, i) => <rect key={x} x={x} y={i % 2 ? 96 : 20} width="34" height="66" rx="17" transform={`rotate(-18 ${x + 17} ${i % 2 ? 129 : 53})`} />)}</g>
      {ART[category] ?? ART.general}
    </svg>
  );
}
