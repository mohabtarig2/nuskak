import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { BASE, checkSig } from "@/lib/marketing";

/** ضغطة على رابط في إيميل الحملة: نسجّلها ونحوّل للرابط (موقّع عشان ما يتستخدم للتحويل لمواقع تانية) */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = new URL(req.url);
  const url = u.searchParams.get("u") ?? "";
  if (!/^https?:\/\//i.test(url) || !checkSig(id + url, u.searchParams.get("s") ?? "")) return NextResponse.redirect(BASE());
  const now = new Date();
  await db.outboxMessage.updateMany({ where: { id, campaignId: { not: null }, clickedAt: null }, data: { clickedAt: now } }).catch(() => {});
  await db.outboxMessage.updateMany({ where: { id, campaignId: { not: null }, openedAt: null }, data: { openedAt: now } }).catch(() => {});
  return NextResponse.redirect(url, 302);
}
