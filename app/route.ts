import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** الصفحة الرئيسية: حسب الإعدادات، تحويل لتسجيل الدخول أو الصفحة التعريفية */
export async function GET() {
  const s = await getSettings();
  // رابط نسبي: خلف البروكسي req.url يكون عنوان الحاوية الداخلي وليس الدومين
  if (s.homeMode !== "landing") return new Response(null, { status: 307, headers: { Location: "/login", "cache-control": "no-store" } });
  const html = await readFile(path.join(process.cwd(), "public", "landing.html"), "utf8");
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
