import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { arDigits, minutes } from "@/lib/articles";
import { publicArticles, siteBase } from "@/lib/articles-store";
import { BlogList } from "@/components/site/blog-list";
import { ApplyBand } from "@/components/site/apply-band";

export const dynamic = "force-dynamic";
const title = "مقالات العمرة", description = "إجابات واضحة قبل ما تسافر: التأشيرة والمستندات والضامن والتطعيمات والإحرام والمناسك.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/blog` }, openGraph: { title, description, url: `${siteBase()}/blog`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default async function BlogPage() {
  const [rows, u] = await Promise.all([publicArticles(), currentUser()]);
  const items = rows.map(({ slug, title, excerpt, category, cover, coverAlt, body }) => ({ slug, title, excerpt, category, cover, coverAlt, mins: `${arDigits(minutes(body))} دقيقة قراءة` }));
  return (
    <>
      <header className="zs-hero"><div className="zs-wrap">
        <h1>قبل ما تسافر، اقرا هنا</h1>
        <p>إجابات واضحة على الأسئلة البتتكرر: التأشيرة، والضامن، والتطعيمات، والمناسك.</p>
        {u?.role === "ADMIN" ? <div className="zs-row"><Link className="zs-btn gold" href="/admin/articles/new">أضف مقال</Link><Link className="zs-btn line" href="/admin/articles">إدارة المقالات</Link></div> : null}
      </div></header>
      <div className="zs-sec"><div className="zs-wrap">{items.length ? <BlogList items={items} /> : <p className="zs-none">المقالات جاية قريب. لحدي هسه تقدر تشوف <Link href="/umrah">دليل العمرة</Link> و<Link href="/duas">الأدعية</Link>.</p>}</div></div>
      <ApplyBand />
    </>
  );
}
