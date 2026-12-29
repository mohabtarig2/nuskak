"use server";
import { revalidatePath } from "next/cache";
import { Prisma, type FerryCategory } from "@prisma/client";
import { actorName, can, requireAdmin, requireCustomer } from "@/lib/auth";
import { toLatinDigits } from "@/lib/applicant";
import { db } from "@/lib/db";
import { claimUpload } from "@/lib/files";
import { str } from "@/lib/format";
import { BIG_CHANGE, CATEGORIES, catLabel, changeRatio, CUR_LABEL, CURS, isCur, money, dayDate, dayLabel, type Cur } from "@/lib/ferry";
import { audienceOf, availableCurs, currentRates, ferryCfg, newCode, quote, sailingBookable, savePreferredCur, seatsLeft, seatsTaken } from "@/lib/ferry-store";
import { notifyAccount, notifyAdmin } from "@/lib/notify";
import { RuleError } from "@/lib/requests";
import { run } from "@/lib/run";
import { addEntry, balanceOf, lockAccount } from "@/lib/wallet";

const D = (n: number) => new Prisma.Decimal(n.toString());
const one = (fd: FormData, k: string, max = 160) => str(fd.get(k)).replace(/\s+/g, " ").slice(0, max);

/** رقم من نص: يقبل الأرقام العربية والفواصل (2.280.000 أو 2,280,000). فاضي = null */
function amount(fd: FormData, k: string, label: string, opts: { decimals?: boolean } = {}) {
  let s = toLatinDigits(str(fd.get(k))).replace(/[\s٬،]/g, "").replace("٫", ".");
  if (!s) return null;
  // النقاط كفواصل آلاف (2.280.000) لما تكون أكتر من وحدة أو بعدها 3 أرقام بالظبط
  if (!opts.decimals || /^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\.(?=\d{3}(\D|$))/g, "");
  s = s.replace(/,/g, "");
  const n = Number(s);
  if (!Number.isFinite(n) || n <= 0 || n > 1e10) throw new RuleError(`${label}: اكتب رقماً صحيحاً.`);
  return n;
}

// ─── الإدارة: العبّارات والأسعار ─────────────────────

export async function saveShipAction(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id"));
  await run("/admin/ferry/prices", async () => {
    const name = one(fd, "name", 80);
    if (!name) throw new RuleError("اكتب اسم العبّارة.");
    const data = { name, operator: one(fd, "operator", 120), note: one(fd, "note", 300), active: str(fd.get("active")) !== "0", sort: Number(str(fd.get("sort"))) || 0 };
    if (id) await db.ferryShip.update({ where: { id }, data });
    else await db.ferryShip.create({ data });
    return id ? "اتحفظت العبّارة." : "اتضافت العبّارة. أضف أسعارها تحت.";
  });
}

export async function saveFareAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/prices", async () => {
    const id = str(fd.get("id")), shipId = str(fd.get("shipId"));
    const klass = one(fd, "klass", 60), category = str(fd.get("category")) as FerryCategory;
    if (!klass) throw new RuleError("اكتب اسم الدرجة.");
    if (!CATEGORIES.some((c) => c.value === category)) throw new RuleError("اختار الفئة.");
    const sdg = amount(fd, "sdg", "سعر الوكيل بالجنيه");
    if (!sdg) throw new RuleError("اكتب سعر الوكيل بالجنيه.");
    const data = {
      klass, category, sdg: D(sdg),
      publicSdg: (() => { const v = amount(fd, "publicSdg", "سعر المعتمر"); return v === null ? null : D(v); })(),
      manualSar: (() => { const v = amount(fd, "manualSar", "السعر اليدوي بالريال", { decimals: true }); return v === null ? null : D(v); })(),
      manualAed: (() => { const v = amount(fd, "manualAed", "السعر اليدوي بالدرهم", { decimals: true }); return v === null ? null : D(v); })(),
      active: str(fd.get("active")) !== "0",
    };
    try {
      if (id) await db.ferryFare.update({ where: { id }, data });
      else await db.ferryFare.create({ data: { ...data, shipId } });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw new RuleError(`سعر «${klass} · ${catLabel(category)}» موجود للعبّارة دي. عدّله من الجدول.`);
      throw e;
    }
    return "اتحفظ السعر.";
  });
}

export async function deleteFareAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/prices", async () => {
    await db.ferryFare.delete({ where: { id: str(fd.get("id")) } });
    return "اتمسح السعر.";
  });
}

/** «سعر الجنيه اليوم»: سجل جديد لكل عملة، فوراً أو من وقت يختاره الأدمن */
export async function saveRateAction(fd: FormData) {
  const u = await requireAdmin();
  await run("/admin/ferry/prices", async () => {
    const sar = amount(fd, "sar", "1 ريال", { decimals: true }), aed = amount(fd, "aed", "1 درهم", { decimals: true });
    if (!sar && !aed) throw new RuleError("اكتب سعر الريال أو الدرهم بالجنيه.");
    const whenRaw = str(fd.get("effectiveFrom"));
    const at = whenRaw ? new Date(`${whenRaw}:00+03:00`) : new Date();
    if (Number.isNaN(at.getTime())) throw new RuleError("وقت السريان ما صحيح.");
    if (at.getTime() < Date.now() - 5 * 60e3) throw new RuleError("وقت السريان فات. خليه فاضي عشان يسري فوراً، أو اختار وقت جاي.");
    const now = await currentRates();
    const big = ([["SAR", sar], ["AED", aed]] as const).filter(([b, v]) => v && now[b] && changeRatio(now[b]!.rate, v) > BIG_CHANGE);
    if (big.length && str(fd.get("confirmBig")) !== "1") {
      throw new RuleError(`التغيير في ${big.map(([b]) => CUR_LABEL[b]).join(" و")} أكتر من 10%. راجع الرقم، وأكّد في المعاينة لو صاح.`);
    }
    const by = actorName(u);
    await db.ferryRate.createMany({ data: ([["SAR", sar], ["AED", aed]] as const).filter(([, v]) => v).map(([base, v]) => ({ base, rate: D(v!), effectiveFrom: at, createdBy: by })) });
    revalidatePath("/ferry");
    return at.getTime() > Date.now() + 60e3 ? `اتجدول السعر الجديد، ويسري ${at.toLocaleString("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh" })}.` : "اتحدّث سعر الجنيه، وكل أسعار الريال والدرهم اتحسبت من جديد.";
  });
}

export async function saveFerryCfgAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/prices", async () => {
    const hours = Number(toLatinDigits(str(fd.get("holdHours"))));
    if (!Number.isFinite(hours) || hours < 1 || hours > 72) throw new RuleError("مدة تثبيت سعر الجنيه: من ساعة لحدي 72 ساعة.");
    const cutoffHours = Number(toLatinDigits(str(fd.get("cutoffHours")) || "12"));
    if (!Number.isFinite(cutoffHours) || cutoffHours < 0 || cutoffHours > 72) throw new RuleError("قفل الحجز: من 0 لحدي 72 ساعة قبل يوم السفر.");
    const currencies = CURS.filter((c) => c === "SDG" || fd.get(`cur_${c}`) === "1");
    const value = { holdHours: hours, currencies, cutoffHours };
    await db.setting.upsert({ where: { key: "ferry" }, create: { key: "ferry", value }, update: { value } });
    return "اتحفظت الإعدادات.";
  });
}

// ─── الإدارة: الرحلات ────────────────────────────────

/** تواريخ كتيرة مرة واحدة: 2027-01-03 أو 3/1/2027، مفصولة بسطر أو فاصلة */
function parseDays(raw: string) {
  const out = new Set<string>();
  for (const t of toLatinDigits(raw).split(/[\s,،؛;]+/).filter(Boolean)) {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    let y: number, mo: number, d: number;
    if (m) [y, mo, d] = [+m[1], +m[2], +m[3]];
    else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t))) [d, mo, y] = [+m[1], +m[2], +m[3]];
    else throw new RuleError(`التاريخ «${t}» ما مفهوم. اكتبه كدا: 3/1/2027`);
    const key = `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dt = dayDate(key);
    if (Number.isNaN(dt.getTime()) || dt.getUTCDate() !== new Date(`${key}T12:00:00Z`).getUTCDate()) throw new RuleError(`التاريخ «${t}» ما موجود.`);
    out.add(key);
  }
  return [...out];
}

export async function addSailingsAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/sailings", async () => {
    const shipId = str(fd.get("shipId"));
    if (!(await db.ferryShip.findUnique({ where: { id: shipId } }))) throw new RuleError("اختار العبّارة.");
    const days = parseDays(str(fd.get("days")));
    if (!days.length) throw new RuleError("اكتب تاريخ واحد على الأقل.");
    const fromPort = one(fd, "fromPort", 40) || "سواكن", toPort = one(fd, "toPort", 40) || "جدة";
    if (fromPort === toPort) throw new RuleError("ميناء القيام والوصول نفس الشي.");
    const { seats, surcharge } = seatsAndSurcharge(fd);
    const r = await db.ferrySailing.createMany({ skipDuplicates: true, data: days.map((k) => ({ shipId, fromPort, toPort, departAt: dayDate(k), note: one(fd, "note", 200), seats, surcharge: D(surcharge) })) });
    revalidatePath("/ferry");
    return r.count === days.length ? `اتضافت ${r.count} رحلة.` : `اتضافت ${r.count} رحلة، والباقي كان موجود من قبل.`;
  });
}

/** المقاعد (فاضي = بدون حد) والزيادة بالجنيه على كل راكب */
function seatsAndSurcharge(fd: FormData) {
  const rawSeats = toLatinDigits(str(fd.get("seats"))).replace(/[^\d]/g, "");
  const seats = rawSeats ? Number(rawSeats) : null;
  if (seats !== null && (seats < 0 || seats > 5000)) throw new RuleError("عدد المقاعد: من 0 لحدي 5000.");
  const surcharge = Number(toLatinDigits(str(fd.get("surcharge"))).replace(/[^\d]/g, "") || 0);
  if (surcharge > 10_000_000) throw new RuleError("الزيادة كبيرة شديد. راجع الرقم.");
  return { seats, surcharge };
}

export async function updateSailingAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/sailings", async () => {
    const id = str(fd.get("id"));
    const { seats, surcharge } = seatsAndSurcharge(fd);
    if (seats !== null) {
      const taken = (await seatsTaken(db, [id])).get(id) ?? 0;
      if (seats < taken) throw new RuleError(`في ${taken} راكب حاجزين في الرحلة دي. المقاعد ما تقل منهم.`);
    }
    await db.ferrySailing.update({ where: { id }, data: { seats, surcharge: D(surcharge), note: one(fd, "note", 200) } });
    revalidatePath("/ferry");
    return "اتحفظت الرحلة.";
  });
}

export async function toggleSailingAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/sailings", async () => {
    const s = await db.ferrySailing.update({ where: { id: str(fd.get("id")) }, data: { open: str(fd.get("open")) === "1" } });
    revalidatePath("/ferry");
    return s.open ? "الرحلة اتفتحت للحجز." : "الرحلة اتقفلت للحجز.";
  });
}

export async function deleteSailingAction(fd: FormData) {
  await requireAdmin();
  await run("/admin/ferry/sailings", async () => {
    const id = str(fd.get("id"));
    if (await db.ferryBooking.count({ where: { sailingId: id, status: { not: "CANCELLED" } } })) throw new RuleError("الرحلة دي عليها حجوزات. اقفلها بدل ما تمسحها.");
    await db.ferryBooking.deleteMany({ where: { sailingId: id } });
    await db.ferrySailing.delete({ where: { id } });
    revalidatePath("/ferry");
    return "اتمسحت الرحلة.";
  });
}

// ─── الإدارة: الحجوزات ───────────────────────────────

export async function ticketAction(fd: FormData) {
  const u = await requireAdmin();
  const id = str(fd.get("id"));
  await run(`/admin/ferry/${id}`, async () => {
    const b = await db.ferryBooking.findUnique({ where: { id }, include: { sailing: { include: { ship: true } } } });
    if (!b || b.status === "CANCELLED") throw new RuleError("الحجز ملغي أو ما موجود.");
    if (b.status === "HELD") throw new RuleError("العميل لسه ما رفع إشعار التحويل.");
    const file = await claimUpload(fd.get("ticketFileId"), { owner: null, label: "التذكرة", pdf: true, required: true, moveTo: b.accountId });
    await db.ferryBooking.update({ where: { id }, data: { ticketFileId: file, status: "TICKETED", note: one(fd, "note", 300) || b.note } });
    await notifyAccount(b.accountId, "ferry_ticketed", `تذكرة الباخرة جاهزة (${b.code})`, [`العبّارة: ${b.sailing.ship.name}`, `اليوم: ${dayLabel(b.sailing.departAt, true)}`, "حمّل التذكرة PDF من حسابك."], `/portal/ferry/${id}`);
    return `اترفعت التذكرة، ووصل العميل إشعار. (${actorName(u)})`;
  });
}

export async function cancelFerryAction(fd: FormData) {
  const u = await requireAdmin();
  const id = str(fd.get("id"));
  await run(`/admin/ferry/${id}`, async () => {
    const reason = one(fd, "reason", 300);
    if (!reason) throw new RuleError("اكتب سبب الإلغاء، بيوصل للعميل.");
    const refund = str(fd.get("refund")) === "1";
    const msg = await db.$transaction(async (tx) => {
      const b = await tx.ferryBooking.findUnique({ where: { id } });
      if (!b || b.status === "CANCELLED") throw new RuleError("الحجز ملغي من قبل.");
      const wallet = b.currency !== "SDG" && b.status !== "HELD";
      if (refund && wallet && !b.refunded) {
        await lockAccount(tx, b.accountId);
        await addEntry(tx, { accountId: b.accountId, currency: b.currency, amount: b.total, type: "REFUND", actorName: actorName(u), ferryId: b.id, note: `استرجاع حجز باخرة ${b.code}` });
      }
      await tx.ferryBooking.update({ where: { id }, data: { status: "CANCELLED", cancelReason: reason, refunded: b.refunded || (refund && wallet) } });
      return refund && wallet ? `اتلغى الحجز، ورجع ${money(Number(b.total), b.currency)} لمحفظة العميل.` : "اتلغى الحجز.";
    });
    const b = await db.ferryBooking.findUniqueOrThrow({ where: { id } });
    await notifyAccount(b.accountId, "ferry_cancelled", `اتلغى حجز الباخرة (${b.code})`, [`السبب: ${reason}`, ...(b.refunded ? [`رجع ${money(Number(b.total), b.currency)} لمحفظتك.`] : [])], `/portal/ferry/${id}`);
    return msg;
  });
}

// ─── العميل: الحجز ───────────────────────────────────

export type BookResult =
  | { ok: true; to: string }
  | { ok: false; message: string }
  | { ok: false; changed: { old: number; now: number; cur: Cur } }
  | { ok: false; short: { cur: Cur; need: number; have: number; alts: { cur: Cur; total: number; have: number | null }[] } };

export async function saveFerryCurAction(cur: string) {
  const u = await requireCustomer();
  if (isCur(cur)) await savePreferredCur(u.id, cur);
}

const expectedOf = (fd: FormData) => Number(str(fd.get("expected")));

export async function bookFerryAction(fd: FormData): Promise<BookResult> {
  const u = await requireCustomer();
  if (!can(u, "submit")) return { ok: false, message: "صلاحية الحجز ما عندك. كلّم صاحب الحساب." };
  const acc = u.account;
  try {
    const sailing = await db.ferrySailing.findUnique({ where: { id: str(fd.get("sailingId")) }, include: { ship: true } });
    const cfg0 = await ferryCfg();
    if (!sailing || !sailing.ship.active || !sailingBookable(sailing, cfg0.cutoffHours)) throw new RuleError("الحجز في الرحلة دي اتقفل. اختار يوم تاني.");
    const surcharge = Number(sailing.surcharge);
    const cur = str(fd.get("cur"));
    if (!isCur(cur)) throw new RuleError("اختار العملة.");
    const klass = one(fd, "klass", 60);
    const n = Math.min(20, Math.max(0, Number(str(fd.get("count"))) || 0));
    const pax: { name: string; category: FerryCategory; passportNo: string; file: string | null }[] = [];
    for (let i = 0; i < n; i++) {
      const name = one(fd, `p${i}_name`, 120), category = str(fd.get(`p${i}_cat`)) as FerryCategory;
      const passportNo = toLatinDigits(one(fd, `p${i}_no`, 20)).toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!name) throw new RuleError(`اكتب اسم الراكب ${i + 1} زي ما في الجواز.`);
      if (!CATEGORIES.some((c) => c.value === category)) throw new RuleError(`اختار فئة الراكب ${i + 1}.`);
      if (passportNo.length < 5) throw new RuleError(`اكتب رقم جواز الراكب ${i + 1}.`);
      const file = await claimUpload(fd.get(`p${i}_passport`), { owner: acc.id, label: `جواز الراكب ${i + 1}`, pdf: true, required: true });
      pax.push({ name, category, passportNo, file });
    }
    const aud = audienceOf(u);
    const q = await quote(db, { shipId: sailing.shipId, klass, categories: pax.map((p) => p.category), cur, aud, surcharge });
    // السعر اتغيّر من آخر مرة شافه: ما بنخصم قبل ما يأكّد السعر الجديد
    const expected = expectedOf(fd), confirmed = Number(str(fd.get("confirmTotal")));
    if (expected !== q.total && confirmed !== q.total) return { ok: false, changed: { old: expected, now: q.total, cur } };

    const fromId = str(fd.get("fromBooking"));
    const base = {
      accountId: acc.id, sailingId: sailing.id, klass, currency: cur, total: D(q.total), totalSdg: D(q.totalSdg), rate: q.rate === null ? null : D(q.rate),
      phone: one(fd, "phone", 30) || null, note: one(fd, "note", 300), createdById: u.id, createdByName: actorName(u),
      passengers: { create: pax.map((p, i) => ({ name: p.name, category: p.category, passportNo: p.passportNo, passportFileId: p.file, priceSdg: D(q.lines[i].priceSdg), price: D(q.lines[i].price) })) },
    };
    // المقاعد: نقفل صف الرحلة جوه المعاملة عشان حجزين في نفس اللحظة ما يتعدوا العدد
    const checkSeats = async (tx: Prisma.TransactionClient) => {
      if (sailing.seats === null) return;
      await tx.$executeRaw`SELECT 1 FROM "FerrySailing" WHERE id = ${sailing.id} FOR UPDATE`;
      const taken = ((await seatsTaken(tx, [sailing.id])).get(sailing.id) ?? 0) - (fromId ? await tx.ferryPassenger.count({ where: { bookingId: fromId, booking: { accountId: acc.id, status: "HELD", holdUntil: { gt: new Date() } } } }) : 0);
      const left = seatsLeft(sailing, taken) ?? 0;
      if (left < pax.length) throw new RuleError(left ? `فاضل ${left} مقعد بس في الرحلة دي. قلّل الركاب أو اختار يوم تاني.` : "الرحلة دي اكتملت. اختار يوم تاني.");
    };
    const dropOld = (tx: Prisma.TransactionClient) => (fromId ? tx.ferryBooking.updateMany({ where: { id: fromId, accountId: acc.id, status: "HELD" }, data: { status: "CANCELLED", cancelReason: "العميل غيّر العملة أو البيانات" } }) : null);

    if (cur === "SDG") {
      const b = await db.$transaction(async (tx) => {
        await checkSeats(tx);
        await dropOld(tx);
        return tx.ferryBooking.create({ data: { ...base, code: await newCode(tx), status: "HELD", holdUntil: new Date(Date.now() + q.cfg.holdHours * 36e5) } });
      });
      await savePreferredCur(u.id, cur);
      return { ok: true, to: `/portal/ferry/${b.id}` };
    }

    // ريال أو درهم: من المحفظة، والرصيد يتراجع داخل القفل
    const res = await db.$transaction(async (tx) => {
      await checkSeats(tx);
      await lockAccount(tx, acc.id);
      const have = await balanceOf(tx, acc.id, cur);
      if (have < q.total) return { short: have };
      await dropOld(tx);
      const b = await tx.ferryBooking.create({ data: { ...base, code: await newCode(tx), status: "PENDING", submittedAt: new Date() } });
      await addEntry(tx, { accountId: acc.id, currency: cur, amount: -q.total, type: "CHARGE", actorName: actorName(u), ferryId: b.id, note: `حجز باخرة ${b.code}` });
      return { booking: b };
    });
    if ("short" in res) {
      const rates = await currentRates(), cfg = await ferryCfg();
      const alts: { cur: Cur; total: number; have: number | null }[] = [];
      for (const c of availableCurs(cfg, rates).filter((c) => c !== cur)) {
        const qq = await quote(db, { shipId: sailing.shipId, klass, categories: pax.map((p) => p.category), cur: c, aud, surcharge }).catch(() => null);
        if (qq) alts.push({ cur: c, total: qq.total, have: c === "SDG" ? null : await balanceOf(db, acc.id, c) });
      }
      return { ok: false, short: { cur, need: q.total, have: res.short ?? 0, alts } };
    }
    const b = res.booking!;
    await savePreferredCur(u.id, cur);
    await notifyAdmin("ferry_booking", `حجز باخرة جديد (${b.code})`, [`العميل: ${acc.name}`, `العبّارة: ${sailing.ship.name}`, `اليوم: ${dayLabel(sailing.departAt, true)}`, `الدرجة: ${klass}`, `الركاب: ${pax.length}`, `المبلغ: ${money(q.total, cur)} (من المحفظة)`], `/admin/ferry/${b.id}`);
    return { ok: true, to: `/portal/ferry/${b.id}` };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    throw e;
  }
}

/** إشعار تحويل الجنيه: يُقبل بالسعر المثبّت لو رُفع قبل انتهاء المدة، وبعدها يتحسب من جديد */
export async function ferryReceiptAction(fd: FormData): Promise<BookResult> {
  const u = await requireCustomer();
  const acc = u.account;
  try {
    const b = await db.ferryBooking.findFirst({ where: { id: str(fd.get("id")), accountId: acc.id }, include: { passengers: true, sailing: { include: { ship: true } } } });
    if (!b || b.status !== "HELD") throw new RuleError("الحجز دا ما منتظر إشعار.");
    const ra = await db.receivingAccount.findFirst({ where: { id: str(fd.get("receivingAccountId")), currency: "SDG", active: true } });
    if (!ra) throw new RuleError("اختار الحساب الحوّلت ليهو.");
    if (b.holdUntil && b.holdUntil < new Date()) {
      const q = await quote(db, { shipId: b.sailing.shipId, klass: b.klass, categories: b.passengers.map((p) => p.category), cur: "SDG", aud: audienceOf(u), surcharge: Number(b.sailing.surcharge) });
      if (q.total !== Number(b.total) && Number(str(fd.get("confirmTotal"))) !== q.total) {
        return { ok: false, changed: { old: Number(b.total), now: q.total, cur: "SDG" } };
      }
      if (q.total !== Number(b.total)) {
        await db.$transaction([
          db.ferryBooking.update({ where: { id: b.id }, data: { total: D(q.total), totalSdg: D(q.totalSdg) } }),
          ...b.passengers.map((p, i) => db.ferryPassenger.update({ where: { id: p.id }, data: { priceSdg: D(q.lines[i].priceSdg), price: D(q.lines[i].price) } })),
        ]);
      }
    }
    const file = await claimUpload(fd.get("receiptFileId"), { owner: acc.id, label: "إشعار التحويل", pdf: true, required: true });
    const total = Number((await db.ferryBooking.findUniqueOrThrow({ where: { id: b.id } })).total);
    await db.ferryBooking.update({ where: { id: b.id }, data: { status: "PENDING", receiptFileId: file, receivingAccountId: ra.id, transferRef: one(fd, "transferRef", 60) || null, submittedAt: new Date() } });
    await notifyAdmin("ferry_booking", `حجز باخرة جديد (${b.code})`, [`العميل: ${acc.name}`, `العبّارة: ${b.sailing.ship.name}`, `اليوم: ${dayLabel(b.sailing.departAt, true)}`, `الدرجة: ${b.klass}`, `الركاب: ${b.passengers.length}`, `المبلغ: ${money(total, "SDG")} (تحويل، راجع الإشعار)`], `/admin/ferry/${b.id}`);
    return { ok: true, to: `/portal/ferry/${b.id}` };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function cancelHeldAction(fd: FormData) {
  const u = await requireCustomer();
  const id = str(fd.get("id"));
  await run(`/portal/ferry/${id}`, async () => {
    const r = await db.ferryBooking.updateMany({ where: { id, accountId: u.account.id, status: "HELD" }, data: { status: "CANCELLED", cancelReason: "ألغاه العميل قبل الدفع" } });
    if (!r.count) throw new RuleError("الحجز دا ما بيتلغى من هنا. كلّمنا لو محتاج تلغيه.");
    return { to: "/portal/ferry", ok: "اتلغى الحجز." };
  });
}
