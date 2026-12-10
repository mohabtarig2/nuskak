import "server-only";
import { db } from "./db";
import { getSettings } from "./settings";
import { queueNotify } from "./notify";

/** تذكير العميل قبل انتهاء التأشيرة (مرة واحدة لكل طلب) */
export async function sweepVisaExpiry() {
  const s = await getSettings();
  if (!(s.visaExpiryRemindDays > 0)) return 0;
  const now = new Date();
  const until = new Date(now.getTime() + s.visaExpiryRemindDays * 864e5);
  const due = await db.visaRequest.findMany({
    where: { status: "approved", expiryRemindedAt: null, visaExpiresAt: { gt: now, lte: until } },
    select: { id: true }, take: 200,
  });
  for (const r of due) {
    await db.$transaction(async (tx) => {
      const u = await tx.visaRequest.updateMany({ where: { id: r.id, expiryRemindedAt: null }, data: { expiryRemindedAt: new Date() } });
      if (u.count) await queueNotify(tx, r.id, "visa_expiry");
    });
  }
  return due.length;
}
