/**
 * أرقام الهاتف الدولية: رمز الدولة إجباري.
 * رقم بدون رمز (مثل 0912345678 أو 912345678) ما بنعرف هو لأي دولة، فبيتبعت لرقم غلط — نرفضه.
 * مشترك بين المتصفح والخادم.
 */
export const COUNTRY_CODES: { code: string; name: string; flag: string; iso: string }[] = [
  { code: "249", name: "السودان", flag: "🇸🇩", iso: "sd" },
  { code: "966", name: "السعودية", flag: "🇸🇦", iso: "sa" },
  { code: "971", name: "الإمارات", flag: "🇦🇪", iso: "ae" },
  { code: "20", name: "مصر", flag: "🇪🇬", iso: "eg" },
  { code: "974", name: "قطر", flag: "🇶🇦", iso: "qa" },
  { code: "965", name: "الكويت", flag: "🇰🇼", iso: "kw" },
  { code: "968", name: "عُمان", flag: "🇴🇲", iso: "om" },
  { code: "973", name: "البحرين", flag: "🇧🇭", iso: "bh" },
  { code: "962", name: "الأردن", flag: "🇯🇴", iso: "jo" },
  { code: "967", name: "اليمن", flag: "🇾🇪", iso: "ye" },
  { code: "218", name: "ليبيا", flag: "🇱🇾", iso: "ly" },
  { code: "211", name: "جنوب السودان", flag: "🇸🇸", iso: "ss" },
  { code: "235", name: "تشاد", flag: "🇹🇩", iso: "td" },
  { code: "251", name: "إثيوبيا", flag: "🇪🇹", iso: "et" },
  { code: "291", name: "إريتريا", flag: "🇪🇷", iso: "er" },
  { code: "252", name: "الصومال", flag: "🇸🇴", iso: "so" },
  { code: "253", name: "جيبوتي", flag: "🇩🇯", iso: "dj" },
  { code: "212", name: "المغرب", flag: "🇲🇦", iso: "ma" },
  { code: "213", name: "الجزائر", flag: "🇩🇿", iso: "dz" },
  { code: "216", name: "تونس", flag: "🇹🇳", iso: "tn" },
  { code: "222", name: "موريتانيا", flag: "🇲🇷", iso: "mr" },
  { code: "964", name: "العراق", flag: "🇮🇶", iso: "iq" },
  { code: "963", name: "سوريا", flag: "🇸🇾", iso: "sy" },
  { code: "961", name: "لبنان", flag: "🇱🇧", iso: "lb" },
  { code: "970", name: "فلسطين", flag: "🇵🇸", iso: "ps" },
  { code: "90", name: "تركيا", flag: "🇹🇷", iso: "tr" },
  { code: "92", name: "باكستان", flag: "🇵🇰", iso: "pk" },
  { code: "91", name: "الهند", flag: "🇮🇳", iso: "in" },
  { code: "880", name: "بنغلاديش", flag: "🇧🇩", iso: "bd" },
  { code: "62", name: "إندونيسيا", flag: "🇮🇩", iso: "id" },
  { code: "60", name: "ماليزيا", flag: "🇲🇾", iso: "my" },
  { code: "234", name: "نيجيريا", flag: "🇳🇬", iso: "ng" },
  { code: "44", name: "بريطانيا", flag: "🇬🇧", iso: "gb" },
  { code: "1", name: "أمريكا / كندا", flag: "🇺🇸", iso: "us" },
];

const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** أطول رمز دولة معروف يبدأ به الرقم (بدون +) */
export function matchCode(digits: string) {
  return COUNTRY_CODES.filter((c) => digits.startsWith(c.code)).sort((a, b) => b.code.length - a.code.length)[0] ?? null;
}

/**
 * يرجّع الرقم بصيغة +XXXXXXXX، أو null لو فاضي، أو false لو ما فيه رمز دولة / غير صحيح.
 * المقبول: يبدأ بـ + أو 00، والرمز ما يبدأ بصفر، والطول الكلي 8–15 رقم.
 */
export function intlPhone(raw: unknown): string | null | false {
  const s = toLatin(String(raw ?? "")).trim();
  if (!s) return null;
  let d = s.replace(/[^\d+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (!d.startsWith("+")) return false;
  d = "+" + d.slice(1).replace(/\D/g, "");
  // صفر محلي بعد الرمز (+249 0912…) — نشيله
  const c = matchCode(d.slice(1));
  if (c && d.slice(1 + c.code.length).startsWith("0")) d = `+${c.code}${d.slice(1 + c.code.length).replace(/^0+/, "")}`;
  const n = d.slice(1);
  if (n.startsWith("0") || n.length < 8 || n.length > 15) return false;
  return d;
}

export const PHONE_ERROR = "اكتب الرقم مع رمز الدولة، مثل +249912345678 أو +966512345678.";
