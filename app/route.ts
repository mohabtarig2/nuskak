import { getSettings } from "@/lib/settings";
import { renderLanding, withoutGift } from "@/lib/landing";
import { latestArticles } from "@/lib/articles-store";
import { getLanding, landingPrice } from "@/lib/landing-store";
import { featuredTrips } from "@/lib/trips-store";
import { openContest } from "@/lib/contests-store";
import { featuredFerries } from "@/lib/ferry-store";
import { currentUser, homeFor } from "@/lib/auth";
import { cookies } from "next/headers";
import { memo, PUBLIC_TTL } from "@/lib/memo";

export const dynamic = "force-dynamic";

/** الصفحة الرئيسية: حسب الإعدادات، تحويل لتسجيل الدخول أو الصفحة التعريفية */
export async function GET() {
  const s = await getSettings();
  // رابط نسبي: خلف البروكسي req.url يكون عنوان الحاوية الداخلي وليس الدومين
  if (s.homeMode !== "landing") return new Response(null, { status: 307, headers: { Location: "/login", "cache-control": "no-store" } });
  const build = async (me?: string) => {
    const c = await getLanding();
    return renderLanding(s.giftsOn ? c : withoutGift(c), { price: await landingPrice(), articles: await latestArticles(), trips: await featuredTrips(), base: process.env.APP_PUBLIC_URL ?? "https://zairoon.com", me, contest: await openContest(), ferries: await featuredFerries() });
  };
  // الزائر بدون حساب (أغلب الزوار): نفس الصفحة للكل، فتتحفظ نص دقيقة
  const u = (await cookies()).get("nk_session") ? await currentUser() : null;
  const html = u ? await build(homeFor(u)) : await memo(`home:${s.giftsOn}`, PUBLIC_TTL, () => build());
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
