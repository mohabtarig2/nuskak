import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cropFace } from "@/lib/mrz";

/**
 * POST { fileId } ← يقص الصورة الشخصية من صورة الجواز ويحفظها ملفاً جديداً لنفس المالك.
 * يرجع { status: "ok", id, mime } أو not_found (ما في وجه) أو offline أو pdf.
 */
export async function POST(req: Request) {
  const u = await currentUser();
  if (!u) return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
  const { fileId } = (await req.json().catch(() => ({}))) as { fileId?: string };
  if (!fileId) return NextResponse.json({ error: "لا يوجد ملف." }, { status: 400 });
  const owner = u.role === "ADMIN" ? undefined : u.account?.id ?? "-";
  const f = await db.storedFile.findFirst({ where: { id: fileId, ...(owner !== undefined ? { ownerId: owner } : {}) } });
  if (!f) return NextResponse.json({ error: "الملف غير موجود." }, { status: 404 });
  if (f.mime === "application/pdf") return NextResponse.json({ status: "pdf" });
  const face = await cropFace(Buffer.from(f.data), f.mime);
  if (face === null) return NextResponse.json({ status: "offline" });
  if (!face) return NextResponse.json({ status: "not_found" });
  const saved = await db.storedFile.create({
    data: { name: "صورة-من-الجواز.jpg", mime: "image/jpeg", size: face.length, data: new Uint8Array(face), ownerId: f.ownerId },
    select: { id: true, mime: true },
  });
  return NextResponse.json({ status: "ok", ...saved });
}
