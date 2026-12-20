import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { currentUser } from "@/lib/auth";
import { arDigits, categoryLabel, imagesIn, minutes, ogImage } from "@/lib/articles";
import { articleBySlug, publicArticles, siteBase } from "@/lib/articles-store";
import { landingPrice } from "@/lib/landing-store";
import { NO_PRICE, PRICE } from "@/lib/landing";
import { ArticleBody } from "@/components/article-body";
import { ArticleCards } from "@/components/site/blog-list";
import { ApplyBand } from "@/components/site/apply-band";
import { CopyButton, ShareWa } from "@/components/site/copy";
import { Cover } from "@/components/site/cover";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

/** المسودة يراها المشرف فقط. {السعر} يتبدّل بالسعر الساري */
const load = cache(async (raw: string) => {
  let slug = raw;
  try { slug = decodeURIComponent(raw); } catch {}
  const [a, u, price] = await Promise.all([articleBySlug(slug), currentUser(), landingPrice()]);
  const admin = u?.role === "ADMIN";
  if (!a || (!a.published && !admin)) return null;
  const first = a.cover || imagesIn(a.body)[0]?.url;
  const fill = (s: string) => s.split(PRICE).join(price || NO_PRICE);
  return { ...a, title: fill(a.title), excerpt: fill(a.excerpt), body: fill(a.body), admin, share: first ? { url: siteBase() + ogImage(first), width: 1200, height: 630, alt: a.coverAlt || imagesIn(a.body)[0]?.alt || a.title } : null, url: `${siteBase()}/blog/${encodeURIComponent(a.slug)}` };
});

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const a = await load((await params).slug);
  if (!a) return { title: "المقال غير موجود" };
  return { title: a.title, description: a.excerpt, alternates: { canonical: a.url }, robots: a.published ? undefined : { index: false }, openGraph: { type: "article", title: a.title, description: a.excerpt, url: a.url, locale: "ar", images: [a.share ?? `${siteBase()}/img/og.jpg`] }, twitter: a.share ? { card: "summary_large_image" } : undefined };
}

const day = (d: Date) => new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Riyadh" }).format(d);

export default async function ArticlePage({ params }: P) {
  const a = await load((await params).slug);
  if (!a) notFound();
  const all = (await publicArticles()).filter((x) => x.slug !== a.slug);
  const more = [...all.filter((x) => x.category === a.category), ...all.filter((x) => x.category !== a.category)].slice(0, 3)
    .map(({ slug, title, excerpt, category, cover, coverAlt, body }) => ({ slug, title, excerpt, category, cover, coverAlt, mins: `${arDigits(minutes(body))} دقيقة قراءة` }));
  const ld = { "@context": "https://schema.org", "@type": "Article", headline: a.title, description: a.excerpt, inLanguage: "ar", mainEntityOfPage: a.url, image: [...new Set([a.cover, ...imagesIn(a.body).map((i) => i.url)].filter(Boolean))].map((x) => siteBase() + x), datePublished: a.publishedAt?.toISOString(), dateModified: a.updatedAt.toISOString(), publisher: { "@type": "Organization", name: "زائرون", logo: { "@type": "ImageObject", url: `${siteBase()}/logo.png` } } };
  return (
    <>
      {a.published ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} /> : null}
      <article>
        <header className="zs-hero zs-art-head"><div className="zs-wrap">
          <div>
            <p className="zs-crumb"><Link href="/blog">المقالات</Link> · {categoryLabel(a.category)}</p>
            <h1>{a.title}</h1>
            <p>{a.excerpt}</p>
            <p className="zs-when">{a.published ? `آخر تحديث ${day(a.updatedAt)}` : "مسودة: ما ظاهرة للناس"} · {arDigits(minutes(a.body))} دقيقة قراءة</p>
            {a.admin ? <div className="zs-row"><Link className="zs-btn line sm" href={`/admin/articles/${a.id}`}>عدّل المقال</Link></div> : null}
          </div>
          <Cover category={a.category} src={a.cover} alt={a.coverAlt} first />
        </div></header>
        <div className="zs-sec"><div className="zs-wrap narrow">
          <ArticleBody text={a.body} />
          {a.published ? <div className="zs-share"><span>المقال بيفيد غيرك؟</span><ShareWa label="أرسله في واتساب" text={`${a.title}\n${a.url}`} /><CopyButton label="انسخ الرابط" text={a.url} /></div> : null}
        </div></div>
      </article>
      {more.length ? <section className="zs-sec alt"><div className="zs-wrap"><h2>اقرا كمان</h2><ArticleCards items={more} /></div></section> : null}
      <ApplyBand />
    </>
  );
}
