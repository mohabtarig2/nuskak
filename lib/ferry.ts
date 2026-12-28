/** البواخر: ما يُشترك بين الخادم والمتصفح (الحساب والعرض). الخادم يعيد الحساب دائماً ولا يثق بالمتصفح */
import type { FerryCategory } from "@prisma/client";

export type Cur = "SDG" | "SAR" | "AED";
export const CURS: Cur[] = ["SDG", "SAR", "AED"];
export const CUR_LABEL: Record<Cur, string> = { SDG: "جنيه", SAR: "ريال", AED: "درهم" };
export const isCur = (v: unknown): v is Cur => v === "SDG" || v === "SAR" || v === "AED";

export const CATEGORIES: { value: FerryCategory; label: string }[] = [
  { value: "ADULT", label: "كبير" },
  { value: "CHILD", label: "طفل" },
  { value: "INFANT", label: "رضيع" },
];
export const catLabel = (c: string) => CATEGORIES.find((x) => x.value === c)?.label ?? c;

export const STATUS: Record<string, { label: string; tone: "info" | "warning" | "success" | "danger" | "neutral" }> = {
  HELD: { label: "منتظر إشعار التحويل", tone: "warning" },
  PENDING: { label: "منتظر التذكرة", tone: "info" },
  TICKETED: { label: "صدرت التذكرة", tone: "success" },
  CANCELLED: { label: "ملغي", tone: "neutral" },
};

/** سعر تذكرة كما يراه هذا العميل: sdg = سعره بالجنيه (وكيل أو معتمر)، والسعر اليدوي للوكيل بس */
export type FareView = { id: string; shipId: string; klass: string; category: FerryCategory; sdg: number | null; manualSar: number | null; manualAed: number | null };
/** سعر الجنيه الساري: 1 ريال/درهم = rate جنيه، ساري من from */
export type Rates = Partial<Record<"SAR" | "AED", { rate: number; from: string }>>;

/** التحويل: الجنيه ÷ السعر، مقرّب لأقرب رقم صحيح (2,230,000 ÷ 3,200 = 697) */
export function fareIn(f: Pick<FareView, "sdg" | "manualSar" | "manualAed">, cur: Cur, rates: Rates): number | null {
  if (f.sdg === null) return null;
  if (cur === "SDG") return f.sdg;
  const manual = cur === "SAR" ? f.manualSar : f.manualAed;
  if (manual !== null) return manual;
  const r = rates[cur];
  return r && r.rate > 0 ? Math.round(f.sdg / r.rate) : null;
}

export const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
export const money = (n: number, cur: string) => `${fmt(n)} ${CUR_LABEL[cur as Cur] ?? cur}`;

/** اليوم بتوقيت مكة: مفتاح YYYY-MM-DD والتاريخ المخزّن (منتصف الليل +03:00) */
export const dayKey = (d: Date | string) => new Date(new Date(d).getTime() + 3 * 36e5).toISOString().slice(0, 10);
export const dayDate = (key: string) => new Date(`${key}T00:00:00+03:00`);
export const dayLabel = (d: Date | string, withYear = false) =>
  new Date(d).toLocaleDateString("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh", weekday: "long", day: "numeric", month: "long", ...(withYear ? { year: "numeric" } : {}) });
export const stamp = (d: Date | string) =>
  new Date(d).toLocaleString("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

/** التغيير الكبير في سعر الجنيه يحتاج تأكيد إضافي (خطأ كتابة محتمل) */
export const BIG_CHANGE = 0.1;
export const changeRatio = (oldV: number, newV: number) => (oldV > 0 ? Math.abs(newV - oldV) / oldV : 0);
