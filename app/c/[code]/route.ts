import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** الرابط الخاص القصير لمشارك المسابقة: zairoon.com/c/<code> ← صفحة المسابقة باسم الدعاه */
export async function GET(_: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const e = /^[a-z0-9]{6,12}$/.test(code) ? await db.contestEntry.findUnique({ where: { code }, select: { contest: { select: { slug: true } } } }) : null;
  const to = e ? `/contests/${encodeURIComponent(e.contest.slug)}?ref=${code}&src=contest` : "/contests";
  return new Response(null, { status: 307, headers: { Location: to, "cache-control": "no-store" } });
}
