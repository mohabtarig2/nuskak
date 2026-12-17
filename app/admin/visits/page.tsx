import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateOnly } from "@/lib/format";
import { pageLabel } from "@/lib/hits";
import { today } from "@/lib/trips";
import { PageHead } from "@/components/shell";
import { Empty } from "@/components/ui";

export const metadata = { title: "الزيارات" };
const RANGES = [["1", "اليوم"], ["7", "آخر 7 أيام"], ["30", "آخر 30 يوم"], ["all", "من البداية"]] as const;

export default async function Visits({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin();
  const q = (await searchParams).r, r = RANGES.find(([k]) => k === q)?.[0] ?? "7";
  const from = r === "all" ? new Date(0) : new Date(+today() - (Number(r) - 1) * 864e5);
  const [[sum], pages, days, first, trips, posts] = await Promise.all([
    db.$queryRaw<{ people: number; views: number; opened: number; used: number; tawaf: number; sai: number }[]>`
      SELECT count(DISTINCT "visitor")::int AS people, coalesce(sum("n") FILTER (WHERE "page" NOT LIKE '#%'), 0)::int AS views,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '/counter')::int AS opened, count(DISTINCT "visitor") FILTER (WHERE "page" = '#tap')::int AS used,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#tawaf')::int AS tawaf, count(DISTINCT "visitor") FILTER (WHERE "page" = '#sai')::int AS sai
      FROM "SiteHit" WHERE "day" >= ${from}::date`,
    db.$queryRaw<{ page: string; people: number; views: number }[]>`
      SELECT "page", count(DISTINCT "visitor")::int AS people, sum("n")::int AS views FROM "SiteHit" WHERE "day" >= ${from}::date AND "page" NOT LIKE '#%' GROUP BY "page" ORDER BY people DESC, views DESC LIMIT 50`,
    db.$queryRaw<{ day: Date; people: number; views: number; used: number }[]>`
      SELECT "day", count(DISTINCT "visitor")::int AS people, coalesce(sum("n") FILTER (WHERE "page" NOT LIKE '#%'), 0)::int AS views, count(DISTINCT "visitor") FILTER (WHERE "page" = '#tap')::int AS used
      FROM "SiteHit" WHERE "day" >= ${from}::date GROUP BY "day" ORDER BY "day" DESC LIMIT 60`,
    db.siteHit.findFirst({ orderBy: { day: "asc" }, select: { day: true } }),
    db.trip.findMany({ select: { slug: true, title: true } }),
    db.article.findMany({ select: { slug: true, title: true } }),
  ]);
  const names = new Map<string, string>([...trips.map((t) => [`/offers/${t.slug}`, `عرض: ${t.title}`] as const), ...posts.map((a) => [`/blog/${a.slug}`, `مقال: ${a.title}`] as const)]);
  const stats = [
    { k: "زوار الموقع", v: sum.people, s: `فتحوا ${sum.views} صفحة`, dark: true },
    { k: "فتحوا العدّاد", v: sum.opened, s: "دخلوا صفحته" },
    { k: "استعملوا العدّاد", v: sum.used, s: "ضغطوا شوط واحد على الأقل", dark: true },
    { k: "كمّلوا سبعة أشواط", v: sum.tawaf, s: `في الطواف، و${sum.sai} في السعي` },
  ];
  return (
    <>
      <PageHead title="الزيارات" sub={first ? `العد بدأ ${dateOnly(first.day)}.` : "العد بيبدأ مع أول زائر."} />
      <nav className="row" aria-label="المدة" style={{ gap: 8 }}>{RANGES.map(([k, l]) => <Link key={k} href={`?r=${k}`} aria-current={k === r ? "page" : undefined} className={`nk-btn nk-btn-sm nk-btn-${k === r ? "primary" : "secondary"}`}>{l}</Link>)}</nav>
      <div className="grid g4">{stats.map((s) => <div key={s.k} className={`stat${s.dark ? " dark" : ""}`}><span className="k">{s.k}</span><span className="v">{s.v.toLocaleString("en-US")}</span><span className="s">{s.s}</span></div>)}</div>
      <section className="card">
        <h2>الصفحات</h2>
        {pages.length ? <div className="tbl-wrap"><table className="tbl"><thead><tr><th>الصفحة</th><th>الزوار</th><th>مرات الفتح</th></tr></thead>
          <tbody>{pages.map((p) => <tr key={p.page}><td><a href={p.page} target="_blank" rel="noreferrer">{names.get(p.page) ?? pageLabel(p.page)}</a></td><td className="num">{p.people}</td><td className="num">{p.views}</td></tr>)}</tbody></table></div> : <Empty>ما في زيارات في المدة دي.</Empty>}
      </section>
      {days.length > 1 ? <section className="card">
        <h2>يوم بيوم</h2>
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>اليوم</th><th>الزوار</th><th>مرات الفتح</th><th>استعملوا العدّاد</th></tr></thead>
          <tbody>{days.map((d) => <tr key={+d.day}><td>{dateOnly(d.day)}</td><td className="num">{d.people}</td><td className="num">{d.views}</td><td className="num">{d.used}</td></tr>)}</tbody></table></div>
      </section> : null}
      <p className="caption">الزائر هنا جهاز: زول دخل من الجوال والكمبيوتر بيتحسب اتنين. زياراتك وانت داخل كمشرف ما محسوبة، وما بنحفظ أي بيانات شخصية عن الزوار.</p>
    </>
  );
}
