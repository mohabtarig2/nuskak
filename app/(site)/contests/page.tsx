import Link from "next/link";
import { Trophy } from "lucide-react";
import { siteBase } from "@/lib/articles-store";
import { contestState, shortName } from "@/lib/contests";
import { db } from "@/lib/db";
import { memo, PUBLIC_TTL } from "@/lib/memo";
import { dateOnly } from "@/lib/format";

export const dynamic = "force-dynamic";
const title = "مسابقات العمرة المجانية", description = "شارك مجاناً في مسابقات زائرون: جاوب على أسئلة سهلة عن العمرة، وادخل القرعة على تأشيرة عمرة هدية.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/contests` }, openGraph: { title, description, url: `${siteBase()}/contests`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

const HOW = [
  { t: "ادخل بحسابك", d: "بحساب Gmail أو بإيميلك، في أقل من دقيقة." },
  { t: "جاوب على الأسئلة", d: "أسئلة بسيطة عن العمرة، والإجابات الكاملة تدخل القرعة." },
  { t: "ادعُ أهلك", d: "رابطك الخاص ترسله في الواتساب، وتشوف منو سجّل منه." },
];

export default async function Contests() {
  const { rows, winners } = await memo("contests:list", PUBLIC_TTL, async () => {
    const rows = await db.contest.findMany({ where: { published: true }, orderBy: { createdAt: "desc" }, take: 30, include: { _count: { select: { entries: true } } } });
    const winners = await db.contestEntry.findMany({ where: { id: { in: rows.map((c) => c.winnerId).filter((x): x is string => !!x) } } });
    return { rows, winners };
  });
  const list = rows.map((c) => ({ c, st: contestState(c, c._count.entries), w: winners.find((x) => x.id === c.winnerId) }));
  const open = list.filter((x) => x.st === "open"), past = list.filter((x) => x.st !== "open");
  return (
    <>
      <section className="zs-phead"><div className="zs-wrap narrow">
        <h1>المسابقات</h1>
        <p>جاوب على أسئلة بسيطة عن العمرة وادخل القرعة. المشاركة مجانية دائماً.</p>
      </div></section>
      <section className="zs-sec"><div className="zs-wrap narrow">
        {open.length ? (
          <div className="zs-ct-open">
            {open.map(({ c }) => (
              <Link key={c.id} href={`/contests/${encodeURIComponent(c.slug)}`} className="zs-ct-hero">
                <Trophy size={40} aria-hidden />
                <div>
                  <span className="zs-ct-live"><i aria-hidden /> مفتوحة{c.endsAt ? ` لحدي ${dateOnly(c.endsAt)}` : " الآن"}</span>
                  <h2>{c.title}</h2>
                  {c.prize ? <p>الجائزة: <b>{c.prize}</b></p> : null}
                </div>
                <span className="zs-btn gold">شارك مجاناً</span>
              </Link>
            ))}
          </div>
        ) : (
          <div className="zs-ct-empty">
            <Trophy size={36} aria-hidden />
            <h2>ما في مسابقة مفتوحة هسي</h2>
            <p>أول ما تفتح مسابقة جديدة بتلقاها هنا، وفي الصفحة الرئيسية. لحدي داك، جهّز لعمرتك بالأدوات المجانية.</p>
            <div className="zs-ct-empty-acts"><Link href="/tools" className="zs-btn gold">أدوات المعتمر</Link><Link href="/umrah" className="zs-btn ghost">دليل العمرة</Link></div>
          </div>
        )}

        <h2 className="zs-ct-sub">كيف تشارك؟</h2>
        <ol className="zs-ct-how">{HOW.map((h) => <li key={h.t}><b>{h.t}</b><span>{h.d}</span></li>)}</ol>

        {past.length ? (
          <>
            <h2 className="zs-ct-sub">مسابقات سابقة</h2>
            <div className="zs-ct-list">
              {past.map(({ c, st, w }) => (
                <Link key={c.id} href={`/contests/${encodeURIComponent(c.slug)}`} className="zs-ct-card ended">
                  <Trophy size={22} aria-hidden />
                  <div><b>{c.title}</b>
                    <span className="zs-ct-state">{w ? `انتهت، والفائز: ${shortName(w)}` : st === "paused" ? "موقوفة مؤقتاً" : st === "full" ? "اكتمل العدد" : "انتهت"}</span>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : null}
      </div></section>
    </>
  );
}
