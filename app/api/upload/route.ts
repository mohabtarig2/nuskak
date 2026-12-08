import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { storeFile } from "@/lib/files";
import { RuleError } from "@/lib/requests";

/**
 * رفع ملف واحد مع مؤشر تقدّم من المتصفح. يرجع { id, name, mime, size }.
 * المالك: حساب الرافع، أو null للإدارة. الزوار (طلب الانضمام) فقط بحد رفع.
 */
const anonHits = new Map<string, number[]>();
function anonAllowed(ip: string) {
  const now = Date.now();
  const hits = (anonHits.get(ip) ?? []).filter((t) => now - t < 15 * 60e3);
  if (hits.length >= 12) return false;
  hits.push(now);
  anonHits.set(ip, hits);
  if (anonHits.size > 5000) anonHits.clear();
  return true;
}

export async function POST(req: Request) {
  const u = await currentUser();
  const kind = new URL(req.url).searchParams.get("kind") ?? "doc";
  if (!u) {
    if (kind !== "join") return NextResponse.json({ error: "سجّل الدخول أولاً." }, { status: 401 });
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
    if (!anonAllowed(ip)) return NextResponse.json({ error: "محاولات رفع كثيرة. حاول بعد قليل." }, { status: 429 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "الملف كبير أو غير صالح." }, { status: 400 });
  }
  const f = form.get("file");
  if (!(f instanceof File) || !f.size) return NextResponse.json({ error: "لم يصل أي ملف." }, { status: 400 });
  try {
    const ownerId = u ? (u.role === "ADMIN" ? null : u.account?.id ?? null) : null;
    const saved = await storeFile(f, { ownerId, label: "الملف", pdf: kind !== "photo" });
    return NextResponse.json(saved);
  } catch (e) {
    if (e instanceof RuleError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
}
