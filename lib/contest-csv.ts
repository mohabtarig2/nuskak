import "server-only";
import { db } from "./db";
import { sourceName } from "./sources";

const cell = (v: unknown) => { let s = String(v ?? ""); if (/^\+\d{6,15}$/.test(s)) s = "\t" + s; else if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

/** ملف CSV يفتح في Excel بالعربي (BOM). contestId فاضي = كل المسابقات */
export async function contestCsv(contestId?: string) {
  const rows = await db.contestEntry.findMany({ where: contestId ? { contestId } : {}, orderBy: { createdAt: "desc" }, include: { contest: { select: { title: true, winnerId: true } } } });
  const refs = new Map(rows.map((e) => [e.id, `${e.first} ${e.father}`]));
  const count = new Map<string, number>(); for (const e of rows) if (e.refId) count.set(e.refId, (count.get(e.refId) ?? 0) + 1);
  const head = ["المسابقة", "الاسم", "اسم الأب", "اسم الجد", "واتساب", "الإيميل", "المدينة", "اعتمر قبل؟", "وافق على العروض", "النتيجة", "من كم", "دعاه", "عدد الدعاهم", "جا من", "الفائز", "التاريخ"];
  const lines = rows.map((e) => [e.contest.title, e.first, e.father, e.grand, e.phone, e.email, e.city, e.umrahBefore === null ? "" : e.umrahBefore ? "أيوه" : "لسه", e.marketing ? "أيوه" : "لا", e.score, e.total, e.refId ? refs.get(e.refId) ?? "" : "", count.get(e.id) ?? 0, e.source ? sourceName(e.source) : "", e.contest.winnerId === e.id ? "🏆" : "", e.createdAt.toISOString().slice(0, 16).replace("T", " ")].map(cell).join(","));
  return new Response("\uFEFF" + [head.join(","), ...lines].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="zairoon-contest-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}

/** قائمة التسويق من كل المسابقات: كل رقم واتساب مرة واحدة (آخر بيانات ليه)، والوافقوا على العروض بس */
export async function leadsCsv() {
  const rows = await db.contestEntry.findMany({ orderBy: { createdAt: "desc" }, include: { contest: { select: { title: true } } } });
  const byPhone = new Map<string, { e: (typeof rows)[number]; contests: string[]; ok: boolean }>();
  for (const e of rows) {
    const x = byPhone.get(e.phone);
    if (x) { x.contests.push(e.contest.title); x.ok ||= e.marketing; } else byPhone.set(e.phone, { e, contests: [e.contest.title], ok: e.marketing });
  }
  const head = ["الاسم", "واتساب", "الإيميل", "المدينة", "اعتمر قبل؟", "المسابقات", "جا من", "آخر مشاركة"];
  const lines = [...byPhone.values()].filter((x) => x.ok).map(({ e, contests }) => [`${e.first} ${e.father} ${e.grand}`, e.phone, e.email, e.city, e.umrahBefore === null ? "" : e.umrahBefore ? "أيوه" : "لسه", [...new Set(contests)].join(" / "), e.source ? sourceName(e.source) : "", e.createdAt.toISOString().slice(0, 10)].map(cell).join(","));
  return new Response("\uFEFF" + [head.join(","), ...lines].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="zairoon-leads-${new Date().toISOString().slice(0, 10)}.csv"`, "cache-control": "no-store" } });
}
