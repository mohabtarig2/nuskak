import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLanding, getPrevLanding, landingPrice } from "@/lib/landing-store";
import { latestArticles } from "@/lib/articles-store";
import { PageHead } from "@/components/shell";
import { LandingEditor } from "@/components/landing-editor";

export const metadata = { title: "الصفحة التعريفية" };

export default async function LandingPage() {
  await requireAdmin();
  const [content, prev, s, price, articles] = await Promise.all([getLanding(), getPrevLanding(), getSettings(), landingPrice(), latestArticles()]);
  return (
    <>
      <PageHead title="الصفحة التعريفية" sub="أول صفحة يشوفها الزائر. اكتب وعدّل، والمعاينة تتغيّر معك. ما يظهر شيء للناس قبل ما تضغط «انشر»." />
      <LandingEditor initial={content} hasPrev={!!prev} live={s.homeMode === "landing"} price={price} articles={articles} />
    </>
  );
}
