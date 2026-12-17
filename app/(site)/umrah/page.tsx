import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { UmrahGuide } from "@/components/site/umrah-guide";
import { RoundCounter } from "@/components/site/round-counter";
import { ApplyBand } from "@/components/site/apply-band";

export const dynamic = "force-dynamic";
const title = "دليل العمرة المصوّر خطوة بخطوة", description = "مناسك العمرة بالرسم المتحرك من الإحرام إلى الحلق، مع الأدعية الثابتة وعدّاد لأشواط الطواف والسعي.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/umrah` }, openGraph: { title, description, url: `${siteBase()}/umrah`, locale: "ar", images: [`${siteBase()}/logo.png`] } };

export default function UmrahPage() {
  return (
    <>
      <header className="zs-hero"><div className="zs-wrap">
        <h1>عمرتك خطوة بخطوة</h1>
        <p>سبع خطوات من الإحرام إلى الحلق. انزل بالصفحة والرسم يمشي معاك.</p>
        <div className="zs-row"><a className="zs-btn gold" href="#ihram">ابدأ من الإحرام</a><a className="zs-btn line" href="#counter">عدّاد الأشواط</a></div>
      </div></header>
      <UmrahGuide />
      <section id="counter" className="zs-count-sec"><div className="zs-wrap">
        <div><h2>عدّاد الأشواط</h2><p>افتحه وأنت في الحرم. زر واحد كبير تضغطه مع كل شوط، والعدد يتحفظ في جهازك حتى لو الشاشة قفلت.</p><p>شكّيت في العدد؟ ابنِ على الأقل وكمّل.</p></div>
        <RoundCounter />
      </div></section>
      <section className="zs-sec"><div className="zs-wrap narrow">
        <h2>مصادر الدليل</h2>
        <p>الخطوات من <a href="https://islamqa.info/ar/answers/31819" target="_blank" rel="noopener">صفة العمرة في موقع الإسلام سؤال وجواب</a>، ونصوص الأدعية من القرآن وكتب السنة بأرقامها. عندك حالة خاصة؟ اسأل عالم تثق فيه، أو مكاتب الإرشاد داخل الحرم.</p>
        <p><Link href="/duas">كل الأدعية</Link> · <Link href="/blog">المقالات</Link></p>
      </div></section>
      <ApplyBand />
    </>
  );
}
