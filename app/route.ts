import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** الصفحة الرئيسية: حسب الإعدادات، تحويل لتسجيل الدخول أو الصفحة التعريفية */
export async function GET(req: Request) {
  const s = await getSettings();
  if (s.homeMode !== "landing") return NextResponse.redirect(new URL("/login", req.url), 307);
  const html = await readFile(path.join(process.cwd(), "public", "landing.html"), "utf8");
  return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
