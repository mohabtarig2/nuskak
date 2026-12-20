import "server-only";
import { db } from "./db";
import { contestState } from "./contests";
import { dateOnly } from "./format";
import type { ContestCard } from "./landing";

/** أحدث مسابقة مفتوحة للتسجيل، للصفحة التعريفية */
export async function openContest(): Promise<ContestCard | null> {
  const rows = await db.contest.findMany({
    where: { published: true, paused: false, winnerId: null, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] },
    orderBy: { createdAt: "desc" }, take: 5, include: { _count: { select: { entries: true } } },
  });
  const c = rows.find((r) => contestState(r, r._count.entries) === "open");
  return c ? { title: c.title, prize: c.prize, href: `/contests/${encodeURIComponent(c.slug)}`, when: c.endsAt ? `آخر يوم للمشاركة: ${dateOnly(c.endsAt)}` : "" } : null;
}
