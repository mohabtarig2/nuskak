import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { getSettings } from "@/lib/settings";
import { PassportCheck } from "@/components/site/passport-check";

export const dynamic = "force-dynamic";
const title = "جوازك صالح للعمرة؟ افحصه في ثواني", description = "اكتب تاريخ انتهاء جوازك ومتين ناوي تسافر، وتعرف طوالي إذا كان ساري المدة المطلوبة لتأشيرة العمرة.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/passport-check` }, openGraph: { title, description, url: `${siteBase()}/passport-check`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default async function PassportCheckPage() {
  const s = await getSettings();
  const months = s.minPassportMonths > 0 ? s.minPassportMonths : 6;
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">جوازك صالح للعمرة؟</h1>
      <p className="zs-gift-lead">السعودية بتطلب الجواز يكون ساري {months} أشهر على الأقل لما توصل. افحصه هنا قبل ما تدفع في أي شي.</p>
      <PassportCheck months={months} giftsOn={s.giftsOn} />
      <p className="zs-tool-hint">ما بنحفظ أي تاريخ تكتبه هنا. اقرا كمان: <Link href="/blog/umrah-from-sudan-checklist">عمرتك من السودان: تبدأ من وين؟</Link></p>
    </div></section>
  );
}
