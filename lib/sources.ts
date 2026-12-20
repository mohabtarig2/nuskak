/**
 * مصدر الزائر: من وين جا للموقع.
 * المتصفح يرسل واحد من: "src:<قيمة ?src أو utm_source>" · "ref:<دومين الموقع الجابه>" · "direct".
 * الخادم يحوّله لمفتاح ثابت: fb · ig · tt … أو web:<دومين> أو tag:<اسم رابط خاص> أو direct.
 */
export const SOURCES = {
  fb: { name: "فيسبوك", color: "#1877F2" },
  ig: { name: "إنستغرام", color: "#E1306C" },
  tt: { name: "تيك توك", color: "#111111" },
  x: { name: "تويتر (X)", color: "#111111" },
  wa: { name: "واتساب", color: "#25D366" },
  sc: { name: "سناب شات", color: "#FFFC00" },
  tg: { name: "تيليجرام", color: "#229ED9" },
  yt: { name: "يوتيوب", color: "#FF0000" },
  google: { name: "قوقل", color: "#4285F4" },
  bing: { name: "بينق", color: "#008373" },
  card: { name: "كروت «أدعو لي»", color: "#B8893A" },
  contest: { name: "مشاركات المسابقات", color: "#7A5A1E" },
  direct: { name: "دخول مباشر", color: "#6B7280" },
} as const;
export type KnownSource = keyof typeof SOURCES;

/** المنصات اللي بنعمل ليها روابط تتبّع جاهزة */
export const LINK_SOURCES: KnownSource[] = ["fb", "ig", "tt", "x", "wa", "sc", "tg", "yt"];

const ALIAS: Record<string, KnownSource> = {
  fb: "fb", facebook: "fb", meta: "fb", messenger: "fb",
  ig: "ig", insta: "ig", instagram: "ig",
  tt: "tt", tiktok: "tt",
  x: "x", twitter: "x",
  wa: "wa", whatsapp: "wa", whats: "wa",
  sc: "sc", snap: "sc", snapchat: "sc",
  tg: "tg", telegram: "tg",
  yt: "yt", youtube: "yt",
  google: "google", gclid: "google",
  bing: "bing",
  card: "card",
  contest: "contest",
};

const HOSTS: [RegExp, KnownSource][] = [
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$|^com\.facebook\./, "fb"],
  [/(^|\.)instagram\.com$|^com\.instagram\./, "ig"],
  [/(^|\.)(tiktok\.com|tiktokv\.com)$|^com\.(zhiliaoapp\.musically|ss\.android\.ugc)/, "tt"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$|^com\.twitter\./, "x"],
  [/(^|\.)(whatsapp\.com|whatsapp\.net|wa\.me)$|^com\.whatsapp/, "wa"],
  [/(^|\.)snapchat\.com$|^com\.snapchat\./, "sc"],
  [/(^|\.)(t\.me|telegram\.org|telegram\.me)$|^org\.telegram\./, "tg"],
  [/(^|\.)(youtube\.com|youtu\.be)$|^com\.google\.android\.youtube$/, "yt"],
  [/(^|\.)google\.[a-z.]+$|^com\.google\.android\.(googlequicksearchbox|gm)$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)(zairoon\.com|nuskak\.com|localhost)$/, "direct"],
];

/** متصفحات التطبيقات: كتير منها ما بيرسل الموقع الجابك، فنعرفه من المتصفح نفسه */
const APPS: [RegExp, KnownSource][] = [
  [/Instagram/, "ig"],
  [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/, "fb"],
  [/musical_ly|BytedanceWebview|TikTok|trill_/i, "tt"],
  [/Snapchat/i, "sc"],
  [/Twitter/i, "x"],
  [/Telegram/i, "tg"],
];

const fromApp = (ua: string) => APPS.find(([r]) => r.test(ua))?.[1] ?? null;

export function sourceKey(raw: unknown, ua = ""): string | null {
  if (typeof raw !== "string" || raw.length > 120) return null;
  const [kind, ...rest] = raw.split(":"), val = rest.join(":").trim().toLowerCase();
  if (kind === "src") {
    const tag = val.replace(/[^a-z0-9_-]/g, "").slice(0, 30);
    if (!tag) return fromApp(ua) ?? "direct";
    // فيسبوك بيزيد fbclid للروابط، وإنستغرام برضو، فنفرّق بالمتصفح
    if (tag === "fbclid") return fromApp(ua) === "ig" ? "ig" : "fb";
    return ALIAS[tag] ?? ALIAS[tag.split(/[-_]/)[0]] ?? `tag:${tag}`;
  }
  if (kind === "ref") {
    const host = val.replace(/^www\./, "").replace(/[^a-z0-9.-]/g, "").slice(0, 60);
    if (!host) return fromApp(ua) ?? "direct";
    const k = HOSTS.find(([r]) => r.test(host))?.[1];
    if (k === "direct") return fromApp(ua) ?? "direct";
    return k ?? `web:${host}`;
  }
  if (kind === "direct") return fromApp(ua) ?? "direct";
  return null;
}

export function sourceName(k: string): string {
  if (k in SOURCES) return SOURCES[k as KnownSource].name;
  if (k.startsWith("web:")) return k.slice(4);
  if (k.startsWith("tag:")) return `رابط «${k.slice(4)}»`;
  return k;
}
