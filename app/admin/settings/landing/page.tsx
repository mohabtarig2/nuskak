import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLanding, getPrevLanding, landingPrice } from "@/lib/landing-store";
import { latestArticles } from "@/lib/articles-store";
import { featuredTrips } from "@/lib/trips-store";
import { openContest } from "@/lib/contests-store";
import { PageHead } from "@/components/shell";
import { LandingEditor } from "@/components/landing-editor";

export const metadata = { title: "الصفحة التعريفية" };

export default async function LandingPage() {
  await requireAdmin();
  const [content, prev, s, price, articles, trips, contest] = await Promise.all([getLanding(), getPrevLanding(), getSettings(), landingPrice(), latestArticles(), featuredTrips(), openContest()]);
  return (
    <>
      <PageHead title="الصفحة التعريفية" sub="أول صفحة يشوفها الزائر. اكتب وعدّل، والمعاينة تتغيّر معك. ما يظهر شيء للناس قبل ما تضغط «انشر»." />
      <LandingEditor initial={content} hasPrev={!!prev} live={s.homeMode === "landing"} price={price} articles={articles} trips={trips} contest={contest} />
    </>
  );
}
