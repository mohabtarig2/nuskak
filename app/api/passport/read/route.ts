import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readPassport } from "@/lib/mrz";
import { saveMeta } from "@/lib/doc-checks";

/** POST { fileId } ← يقرأ بيانات الجواز من ملف رفعه المستخدم نفسه */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { fileId } = (await req.json().catch(() => ({}))) as { fileId?: string };
  if (!fileId) return NextResponse.json({ error: "لا يوجد ملف." }, { status: 400 });
  const owner = u.role === "ADMIN" ? undefined : u.account?.id ?? "-";
  const f = await db.storedFile.findFirst({ where: { id: fileId, ...(owner !== undefined ? { ownerId: owner } : {}) } });
  if (!f) return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
  if (f.mime === "application/pdf") return NextResponse.json({ status: "pdf" });
  const nats = await db.nationality.findMany({ select: { code: true, nameAr: true } });
  const r = await readPassport(Buffer.from(f.data), f.mime, Object.fromEntries(nats.map((n) => [n.code, n.nameAr])));
  if (!r) return NextResponse.json({ status: "offline" });
  await saveMeta(f.id, { passport: r }).catch(() => {});
  if (!Object.keys(r.fields).length) return NextResponse.json({ status: "not_found" });
  return NextResponse.json({ status: "ok", ...r });
}
