import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { siteBase } from "@/lib/articles-store";
import { publicTrips } from "@/lib/trips-store";
import { TripCards } from "@/components/site/trip-cards";
import { ApplyBand } from "@/components/site/apply-band";

export const dynamic = "force-dynamic";
const title = "عروض وأفواج العمرة", description = "أفواج عمرة بمواعيد وأسعار معلنة، وعدد المقاعد الباقية في كل فوج.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/offers` }, openGraph: { title, description, url: `${siteBase()}/offers`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default async function OffersPage() {
  const u = await currentUser();
  const trips = await publicTrips(u);
  const dated = trips.filter((t) => t.departAt), any = trips.filter((t) => !t.departAt);
  return (
    <>
      <header className="zs-hero"><div className="zs-wrap">
        <h1>انضم لفوج، وسافر مع جماعة</h1>
        <p>الموعد والسعر والبيشملو مكتوبين قدامك، وعدد المقاعد الباقية في كل فوج.</p>
        {u?.role === "ADMIN" ? <div className="zs-row"><Link className="zs-btn gold" href="/admin/trips/new">أضف فوج أو عرض</Link><Link className="zs-btn line" href="/admin/trips">إدارة الأفواج</Link></div> : null}
      </div></header>
      {dated.length ? <section className="zs-sec"><div className="zs-wrap"><h2>الأفواج الجاية</h2><TripCards items={dated} /></div></section> : null}
      {any.length ? <section className={`zs-sec${dated.length ? " alt" : ""}`}><div className="zs-wrap"><h2>عروض بدون موعد ثابت</h2><TripCards items={any} /></div></section> : null}
      {!trips.length ? <div className="zs-sec"><div className="zs-wrap"><p className="zs-none">ما في أفواج معلنة حالياً. تقدر تقدّم على التأشيرة براك، أو تجهّز نفسك من <Link href="/umrah">دليل العمرة</Link>.</p></div></div> : null}
      <ApplyBand />
    </>
  );
}
