import { db } from "@/lib/db";

/** صورة تتبع فتح إيميل الحملة (1×1 شفافة) */
const GIF = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await db.outboxMessage.updateMany({ where: { id: id.slice(0, 40), campaignId: { not: null }, openedAt: null }, data: { openedAt: new Date() } }).catch(() => {});
  return new Response(GIF, { headers: { "content-type": "image/gif", "cache-control": "no-store, max-age=0" } });
}
