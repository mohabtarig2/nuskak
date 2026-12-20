import { siteBase } from "@/lib/articles-store";
import { MyUmrah } from "@/components/site/my-umrah";

export const dynamic = "force-dynamic";
const title = "رحلتي في العمرة: خطوة بخطوة", description = "خطوات العمرة بالترتيب، علّم على كل خطوة تخلّصها، ولما تكمّل أرسل كرت «تقبّل الله» لأهلك.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/my-umrah` }, openGraph: { title, description, url: `${siteBase()}/my-umrah`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default function MyUmrahPage() {
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">رحلتي في العمرة</h1>
      <p className="zs-gift-lead">خطوات العمرة بالترتيب. علّم على كل خطوة لما تخلّصها، والطواف والسعي بيتعلّموا براهم لما تكمّل السبعة في العدّاد.</p>
      <MyUmrah base={siteBase()} />
    </div></section>
  );
}
