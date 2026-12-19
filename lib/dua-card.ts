/** كرت «أدعو لي»: الزائر يكتب اسمه ويرسله للمسافر عمرة. الرسائل ثابتة، والاسم بس هو المتغيّر */
export const DUA_MSGS = [
  "لا تنساني من دعواتك عند الكعبة",
  "ادعُ لي بالتوفيق والرزق الحلال",
  "ادعُ لي بالشفاء والعافية",
  "ادعُ لوالديّ بالرحمة والمغفرة",
  "ادعُ لي أزور البيت قريب",
] as const;

/** الاسم: حروف ومسافات بس، 30 حرف كحد أقصى (الرابط بيتشارك، فما بنسمح بروابط أو رموز) */
export function cleanName(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.replace(/[^\p{L}\p{M}\s]/gu, "").replace(/\s+/g, " ").trim().slice(0, 30);
}
export const cleanMsg = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n < DUA_MSGS.length ? n : 0;
};
export const cardPath = (name: string, m: number) => `/dua-card?n=${encodeURIComponent(name)}&m=${m}&src=card`;
