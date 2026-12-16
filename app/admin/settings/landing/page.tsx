import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getLanding, getPrevLanding } from "@/lib/landing-store";
import { PageHead } from "@/components/shell";
import { LandingEditor } from "@/components/landing-editor";

export const metadata = { title: "الصفحة التعريفية" };

export default async function LandingPage() {
  await requireAdmin();
  const [content, prev, s] = await Promise.all([getLanding(), getPrevLanding(), getSettings()]);
  return (
    <>
      <PageHead title="الصفحة التعريفية" sub="أول صفحة يشوفها الزائر. اكتب وعدّل، والمعاينة تتغيّر معك. ما يظهر شيء للناس قبل ما تضغط «انشر»." />
      <LandingEditor initial={content} hasPrev={!!prev} live={s.homeMode === "landing"} />
    </>
  );
}
