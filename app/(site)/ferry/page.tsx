import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { siteBase } from "@/lib/articles-store";
import { audienceOf, calendarData } from "@/lib/ferry-store";
import { FerryCalendar } from "@/components/ferry/calendar";

export const dynamic = "force-dynamic";
const title = "تذاكر البواخر سواكن جدة", description = "جدول العبّارات بين سواكن وجدة: ابحث بالعبّارة والتاريخ، واحجز تذكرتك أونلاين وتستلمها PDF.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/ferry` }, openGraph: { title, description, url: `${siteBase()}/ferry`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default async function FerryPage() {
  const u = await currentUser();
  const { ships, sailings, curs } = await calendarData(audienceOf(u));
  const customer = !!u?.account && u.account.kind !== "SUPPLIER";
  return (
    <>
      <header className="zs-hero"><div className="zs-wrap">
        <h1>تذكرة الباخرة لجدة، من جوالك</h1>
        <p>اختار العبّارة واليوم من الجدول، أضف الركاب وجوازاتهم، وتستلم التذكرة PDF.{u ? "" : " ادخل بإيميلك أو جيميل واحجز في دقايق."}</p>
        {u?.role === "ADMIN" ? <div className="zs-row"><Link className="zs-btn gold" href="/admin/ferry/sailings">إدارة الرحلات</Link><Link className="zs-btn line" href="/admin/ferry/prices">الأسعار</Link></div> : null}
      </div></header>
      <section className="zs-sec"><div className="zs-wrap">
        {sailings.length
          ? <FerryCalendar sailings={sailings} ships={ships} curs={curs} bookBase="/portal/ferry/book/" loginFirst={!u} noBook={!!u && !customer} />
          : <p className="zs-none">ما في رحلات معلنة هسي. شوف <Link href="/blog/umrah-by-sea-from-suakin">دليل السفر بالباخرة</Link>.</p>}
        <p className="caption" style={{ marginTop: 16 }}>المواعيد ممكن تتغير بسبب الطقس أو ظروف التشغيل. <Link href="/blog/umrah-by-sea-from-suakin">تجهّز للسفر بالبحر كيف؟</Link></p>
      </div></section>
    </>
  );
}
