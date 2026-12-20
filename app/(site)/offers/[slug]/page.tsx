import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Check, X } from "lucide-react";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { siteBase } from "@/lib/articles-store";
import { getLanding } from "@/lib/landing-store";
import { canSee, takenSeats, tripView } from "@/lib/trips-store";
import { listLines, nights, nightsText, tripDay } from "@/lib/trips";
import { ArticleBody } from "@/components/article-body";
import { CopyButton, ShareWa } from "@/components/site/copy";
import { seatsLine } from "@/components/site/trip-cards";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };

/** المسودة يراها المشرف فقط، وفوج الوكالات يراه حساب وكالة فقط */
const load = cache(async (raw: string) => {
  let slug = raw;
  try { slug = decodeURIComponent(raw); } catch {}
  const [t, u, landing] = await Promise.all([db.trip.findUnique({ where: { slug } }), currentUser(), getLanding()]);
  const admin = u?.role === "ADMIN";
  if (!t || (!admin && (!t.published || !canSee(t, u)))) return null;
  return { ...tripView(t, (await takenSeats([t.id]))(t.id), u), admin, whatsapp: landing.whatsapp, url: `${siteBase()}/offers/${encodeURIComponent(t.slug)}` };
});

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const t = await load((await params).slug);
  if (!t) return { title: "الفوج غير موجود" };
  const description = t.excerpt || t.when;
  return { title: t.title, description, alternates: { canonical: t.url }, robots: t.published && t.audience !== "AGENCIES" ? undefined : { index: false }, openGraph: { title: t.title, description, url: t.url, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

const Text = ({ s }: { s: string }) => <p style={{ whiteSpace: "pre-line" }}>{s}</p>;

export default async function TripPage({ params }: P) {
  const t = await load((await params).slug);
  if (!t) notFound();
  const n = nights(t), inc = listLines(t.includes), exc = listLines(t.excludes), open = t.state === "open";
  const facts = [
    ["الموعد", t.when || "على راحتك"], ["المدة", n ? nightsText(n) : ""], ["السفر من", t.fromCity], ["وسيلة السفر", t.transport],
    ["آخر يوم للحجز", t.closeAt ? tripDay(t.closeAt) : ""], ["العربون", t.deposit ? `${t.deposit} للشخص` : ""],
  ].filter(([, v]) => v);
  const ask = `السلام عليكم، ${open ? "عايز أحجز في" : "عايز أسأل عن"}: ${t.title}${t.when ? `\n${t.when}` : ""}${open ? "\nعدد الأشخاص: " : ""}\n${t.url}`;
  return (
    <article>
      <header className="zs-hero"><div className="zs-wrap">
        <p className="zs-crumb"><Link href="/offers">العروض والأفواج</Link></p>
        <h1>{t.title}</h1>
        {t.excerpt ? <p>{t.excerpt}</p> : null}
        {t.admin ? <div className="zs-row"><Link className="zs-btn line sm" href={`/admin/trips/${t.id}`}>عدّل الفوج</Link>{t.published ? null : <span className="zs-when">مسودة: ما ظاهرة للناس</span>}</div> : null}
      </div></header>
      <div className="zs-sec"><div className="zs-wrap zs-trip-page">
        <aside className="zs-book" aria-label="السعر والحجز">
          <div className="zs-book-price"><b>{t.price}</b>{t.oldPrice ? <s>{t.oldPrice}</s> : null}<small>{t.wholesale ? "سعر الوكالات للمقعد" : "للشخص"}</small></div>
          <p className="zs-seats">{seatsLine(t)}</p>
          <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {t.whatsapp ? <a className="zs-btn gold" href={`https://wa.me/${t.whatsapp}?text=${encodeURIComponent(ask)}`} target="_blank" rel="noopener">{open ? "احجز على واتساب" : "اسأل عن الفوج الجاي"}</a> : null}
          {t.hasAgencyPrice ? <p className="zs-dua-note">وكالة سفر؟ <Link href="/login">ادخل بحسابك</Link> يظهر ليك سعر الوكالات.</p> : null}
        </aside>
        <div className="zs-trip-main">
          {inc.length ? <section><h2>شامل</h2><ul className="zs-ticks">{inc.map((l, i) => <li key={i}><Check size={20} aria-hidden /> {l}</li>)}</ul></section> : null}
          {exc.length ? <section><h2>غير شامل</h2><ul className="zs-ticks no">{exc.map((l, i) => <li key={i}><X size={20} aria-hidden /> {l}</li>)}</ul></section> : null}
          {t.hotels ? <section><h2>السكن</h2><Text s={t.hotels} /></section> : null}
          {t.body ? <section><h2>البرنامج</h2><ArticleBody text={t.body} /></section> : null}
          {t.cancelPolicy || t.minSize ? <section><h2>قبل ما تحجز</h2>{t.minSize ? <p>أقل عدد عشان يطلع الفوج: {t.minSize}.</p> : null}{t.cancelPolicy ? <Text s={t.cancelPolicy} /> : null}</section> : null}
          {t.published ? <div className="zs-share"><span>بتعرف زول ممكن يسافر معاك؟</span><ShareWa label="أرسله في واتساب" text={`${t.title}${t.when ? `\n${t.when}` : ""}\n${t.url}`} /><CopyButton label="انسخ الرابط" text={t.url} /></div> : null}
        </div>
      </div></div>
    </article>
  );
}
