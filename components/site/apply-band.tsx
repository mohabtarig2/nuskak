import Link from "next/link";
import { landingPrice } from "@/lib/landing-store";

/** دعوة التقديم في آخر الصفحات العامة، بالسعر الساري */
export async function ApplyBand() {
  const price = await landingPrice();
  return (
    <section className="zs-band"><div className="zs-wrap">
      <div><h2>جاهز لعمرتك؟</h2><p>{price ? <>تأشيرة العمرة بدون خدمات: <b>{price}</b> للشخص بالجواز السوداني.</> : "قدّم طلب التأشيرة من جوالك، وتابعه لحدي ما تصدر."}</p></div>
      <Link href="/register" className="zs-btn gold">قدّم الآن</Link>
    </div></section>
  );
}
