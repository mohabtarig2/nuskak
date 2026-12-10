/** تعرّف البنك من الآيبان السعودي (الرقمان بعد رمز التحقق) أو من الاسم — لعرض شارة البنك */
export type BankBrand = { key: string; nameAr: string; short: string; color: string; fg?: string };

const BRANDS: Record<string, BankBrand> = {
  rajhi: { key: "rajhi", nameAr: "مصرف الراجحي", short: "الراجحي", color: "#2B3C8F" },
  snb: { key: "snb", nameAr: "البنك الأهلي السعودي", short: "الأهلي", color: "#0B7A5C" },
  riyad: { key: "riyad", nameAr: "بنك الرياض", short: "الرياض", color: "#1F5AA6" },
  alinma: { key: "alinma", nameAr: "مصرف الإنماء", short: "الإنماء", color: "#7A4A1E" },
  albilad: { key: "albilad", nameAr: "بنك البلاد", short: "البلاد", color: "#C8102E" },
  sab: { key: "sab", nameAr: "البنك السعودي الأول", short: "الأول", color: "#D4002A" },
  bsf: { key: "bsf", nameAr: "البنك السعودي الفرنسي", short: "الفرنسي", color: "#00573F" },
  anb: { key: "anb", nameAr: "البنك العربي الوطني", short: "العربي", color: "#004B87" },
  jazira: { key: "jazira", nameAr: "بنك الجزيرة", short: "الجزيرة", color: "#00843D" },
  bok: { key: "bok", nameAr: "بنك الخرطوم", short: "بنكك", color: "#E2231A" },
  fawry: { key: "fawry", nameAr: "فوري", short: "فوري", color: "#F5A100", fg: "#1a1a1a" },
  ocash: { key: "ocash", nameAr: "أوكاش", short: "أوكاش", color: "#5B2C83" },
};
const IBAN_CODE: Record<string, string> = { "80": "rajhi", "10": "snb", "20": "riyad", "05": "alinma", "15": "albilad", "45": "sab", "55": "bsf", "30": "anb", "60": "jazira" };
const NAMES: [RegExp, string][] = [
  [/راجحي|rajhi/i, "rajhi"], [/الأهلي|الاهلي|snb|ncb/i, "snb"], [/الرياض|riyad/i, "riyad"], [/الإنماء|الانماء|alinma/i, "alinma"],
  [/البلاد|albilad/i, "albilad"], [/الأول|sab\b|sabb/i, "sab"], [/الفرنسي|bsf|fransi/i, "bsf"], [/العربي الوطني|anb/i, "anb"], [/الجزيرة|jazira/i, "jazira"],
  [/الخرطوم|بنكك|bankak|khartoum/i, "bok"], [/فوري|fawry/i, "fawry"], [/أوكاش|اوكاش|ocash|o-cash/i, "ocash"],
];

export function bankBrand(p: { name?: string | null; iban?: string | null; type?: string | null }): BankBrand | null {
  const iban = (p.iban ?? "").replace(/\s/g, "").toUpperCase();
  if (/^SA\d{4}/.test(iban)) {
    const k = IBAN_CODE[iban.slice(4, 6)];
    if (k) return BRANDS[k];
  }
  const hay = `${p.name ?? ""} ${p.type ?? ""}`;
  for (const [re, k] of NAMES) if (re.test(hay)) return BRANDS[k];
  return null;
}
