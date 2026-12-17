import "server-only";
import type { Prisma, Trip } from "@prisma/client";
import { db } from "./db";
import type { SessionUser } from "./auth";
import { seatsText, today, tripMoney, tripState, tripWhen, type TripCard } from "./trips";

/** الحجوزات التي تشغل مقاعد الآن: المؤكد، والمؤقت الذي ما انتهى وقته */
export const activeBooking = (): Prisma.TripBookingWhereInput => ({ OR: [{ status: "CONFIRMED" }, { status: "HELD", holdUntil: { gt: new Date() } }] });

export async function takenSeats(ids: string[], tx: Prisma.TransactionClient = db) {
  const rows = ids.length ? await tx.tripBooking.groupBy({ by: ["tripId"], where: { tripId: { in: ids }, ...activeBooking() }, _sum: { seats: true } }) : [];
  const m = new Map(rows.map((r) => [r.tripId, r._sum.seats ?? 0]));
  return (id: string) => m.get(id) ?? 0;
}

type Viewer = SessionUser | null;
const isAgency = (u: Viewer) => u?.account?.kind === "AGENCY";
export const canSee = (t: Pick<Trip, "audience">, u: Viewer) => u?.role === "ADMIN" || t.audience === "ALL" || (t.audience === "AGENCIES") === isAgency(u);

/** ما يراه هذا الزائر: سعر الوكالة لا يخرج من الخادم إلا لحساب وكالة */
export function tripView(t: Trip, taken: number, u: Viewer) {
  const { agencyPrice, ...rest } = t;
  const wholesale = isAgency(u) && agencyPrice !== null;
  const state = tripState(t, taken);
  return {
    ...rest, state, wholesale, hasAgencyPrice: agencyPrice !== null && !u,
    left: t.capacity === null ? null : Math.max(0, t.capacity - taken),
    price: tripMoney(wholesale ? agencyPrice : t.price, t.currency),
    oldPrice: wholesale ? tripMoney(t.price, t.currency) : t.oldPrice && t.oldPrice.gt(t.price) ? tripMoney(t.oldPrice, t.currency) : "",
    deposit: t.deposit ? tripMoney(t.deposit, t.currency) : "",
    when: tripWhen(t),
  };
}
export type TripView = ReturnType<typeof tripView>;

/** العروض المنشورة القادمة (والمفتوحة بدون موعد) لهذا الزائر: المتاح أولاً، ثم المميز، ثم الأقرب */
export async function publicTrips(u: Viewer): Promise<TripView[]> {
  const rows = (await db.trip.findMany({ where: { published: true, OR: [{ departAt: null }, { departAt: { gte: today() } }] }, orderBy: [{ featured: "desc" }, { departAt: { sort: "asc", nulls: "last" } }], take: 200 })).filter((t) => canSee(t, u));
  const taken = await takenSeats(rows.map((t) => t.id));
  return rows.map((t) => tripView(t, taken(t.id), u)).sort((a, b) => Number(b.state === "open") - Number(a.state === "open"));
}

/** أول 3 عروض حجزها مفتوح، للصفحة التعريفية (زائر بدون حساب) */
export async function featuredTrips(): Promise<TripCard[]> {
  return (await publicTrips(null)).filter((t) => t.state === "open").slice(0, 3).map((t) => ({
    slug: t.slug, title: t.title, excerpt: t.excerpt, when: t.when || "الموعد على راحتك", price: t.price, oldPrice: t.oldPrice, seats: t.left === null ? "" : `باقي ${seatsText(t.left)}`,
  }));
}

export const hasTrips = async (u: Viewer) => (await publicTrips(u)).length > 0;
