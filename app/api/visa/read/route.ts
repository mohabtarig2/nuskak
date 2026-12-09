import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readVisa } from "@/lib/mrz";

/** POST { fileId } ← يقرأ رقم التأشيرة وتاريخيها من ملف رفعه المورّد أو الإدارة */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u || (u.role !== "ADMIN" && u.account?.kind !== "SUPPLIER")) return NextResponse.json({ error: "غير مسموح." }, { status: 403 });
  const { fileId } = (await req.json().catch(() => ({}))) as { fileId?: string };
  if (!fileId) return NextResponse.json({ error: "لا يوجد ملف." }, { status: 400 });
  const owner = u.role === "ADMIN" ? undefined : u.account?.id ?? "-";
  const f = await db.storedFile.findFirst({ where: { id: fileId, ...(owner !== undefined ? { ownerId: owner } : {}) } });
  if (!f) return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
  const r = await readVisa(Buffer.from(f.data), f.mime);
  if (!r) return NextResponse.json({ status: "offline" });
  if (!Object.keys(r).length) return NextResponse.json({ status: "not_found" });
  return NextResponse.json({ status: "ok", fields: r });
}
