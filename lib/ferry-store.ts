import "server-only";
import { Prisma, type FerryCategory } from "@prisma/client";
import { randomInt } from "crypto";
import { db } from "./db";
import { RuleError } from "./requests";
import { CURS, dayKey, dayLabel, fareIn, fmt, isCur, type Cur, type FareView, type Rates } from "./ferry";

type Tx = Prisma.TransactionClient | typeof db;
export type Audience = "agency" | "public";
export const audienceOf = (u: { account?: { kind: string } | null } | null): Audience => (u?.account?.kind === "AGENCY" ? "agency" : "public");

/** cutoffHours: الحجز بيتقفل قبل بداية يوم السفر بالساعات دي (12 = لحدي نص نهار اليوم القبلو) */
export type FerryCfg = { holdHours: number; currencies: Cur[]; cutoffHours: number };
const DEFAULT_CFG: FerryCfg = { holdHours: 6, currencies: ["SDG", "SAR", "AED"], cutoffHours: 12 };

export async function ferryCfg(tx: Tx = db): Promise<FerryCfg> {
  const s = await tx.setting.findUnique({ where: { key: "ferry" } });
  const v = (s?.value ?? {}) as Partial<FerryCfg>;
  const hours = Number(v.holdHours);
  const curs = Array.isArray(v.currencies) ? v.currencies.filter(isCur) : DEFAULT_CFG.currencies;
  const cut = Number(v.cutoffHours);
  return { holdHours: Number.isFinite(hours) && hours > 0 && hours <= 72 ? hours : DEFAULT_CFG.holdHours, currencies: curs.includes("SDG") ? curs : ["SDG", ...curs], cutoffHours: v.cutoffHours !== undefined && Number.isFinite(cut) && cut >= 0 && cut <= 72 ? cut : DEFAULT_CFG.cutoffHours };
}

/** السعر الساري لكل عملة: آخر سجل بدأ (والمجدول للمستقبل ما بيدخل لحدي وقته) */
export async function currentRates(tx: Tx = db, at = new Date()): Promise<Rates> {
  const out: Rates = {};
  for (const base of ["SAR", "AED"] as const) {
    const r = await tx.ferryRate.findFirst({ where: { base, effectiveFrom: { lte: at } }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] });
    if (r) out[base] = { rate: Number(r.rate), from: r.effectiveFrom.toISOString() };
  }
  return out;
}

/** العملات اللي تظهر: المفعّلة، والريال والدرهم بس لو ليهم سعر ساري */
export const availableCurs = (cfg: FerryCfg, rates: Rates): Cur[] => CURS.filter((c) => cfg.currencies.includes(c) && (c === "SDG" || !!rates[c]));

const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));
export function viewFare(f: { id: string; shipId: string; klass: string; category: FerryCategory; sdg: Prisma.Decimal; publicSdg: Prisma.Decimal | null; manualSar: Prisma.Decimal | null; manualAed: Prisma.Decimal | null }, aud: Audience): FareView {
  return aud === "agency"
    ? { id: f.id, shipId: f.shipId, klass: f.klass, category: f.category, sdg: Number(f.sdg), manualSar: num(f.manualSar), manualAed: num(f.manualAed) }
    : { id: f.id, shipId: f.shipId, klass: f.klass, category: f.category, sdg: num(f.publicSdg), manualSar: null, manualAed: null };
}

export async function faresFor(aud: Audience, shipIds?: string[]) {
  const rows = await db.ferryFare.findMany({ where: { active: true, ...(shipIds ? { shipId: { in: shipIds } } : {}) }, orderBy: [{ klass: "asc" }, { category: "asc" }] });
  return rows.map((f) => viewFare(f, aud)).filter((f) => f.sdg !== null);
}

/** الرحلات من اليوم وطالع، للعبّارات المفعّلة */
export async function upcomingSailings(opts: { openOnly?: boolean; days?: number } = {}) {
  const today = new Date(Date.now() - 24 * 36e5);
  return db.ferrySailing.findMany({
    where: { departAt: { gte: today, ...(opts.days ? { lte: new Date(Date.now() + opts.days * 864e5) } : {}) }, ship: { active: true }, ...(opts.openOnly ? { open: true } : {}) },
    orderBy: [{ departAt: "asc" }, { ship: { sort: "asc" } }],
    include: { ship: { select: { id: true, name: true, operator: true, note: true } } },
    take: 400,
  });
}

/** الحجز مفتوح لحدي «قبل بداية يوم السفر بـ cutoffHours ساعة» (departAt = منتصف ليل يوم السفر) */
export const sailingBookable = (s: { open: boolean; departAt: Date }, cutoffHours = DEFAULT_CFG.cutoffHours) => s.open && s.departAt.getTime() - cutoffHours * 36e5 > Date.now();

/** المقاعد المحجوزة لكل رحلة: كل الحجوزات الحية (والمنتظرة دفع لحدي ما تنتهي مدتها) */
export async function seatsTaken(tx: Tx, sailingIds: string[]) {
  const out = new Map<string, number>();
  if (!sailingIds.length) return out;
  const rows = await tx.ferryPassenger.groupBy({
    by: ["bookingId"], _count: { _all: true },
    where: { booking: { sailingId: { in: sailingIds }, OR: [{ status: { in: ["PENDING", "TICKETED"] } }, { status: "HELD", holdUntil: { gt: new Date() } }] } },
  });
  if (!rows.length) return out;
  const map = new Map((await tx.ferryBooking.findMany({ where: { id: { in: rows.map((r) => r.bookingId) } }, select: { id: true, sailingId: true } })).map((b) => [b.id, b.sailingId]));
  for (const r of rows) { const sid = map.get(r.bookingId)!; out.set(sid, (out.get(sid) ?? 0) + r._count._all); }
  return out;
}
export const seatsLeft = (s: { seats: number | null }, taken: number) => (s.seats === null ? null : Math.max(0, s.seats - taken));

/** زيادة الرحلة (أيام الزحمة): بتنزاد على الجنيه، والريال والدرهم بيتحولوا منو (السعر اليدوي ما بيمشي معاها) */
export const withSurcharge = (f: FareView, surcharge: number): FareView =>
  surcharge > 0 ? { ...f, sdg: f.sdg === null ? null : f.sdg + surcharge, manualSar: null, manualAed: null } : f;

/** حساب السعر في الخادم: من جدول الأسعار والسعر الساري، مهما أرسل المتصفح */
export async function quote(tx: Tx, p: { shipId: string; klass: string; categories: FerryCategory[]; cur: Cur; aud: Audience; surcharge?: number }) {
  if (!p.categories.length) throw new RuleError("أضف راكب واحد على الأقل.");
  const [cfg, rates, rows] = await Promise.all([ferryCfg(tx), currentRates(tx), tx.ferryFare.findMany({ where: { shipId: p.shipId, klass: p.klass, active: true } })]);
  if (!availableCurs(cfg, rates).includes(p.cur)) throw new RuleError("العملة دي ما متاحة هسي. اختار عملة تانية.");
  const lines = p.categories.map((category) => {
    const row = rows.find((f) => f.category === category);
    const v = row ? withSurcharge(viewFare(row, p.aud), p.surcharge ?? 0) : null;
    const price = v ? fareIn(v, p.cur, rates) : null;
    if (!v || v.sdg === null || price === null) throw new RuleError("في راكب فئته ما ليها سعر في الدرجة دي. غيّر الدرجة أو الفئة.");
    return { category, priceSdg: v.sdg, price };
  });
  const total = lines.reduce((s, l) => s + l.price, 0), totalSdg = lines.reduce((s, l) => s + l.priceSdg, 0);
  return { lines, total, totalSdg, rate: p.cur === "SDG" ? null : rates[p.cur]?.rate ?? null, cfg };
}

/** رقم حجز قصير يقراه الزول في التلفون */
export async function newCode(tx: Tx) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let i = 0; i < 8; i++) {
    const code = "F" + Array.from({ length: 6 }, () => abc[randomInt(abc.length)]).join("");
    if (!(await tx.ferryBooking.findUnique({ where: { code } }))) return code;
  }
  throw new Error("ferry code");
}

/** آخر عملة اختارها المستخدم */
export async function preferredCur(userId: string): Promise<Cur | null> {
  const s = await db.setting.findUnique({ where: { key: `ferrycur:${userId}` } });
  return isCur(s?.value) ? s.value : null;
}
export const savePreferredCur = (userId: string, cur: Cur) =>
  db.setting.upsert({ where: { key: `ferrycur:${userId}` }, create: { key: `ferrycur:${userId}`, value: cur }, update: { value: cur } });

/** بيانات التقويم: الرحلات الجاية، و«من» أرخص سعر كبير بالجنيه لهذا العميل */
export async function calendarData(aud: Audience) {
  const [rows, fares, pubFares, cfg, rates] = await Promise.all([upcomingSailings({ days: 180 }), faresFor(aud), aud === "agency" ? faresFor("public") : Promise.resolve([]), ferryCfg(), currentRates()]);
  const curs = availableCurs(cfg, rates);
  const taken = await seatsTaken(db, rows.filter((r) => r.seats !== null).map((r) => r.id));
  // أرخص سعر كبير لكل رحلة بكل عملة متاحة، مع زيادة الرحلة (التحويل بنفس طريقة الحجز)
  const minOf = (list: FareView[], shipId: string, sur: number) => {
    const out: Partial<Record<Cur, number>> = {};
    for (const c of curs) { const v = list.filter((f) => f.shipId === shipId && f.category === "ADULT").map((f) => fareIn(withSurcharge(f, sur), c, rates)).filter((n): n is number => n !== null); if (v.length) out[c] = Math.min(...v); }
    return out;
  };
  const ships = [...new Map(rows.map((r) => [r.ship.id, { id: r.ship.id, name: r.ship.name }])).values()];
  return {
    ships,
    curs,
    sailings: rows.map((r) => {
      const left = seatsLeft(r, taken.get(r.id) ?? 0), sur = Number(r.surcharge);
      return {
        id: r.id, day: dayKey(r.departAt), shipId: r.shipId, ship: r.ship.name, from: r.fromPort, to: r.toPort,
        open: sailingBookable(r, cfg.cutoffHours) && left !== 0, full: left === 0, left, note: r.note || r.ship.note,
        prices: minOf(fares, r.shipId, sur), ...(aud === "agency" ? { pub: minOf(pubFares, r.shipId, sur) } : {}),
      };
    }),
  };
}

/** بطاقات البواخر في الصفحة الرئيسية: كل عبّارة بأقرب رحلاتها وأقل سعر معروض للمعتمر (لو في) */
export async function featuredFerries(): Promise<import("./landing").FerryCard[]> {
  const [rows, fares, cfg] = await Promise.all([upcomingSailings({ openOnly: true, days: 60 }), db.ferryFare.findMany({ where: { active: true }, select: { shipId: true, klass: true, category: true, publicSdg: true } }), ferryCfg()]);
  const byShip = new Map<string, typeof rows>();
  for (const r of rows) if (sailingBookable(r, cfg.cutoffHours)) byShip.set(r.shipId, [...(byShip.get(r.shipId) ?? []), r]);
  return [...byShip.values()].slice(0, 6).map((list) => {
    const s = list[0].ship;
    const mine = fares.filter((f) => f.shipId === s.id);
    const pub = mine.filter((f) => f.category === "ADULT" && f.publicSdg !== null).map((f) => Number(f.publicSdg));
    return {
      name: s.name, operator: s.operator, note: s.note,
      route: `${list[0].fromPort} ← ${list[0].toPort}`,
      dates: list.slice(0, 4).map((r) => dayLabel(r.departAt)),
      more: Math.max(0, list.length - 4),
      klasses: [...new Set(mine.map((f) => f.klass))],
      price: pub.length ? `${fmt(Math.min(...pub))} جنيه` : null,
    };
  });
}
