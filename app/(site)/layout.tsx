import Link from "next/link";
import { Amiri } from "next/font/google";
import { currentUser, homeFor } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { hasTrips } from "@/lib/trips-store";
import { db } from "@/lib/db";
import { memo, PUBLIC_TTL } from "@/lib/memo";
import { Mark } from "@/components/ui";
import { SiteNav } from "@/components/site/site-nav";
import "./site.css";

const naskh = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--f-naskh", display: "swap" });

/** صفحات الموقع العامة: المقالات ودليل العمرة والأدعية */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  const [offers, s, contests] = await Promise.all([u ? hasTrips(u) : memo("site:trips", PUBLIC_TTL, () => hasTrips(null)), memo("site:settings", 5_000, getSettings), memo("site:contests", PUBLIC_TTL, () => db.contest.count({ where: { published: true, paused: false, winnerId: null, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } }))]);
  return (
    <div className={`zs ${naskh.variable}`}>
      <a className="zs-skip" href="#main">تخطَّ إلى المحتوى</a>
      <header className="zs-top"><div className="zs-wrap">
        <Link href="/" className="zs-brand"><Mark size={26} /> زائرون</Link>
        <SiteNav offers={offers} contests={contests > 0} />
        {!u && s.giftsOn ? <div className="zs-top-acts"><Link href="/login" className="zs-login">دخول</Link><Link href="/gift" className="zs-btn gold sm">أهدِ عمرة</Link></div>
          : <Link href={u ? homeFor(u) : "/login"} className="zs-btn gold sm">{u ? "حسابي" : "تسجيل الدخول"}</Link>}
      </div></header>
      <main id="main">{children}</main>
      <footer className="zs-foot"><div className="zs-wrap zs-foot-cols">
        <div className="zs-foot-about"><Link href="/" className="zs-brand"><Mark size={22} /> زائرون</Link><p>زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</p></div>
        <nav aria-label="أدوات المعتمر"><h2>أدوات المعتمر</h2><Link href="/my-umrah">رحلتي في العمرة</Link><Link href="/wasaya">دفتر الوصايا</Link><Link href="/counter">عدّاد الأشواط</Link><Link href="/dua-card">كرت «أدعو لي»</Link><Link href="/passport-check">جوازك صالح؟</Link><Link href="/miqat">ميقاتك وين؟</Link></nav>
        <nav aria-label="العمرة"><h2>العمرة</h2><Link href="/umrah">دليل العمرة المتحرك</Link><Link href="/duas">الأدعية</Link><Link href="/blog">المقالات</Link>{offers ? <Link href="/offers">العروض والأفواج</Link> : null}<Link href="/ferry">تذاكر البواخر</Link><Link href="/gift">أهدِ عمرة</Link><Link href="/contests">المسابقات</Link></nav>
        <nav aria-label="حسابك"><h2>حسابك</h2>{u ? <Link href={homeFor(u)}>حسابي</Link> : <><Link href="/login">دخول</Link><Link href="/register">حساب جديد</Link></>}<Link href="/join">انضم كوكالة</Link></nav>
      </div><div className="zs-foot-bot"><div className="zs-wrap"><span dir="ltr">zairoon.com</span><span>© زائرون</span></div></div></footer>
    </div>
  );
}
