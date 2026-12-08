export const CURRENCIES = ["SAR", "AED"] as const;
export const CURRENCY_NAMES: Record<string, string> = { SAR: "ريال سعودي", AED: "درهم إماراتي", SDG: "جنيه سوداني" };

export function money(n: unknown, cur?: string | null) {
  const v = Number(n ?? 0);
  const s = v.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return cur ? `${s} ${cur}` : s;
}

export function reqNo(n: number) {
  return `NSK-${n}`;
}

const dtf = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" });
const df = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { dateStyle: "medium", timeZone: "Asia/Riyadh" });
export const dateTime = (d?: Date | null) => (d ? dtf.format(d) : "—");
export const dateOnly = (d?: Date | null) => (d ? df.format(d) : "—");
export const isoDate = (d?: Date | null) => (d ? d.toISOString().slice(0, 10) : "");

export function parseDate(v: FormDataEntryValue | null): Date | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  const d = new Date(s + "T00:00:00Z");
  return isNaN(d.getTime()) ? null : d;
}

export function str(v: FormDataEntryValue | null) {
  return String(v ?? "").trim();
}
