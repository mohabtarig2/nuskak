/** العروض والأفواج: ما يُشترك بين الخادم والمتصفح */
export const TRANSPORTS = ["طيران", "بحر", "بر", "بدون سفر"];
export const AUDIENCES = [
  { value: "ALL", label: "الكل" },
  { value: "PILGRIMS", label: "الأفراد فقط" },
  { value: "AGENCIES", label: "الوكالات فقط" },
];

/** بطاقة العرض في الصفحة التعريفية */
export type TripCard = { slug: string; title: string; excerpt: string; when: string; price: string; oldPrice: string; seats: string };

const DAY = 864e5;
/** اليوم بتوقيت الرياض، كمنتصف ليل UTC مثل التواريخ المحفوظة */
export const today = () => new Date(new Date(Date.now() + 3 * 36e5).toISOString().slice(0, 10) + "T00:00:00Z");

export type TripState = "open" | "full" | "closed" | "ended";
export const TRIP_STATE: Record<TripState, { label: string; tone: string }> = {
  open: { label: "الحجز مفتوح", tone: "success" },
  full: { label: "اكتمل العدد", tone: "warning" },
  closed: { label: "الحجز مقفول", tone: "neutral" },
  ended: { label: "الفوج سافر", tone: "neutral" },
};
export function tripState(t: { departAt: Date | null; returnAt: Date | null; closeAt: Date | null; capacity: number | null }, taken: number): TripState {
  const d = today();
  if (t.departAt && t.departAt < d) return "ended";
  if (t.closeAt && t.closeAt < d) return "closed";
  return t.capacity !== null && taken >= t.capacity ? "full" : "open";
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("ar-EG-u-nu-latn", { timeZone: "UTC", ...o });
export const tripDay = (d: Date) => fmt({ day: "numeric", month: "long", year: "numeric" }).format(d);
export function tripWhen(t: { departAt: Date | null; returnAt: Date | null }) {
  if (!t.departAt) return "";
  if (!t.returnAt) return tripDay(t.departAt);
  const same = t.departAt.getUTCFullYear() === t.returnAt.getUTCFullYear();
  return `من ${same ? fmt({ day: "numeric", month: "long" }).format(t.departAt) : tripDay(t.departAt)} إلى ${tripDay(t.returnAt)}`;
}
export const nights = (t: { departAt: Date | null; returnAt: Date | null }) => (t.departAt && t.returnAt ? Math.round((+t.returnAt - +t.departAt) / DAY) : 0);

/** عدد عربي صحيح: مقعد، مقعدين، 3 مقاعد، 11 مقعد */
export const count = (n: number, one: string, two: string, few: string) => (n === 1 ? one : n === 2 ? two : `${n} ${n >= 3 && n <= 10 ? few : one}`);
export const seatsText = (n: number) => (n === 1 ? "مقعد واحد" : count(n, "مقعد", "مقعدين", "مقاعد"));
export const nightsText = (n: number) => count(n, "ليلة", "ليلتين", "ليالي");
export const tripMoney = (n: unknown, cur: string) => `${Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${cur === "AED" ? "درهم" : "ريال"}`;
export const listLines = (s: string) => s.split("\n").map((l) => l.replace(/^[-•]\s*/, "").trim()).filter(Boolean);
