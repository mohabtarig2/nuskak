import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanPage } from "@/lib/hits";
import { sourceKey } from "@/lib/sources";
import { today } from "@/lib/trips";

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|monitor/i;
const done = () => new Response(null, { status: 204 });

// حد بسيط في الذاكرة: 60 تسجيل في الدقيقة لكل عنوان. العنوان لا يُحفظ
let minute = 0;
const seen = new Map<string, number>();
function tooMany(ip: string) {
  const m = Math.floor(Date.now() / 60000);
  if (m !== minute) { minute = m; seen.clear(); }
  const n = (seen.get(ip) ?? 0) + 1;
  seen.set(ip, n);
  return n > 60;
}

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") ?? "bot";
  if (BOT.test(ua) || tooMany(req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ?? "")) return done();
  const raw = await req.text();
  if (raw.length > 600) return done();
  let b: { v?: unknown; p?: unknown; s?: unknown } | null = null;
  try { b = JSON.parse(raw); } catch {}
  const page = cleanPage(b?.p), visitor = typeof b?.v === "string" && /^[0-9a-f]{24}$/.test(b.v) ? b.v : null;
  if (!page || !visitor || (await currentUser())?.role === "ADMIN") return done();
  // مقال أو عرض غير موجود لا يُسجَّل
  const [, kind, slug] = /^\/(blog|offers)\/(.+)$/.exec(page) ?? [];
  if (slug && !(kind === "blog" ? await db.article.count({ where: { slug, published: true } }) : await db.trip.count({ where: { slug, published: true } }))) return done();
  const day = today();
  await db.$executeRaw`INSERT INTO "SiteHit" ("day", "visitor", "page") VALUES (${day}::date, ${visitor}, ${page}) ON CONFLICT ("day", "visitor", "page") DO UPDATE SET "n" = "SiteHit"."n" + 1`;
  // أول صفحة في الجلسة: نسجّل المصدر
  const source = page.startsWith("#") ? null : sourceKey(b?.s, ua);
  if (source) await db.$executeRaw`INSERT INTO "SiteVisit" ("day", "visitor", "source", "landing") VALUES (${day}::date, ${visitor}, ${source}, ${page}) ON CONFLICT ("day", "visitor", "source", "landing") DO UPDATE SET "n" = "SiteVisit"."n" + 1`;
  return done();
}
