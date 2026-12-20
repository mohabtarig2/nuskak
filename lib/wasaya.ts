/** دفتر الوصايا: الناس الطلبوا من المعتمر الدعاء. محفوظ في جهازه بس (localStorage)، ما بيتسجّل عندنا */
export type Wasiya = { id: string; name: string; dua: string; done: boolean; at: number };
const KEY = "zr-wasaya";

export function readWasaya(): Wasiya[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => x && typeof x.name === "string" && typeof x.dua === "string").slice(0, 300) : [];
  } catch { return []; }
}
export function saveWasaya(list: Wasiya[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 300))); } catch {}
}
/** يضيف وصية لو ما موجودة بنفس الاسم والدعوة. يرجع true لو اتضافت جديدة */
export function addWasiya(name: string, dua: string): boolean {
  const list = readWasaya();
  if (list.some((x) => x.name === name && x.dua === dua)) return false;
  saveWasaya([{ id: Math.random().toString(36).slice(2, 10), name: name.slice(0, 40), dua: dua.slice(0, 160), done: false, at: Date.now() }, ...list]);
  return true;
}
