import { getSettings } from "@/lib/settings";
import { renderLanding, withoutGift } from "@/lib/landing";
import { latestArticles } from "@/lib/articles-store";
import { getLanding, landingPrice } from "@/lib/landing-store";
import { featuredTrips } from "@/lib/trips-store";
import { openContest } from "@/lib/contests-store";
import { currentUser, homeFor } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** الصفحة الرئيسية: حسب الإعدادات، تحويل لتسجيل الدخول أو الصفحة التعريفية */
export async function GET() {
  const s = await getSettings();
  // رابط نسبي: خلف البروكسي req.url يكون عنوان الحاوية الداخلي وليس الدومين
  if (s.homeMode !== "landing") return new Response(null, { status: 307, headers: { Location: "/login", "cache-control": "no-store" } });
  const c = await getLanding();
  const u = await currentUser();
  const html = renderLanding(s.giftsOn ? c : withoutGift(c), { price: await landingPrice(), articles: await latestArticles(), trips: await featuredTrips(), base: process.env.APP_PUBLIC_URL ?? "https://zairoon.com", me: u ? homeFor(u) : undefined, contest: await openContest() });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
