import Link from "next/link";
import { Trophy } from "lucide-react";
import { siteBase } from "@/lib/articles-store";
import { contestState, shortName } from "@/lib/contests";
import { db } from "@/lib/db";
import { dateOnly } from "@/lib/format";

export const dynamic = "force-dynamic";
const title = "مسابقات زائرون", description = "شارك مجاناً في مسابقات زائرون، وجاوب على أسئلة عن العمرة، وممكن تكسب عمرة.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/contests` }, openGraph: { title, description, url: `${siteBase()}/contests`, locale: "ar", images: [`${siteBase()}/logo.png`] } };

export default async function Contests() {
  const rows = await db.contest.findMany({ where: { published: true }, orderBy: { createdAt: "desc" }, take: 30, include: { _count: { select: { entries: true } } } });
  const winners = await db.contestEntry.findMany({ where: { id: { in: rows.map((c) => c.winnerId).filter((x): x is string => !!x) } } });
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">المسابقات</h1>
      <p className="zs-gift-lead">شارك مجاناً، جاوب على أسئلة بسيطة عن العمرة، وادخل القرعة.</p>
      {rows.length ? <div className="zs-ct-list">{rows.map((c) => {
        const st = contestState(c, c._count.entries), open = st === "open", w = winners.find((x) => x.id === c.winnerId);
        return (
          <Link key={c.id} href={`/contests/${encodeURIComponent(c.slug)}`} className={`zs-ct-card${open ? "" : " ended"}`}>
            <Trophy size={26} aria-hidden />
            <div><b>{c.title}</b>
              {c.prize ? <span>الجائزة: {c.prize}</span> : null}
              <span className="zs-ct-state">{open ? (c.endsAt ? `مفتوحة لحدي ${dateOnly(c.endsAt)}` : "مفتوحة الآن") : w ? `انتهت، والفائز: ${shortName(w)}` : st === "paused" ? "موقوفة مؤقتاً" : st === "full" ? "اكتمل العدد" : "انتهت"}</span>
            </div>
          </Link>
        );
      })}</div> : <p className="zs-tool-box">ما في مسابقة مفتوحة الآن. ارجع لينا قريب إن شاء الله.</p>}
    </div></section>
  );
}
