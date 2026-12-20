import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { DUAS } from "@/lib/duas";
import { arDigits } from "@/lib/articles";
import { DuaList } from "@/components/site/dua-list";
import { ApplyBand } from "@/components/site/apply-band";

export const dynamic = "force-dynamic";
const title = "أدعية العمرة بمصادرها", description = "أدعية السفر والإحرام والطواف والسعي، وأدعية جامعة من القرآن والسنة. كل دعاء بمصدره، وتنسخه بضغطة.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/duas` }, openGraph: { title, description, url: `${siteBase()}/duas`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default function DuasPage() {
  return (
    <>
      <header className="zs-hero"><div className="zs-wrap">
        <h1>أدعية العمرة</h1>
        <p>{arDigits(DUAS.length)} دعاء من القرآن والسنة، كل واحد بمصدره. ابحث، وانسخ، وأرسل لأهلك.</p>
      </div></header>
      <div className="zs-sec"><div className="zs-wrap">
        <DuaList />
        <p className="zs-fine">الأدعية العامة ما مربوطة بشوط أو مكان محدد. ادعُ بما تحب في أي وقت. تفاصيل المناسك في <Link href="/umrah">دليل العمرة</Link>.</p>
      </div></div>
      <ApplyBand />
    </>
  );
}
