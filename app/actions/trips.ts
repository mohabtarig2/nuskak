"use server";
import { redirect } from "next/navigation";
import { Prisma, type TripAudience } from "@prisma/client";
import { actorName, requireAdmin } from "@/lib/auth";
import { toLatinDigits } from "@/lib/applicant";
import { slugify } from "@/lib/articles";
import { db } from "@/lib/db";
import { parseDate, str } from "@/lib/format";
import { readPhone } from "@/lib/phone-rule";
import { RuleError } from "@/lib/requests";
import { run } from "@/lib/run";
import { seatsText, TRANSPORTS } from "@/lib/trips";
import { takenSeats } from "@/lib/trips-store";

export type TripResult = { ok: true; id: string; slug: string; message: string } | { ok: false; message: string };

/** رقم اختياري: فاضي = null. يقبل الأرقام العربية والفاصلة */
function number(fd: FormData, name: string, label: string, opts: { int?: boolean; zero?: boolean; max?: number } = {}) {
  const s = toLatinDigits(str(fd.get(name))).replace(/[,٬\s]/g, "").replace("٫", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || (!opts.zero && n === 0) || (opts.int && !Number.isInteger(n)) || n > (opts.max ?? 1e8)) throw new RuleError(`${label}: اكتب رقماً صحيحاً.`);
  return n;
}
const one = (fd: FormData, k: string, max = 160) => str(fd.get(k)).replace(/\s+/g, " ").slice(0, max);
const many = (fd: FormData, k: string, max = 4000) => str(fd.get(k)).replace(/\r\n/g, "\n").slice(0, max);

/** يقفل صف الفوج: حجزان في نفس اللحظة ما بيبيعوا نفس المقعد */
const lock = (tx: Prisma.TransactionClient, id: string) => tx.$queryRaw`SELECT "id" FROM "Trip" WHERE "id" = ${id} FOR UPDATE`;

export async function saveTripAction(fd: FormData): Promise<TripResult> {
  await requireAdmin();
  const id = str(fd.get("id"));
  const published = str(fd.get("published")) === "1";
  try {
    const title = one(fd, "title", 140);
    if (!title) throw new RuleError("اكتب اسم الفوج أو العرض.");
    const slug = slugify(one(fd, "slug", 200) || title);
    if (!slug) throw new RuleError("الرابط محتاج حروف أو أرقام.");
    const price = number(fd, "price", "السعر للشخص");
    if (!price) throw new RuleError("اكتب السعر للشخص.");
    const departAt = parseDate(fd.get("departAt")), returnAt = parseDate(fd.get("returnAt")), closeAt = parseDate(fd.get("closeAt"));
    if (returnAt && !departAt) throw new RuleError("اكتب تاريخ السفر، أو امسح تاريخ الرجوع.");
    if (departAt && returnAt && returnAt < departAt) throw new RuleError("تاريخ الرجوع قبل تاريخ السفر.");
    if (departAt && closeAt && closeAt > departAt) throw new RuleError("آخر يوم للحجز لازم يكون قبل السفر.");
    const capacity = number(fd, "capacity", "عدد المقاعد", { int: true, max: 10000 });
    const minSize = number(fd, "minSize", "أقل عدد", { int: true, max: 10000 });
    if (capacity && minSize && minSize > capacity) throw new RuleError("أقل عدد أكبر من عدد المقاعد.");
    const deposit = number(fd, "deposit", "العربون");
    if (deposit && deposit > price) throw new RuleError("العربون أكبر من السعر.");
    const oldPrice = number(fd, "oldPrice", "السعر قبل الخصم");
    if (oldPrice && oldPrice <= price) throw new RuleError("السعر قبل الخصم لازم يكون أكبر من السعر الحالي.");
    const audience: TripAudience = (["PILGRIMS", "AGENCIES"] as const).find((a) => a === str(fd.get("audience"))) ?? "ALL";
    const data = {
      title, slug, published, price, departAt, returnAt, closeAt, capacity, minSize, deposit, oldPrice, audience,
      agencyPrice: number(fd, "agencyPrice", "سعر الوكالة"),
      holdHours: number(fd, "holdHours", "مدة الحجز المؤقت", { int: true, max: 720 }) ?? 24,
      excerpt: one(fd, "excerpt", 300), fromCity: one(fd, "fromCity", 80), currency: str(fd.get("currency")) === "AED" ? "AED" : "SAR",
      transport: TRANSPORTS.includes(str(fd.get("transport"))) ? str(fd.get("transport")) : "",
      hotels: many(fd, "hotels"), includes: many(fd, "includes"), excludes: many(fd, "excludes"), cancelPolicy: many(fd, "cancelPolicy"), body: many(fd, "body", 20000),
      featured: fd.get("featured") === "on",
    };
    if (published && !data.includes) throw new RuleError("قبل النشر اكتب الفوج بيشمل شنو.");
    if (published && deposit && !data.cancelPolicy) throw new RuleError("الفوج فيهو عربون. اكتب شروط الإلغاء قبل النشر، عشان الناس تعرفها قبل ما تدفع.");
    const row = await db.$transaction(async (tx) => {
      if (!id) return tx.trip.create({ data });
      await lock(tx, id);
      const old = await tx.trip.findUnique({ where: { id }, include: { _count: { select: { bookings: true } } } });
      if (!old) throw new RuleError("الفوج ده اتحذف. انسخ كلامك واعمل فوج جديد.");
      const taken = (await takenSeats([id], tx))(id);
      if (capacity !== null && capacity < taken) throw new RuleError(`في ${seatsText(taken)} محجوزة. ما بتقدر تنزّل العدد تحتها.`);
      if (old._count.bookings && old.currency !== data.currency) throw new RuleError("في حجوزات بالعملة القديمة، فما بتتغيّر العملة.");
      return tx.trip.update({ where: { id }, data });
    });
    return { ok: true, id: row.id, slug: row.slug, message: published ? "منشور، وظاهر للناس." : "اتحفظ كمسودة، وما ظاهر للناس." };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, message: "في فوج تاني بنفس الرابط. غيّر الرابط." };
    throw e;
  }
}

export async function deleteTripAction(id: string): Promise<TripResult> {
  await requireAdmin();
  if (await db.tripBooking.count({ where: { tripId: String(id) } })) return { ok: false, message: "الفوج فيهو حجوزات مسجّلة. أخفِه بدل الحذف عشان ما يضيع سجلها." };
  await db.trip.deleteMany({ where: { id: String(id) } });
  redirect(`/admin/trips?ok=${encodeURIComponent("اتحذف الفوج.")}`);
}

export async function addBookingAction(fd: FormData) {
  const u = await requireAdmin();
  const tripId = str(fd.get("tripId"));
  await run(`/admin/trips/${tripId}#bookings`, async () => {
    const name = one(fd, "name", 120);
    if (!name) throw new RuleError("اكتب اسم الشخص أو المكتب.");
    const seats = number(fd, "seats", "عدد المقاعد", { int: true, max: 10000 });
    if (!seats) throw new RuleError("اكتب عدد المقاعد.");
    const office = str(fd.get("office")) === "1", confirmed = str(fd.get("status")) === "CONFIRMED";
    const paid = number(fd, "paid", "المدفوع", { zero: true }) ?? 0;
    const given = number(fd, "unitPrice", "سعر المقعد", { zero: true });
    const phone = readPhone(fd.get("phone"));
    return db.$transaction(async (tx) => {
      await lock(tx, tripId);
      const t = await tx.trip.findUnique({ where: { id: tripId } });
      if (!t) throw new RuleError("الفوج غير موجود.");
      const left = t.capacity === null ? Infinity : t.capacity - (await takenSeats([tripId], tx))(tripId);
      if (seats > left) throw new RuleError(left > 0 ? `باقي ${seatsText(left)} بس.` : "اكتمل العدد. ألغِ حجز أو زيد المقاعد.");
      const unitPrice = given ?? Number((office ? t.agencyPrice : null) ?? t.price);
      if (paid > unitPrice * seats) throw new RuleError("المدفوع أكبر من المبلغ الكلي.");
      await tx.tripBooking.create({ data: { tripId, name, office, phone, seats, unitPrice, paid, note: one(fd, "note", 300), createdBy: actorName(u), status: confirmed ? "CONFIRMED" : "HELD", holdUntil: confirmed ? null : new Date(Date.now() + t.holdHours * 36e5) } });
      return confirmed ? `اتأكد حجز ${seatsText(seats)}.` : `اتحجز ${seatsText(seats)} مؤقتاً. لو ما أكّدته خلال ${t.holdHours} ساعة، المقاعد بترجع براها.`;
    });
  });
}

export async function bookingAction(fd: FormData) {
  await requireAdmin();
  const tripId = str(fd.get("tripId")), id = str(fd.get("id")), op = str(fd.get("op"));
  await run(`/admin/trips/${tripId}#bookings`, () => db.$transaction(async (tx) => {
    await lock(tx, tripId);
    const b = await tx.tripBooking.findFirst({ where: { id, tripId }, include: { trip: true } });
    if (!b) throw new RuleError("الحجز غير موجود.");
    if (op === "cancel") {
      await tx.tripBooking.update({ where: { id }, data: { status: "CANCELLED", holdUntil: null } });
      return Number(b.paid) ? "اتلغى الحجز والمقاعد رجعت. المبلغ المدفوع رجّعه حسب شروط الفوج." : "اتلغى الحجز والمقاعد رجعت.";
    }
    if (op === "pay") {
      const paid = number(fd, "paid", "المدفوع", { zero: true }) ?? 0;
      if (paid > Number(b.unitPrice) * b.seats) throw new RuleError("المدفوع أكبر من المبلغ الكلي.");
      await tx.tripBooking.update({ where: { id }, data: { paid } });
      return "اتحفظ المدفوع.";
    }
    if (op !== "confirm" || b.status !== "HELD") throw new RuleError("الإجراء غير متاح للحجز ده.");
    // المؤقت المنتهي مقاعده رجعت، وممكن تكون اتباعت
    const expired = !b.holdUntil || b.holdUntil <= new Date();
    if (expired && b.trip.capacity !== null && b.seats > b.trip.capacity - (await takenSeats([tripId], tx))(tripId)) throw new RuleError("الحجز المؤقت انتهى والمقاعد اتحجزت لغيره.");
    await tx.tripBooking.update({ where: { id }, data: { status: "CONFIRMED", holdUntil: null } });
    return "اتأكد الحجز.";
  }));
}
