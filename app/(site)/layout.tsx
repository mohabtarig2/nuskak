import Link from "next/link";
import { Amiri } from "next/font/google";
import { Mark } from "@/components/ui";
import { SiteNav } from "@/components/site/site-nav";
import "./site.css";

const naskh = Amiri({ subsets: ["arabic"], weight: ["400", "700"], variable: "--f-naskh", display: "swap" });

/** صفحات الموقع العامة: المقالات ودليل العمرة والأدعية */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`zs ${naskh.variable}`}>
      <a className="zs-skip" href="#main">تخطَّ إلى المحتوى</a>
      <header className="zs-top"><div className="zs-wrap">
        <Link href="/" className="zs-brand"><Mark size={26} /> زائرون</Link>
        <SiteNav />
        <Link href="/login" className="zs-btn gold sm">تسجيل الدخول</Link>
      </div></header>
      <main id="main">{children}</main>
      <footer className="zs-foot"><div className="zs-wrap">
        <Link href="/" className="zs-brand"><Mark size={22} /> زائرون</Link>
        <nav aria-label="روابط أسفل الصفحة"><Link href="/umrah">دليل العمرة</Link><Link href="/duas">الأدعية</Link><Link href="/blog">المقالات</Link></nav>
        <p>زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</p>
      </div></footer>
    </div>
  );
}
