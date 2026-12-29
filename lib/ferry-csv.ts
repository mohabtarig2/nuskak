import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { catLabel, dayKey, dayLabel, STATUS } from "./ferry";

const cell = (v: unknown) => { let s = String(v ?? ""); if (/^\+\d{6,15}$/.test(s)) s = "\t" + s; else if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (name: string, head: string[], rows: unknown[][]) =>
  new Response("\uFEFF" + [head.join(","), ...rows.map((r) => r.map(cell).join(","))].join("\r\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}.csv"`, "cache-control": "no-store" } });

const live: Prisma.FerryBookingWhereInput = { status: { not: "CANCELLED" } };

/** كشف ركاب رحلة للمورد: كل الحجوزات ما عدا الملغية، مرتبة بالدرجة */
export async function manifestCsv(sailingId: string) {
  const s = await db.ferrySailing.findUnique({ where: { id: sailingId }, include: { ship: true, bookings: { where: live, orderBy: [{ klass: "asc" }, { createdAt: "asc" }], include: { passengers: true, account: { select: { name: true } } } } } });
  if (!s) return new Response("ما موجودة", { status: 404 });
  let n = 0;
  const rows = s.bookings.flatMap((b) => b.passengers.map((p) => [++n, p.name, p.passportNo, catLabel(p.category), b.klass, b.code, STATUS[b.status]?.label ?? b.status, b.account.name, b.phone ?? ""]));
  return csv(`manifest-${s.ship.name}-${dayKey(s.departAt)}`, [`#`, "الاسم", "رقم الجواز", "الفئة", "الدرجة", "رقم الحجز", "الحالة", "الحساب", "الهاتف"], [[`${s.ship.name} · ${dayLabel(s.departAt, true)} · ${s.fromPort} ← ${s.toPort}`], ...rows]);
}

/** ركاب الوكيل (أو المعتمر) في كل رحلاتهم الجاية والفاتت قريب */
export async function accountPassengersCsv(accountId: string) {
  const since = new Date(Date.now() - 30 * 864e5);
  const bookings = await db.ferryBooking.findMany({ where: { ...live, accountId, sailing: { departAt: { gte: since } } }, orderBy: [{ sailing: { departAt: "asc" } }, { createdAt: "asc" }], include: { passengers: true, sailing: { include: { ship: true } } } });
  const rows = bookings.flatMap((b) => b.passengers.map((p) => [dayLabel(b.sailing.departAt, true), b.sailing.ship.name, b.klass, p.name, p.passportNo, catLabel(p.category), b.code, STATUS[b.status]?.label ?? b.status, Number(p.price), b.currency, b.note]));
  return csv(`zairoon-ferry-${new Date().toISOString().slice(0, 10)}`, ["اليوم", "العبّارة", "الدرجة", "الاسم", "رقم الجواز", "الفئة", "رقم الحجز", "الحالة", "السعر", "العملة", "ملاحظة"], rows);
}
