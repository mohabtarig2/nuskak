import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { MiqatFinder } from "@/components/site/miqat-finder";

export const dynamic = "force-dynamic";
const title = "ميقاتك وين؟ تحرم متين ومن وين", description = "جاي بالطيارة ولا الباخرة؟ ماشي مكة ولا المدينة أول؟ جاوب على سؤالين وتعرف ميقاتك وتعمل شنو.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/miqat` }, openGraph: { title, description, url: `${siteBase()}/miqat`, locale: "ar", images: [`${siteBase()}/logo.png`] } };

export default function MiqatPage() {
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">ميقاتك وين؟</h1>
      <p className="zs-gift-lead">جاوب على سؤالين، وتعرف تحرم من وين ومتين، وتعمل شنو قبل النية.</p>
      <MiqatFinder />
      <p className="zs-tool-hint">المسألة فيها خلاف بين العلماء للقادم من السودان. اقرا التفاصيل والمصادر في <Link href="/blog/miqat-from-sudan">ميقات القادم من السودان</Link>، واسأل عالم بتثق فيه.</p>
    </div></section>
  );
}
