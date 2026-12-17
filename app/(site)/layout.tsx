import Link from "next/link";
import { Amiri } from "next/font/google";
import { currentUser, homeFor } from "@/lib/auth";
import { hasTrips } from "@/lib/trips-store";
import { Mark } from "@/components/ui";
import { SiteNav } from "@/components/site/site-nav";
import "./site.css";

const naskh = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--f-naskh", display: "swap" });

/** صفحات الموقع العامة: المقالات ودليل العمرة والأدعية */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  const offers = await hasTrips(u);
  return (
    <div className={`zs ${naskh.variable}`}>
      <a className="zs-skip" href="#main">تخطَّ إلى المحتوى</a>
      <header className="zs-top"><div className="zs-wrap">
        <Link href="/" className="zs-brand"><Mark size={26} /> زائرون</Link>
        <SiteNav offers={offers} />
        <Link href={u ? homeFor(u) : "/login"} className="zs-btn gold sm">{u ? "حسابي" : "تسجيل الدخول"}</Link>
      </div></header>
      <main id="main">{children}</main>
      <footer className="zs-foot"><div className="zs-wrap">
        <Link href="/" className="zs-brand"><Mark size={22} /> زائرون</Link>
        <nav aria-label="روابط أسفل الصفحة">{offers ? <Link href="/offers">العروض</Link> : null}<Link href="/umrah">دليل العمرة</Link><Link href="/counter">عدّاد الأشواط</Link><Link href="/duas">الأدعية</Link><Link href="/blog">المقالات</Link></nav>
        <p>زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</p>
      </div></footer>
    </div>
  );
}
