import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateOnly } from "@/lib/format";
import { pageLabel } from "@/lib/hits";
import { today } from "@/lib/trips";
import { PageHead } from "@/components/shell";
import { Empty } from "@/components/ui";
import { SourceIcon } from "@/components/source-icon";
import { SourceLinks } from "@/components/source-links";
import { siteBase } from "@/lib/articles-store";
import { sourceName } from "@/lib/sources";
import { CircleCheck, Eye, HandHeart, ListChecks, NotebookPen, MapPin, ShieldCheck, Wrench, FileText, Gift, MousePointerClick, Smartphone, UserPlus, Users } from "lucide-react";

export const metadata = { title: "الزيارات" };
const RANGES = [["1", "اليوم"], ["7", "آخر 7 أيام"], ["30", "آخر 30 يوم"], ["all", "من البداية"]] as const;

export default async function Visits({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireAdmin();
  const q = (await searchParams).r, r = RANGES.find(([k]) => k === q)?.[0] ?? "7";
  const from = r === "all" ? new Date(0) : new Date(+today() - (Number(r) - 1) * 864e5);
  const [[sum], pages, days, first, trips, posts, srcs, lands, accs, gifts, reqs, srcFirst] = await Promise.all([
    db.$queryRaw<{ people: number; views: number; opened: number; used: number; tawaf: number; sai: number; card: number; cardIn: number; pass: number; miqat: number; tools: number; done: number; mabrook: number; prayed: number }[]>`
      SELECT count(DISTINCT "visitor")::int AS people, coalesce(sum("n") FILTER (WHERE "page" NOT LIKE '#%'), 0)::int AS views,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '/counter')::int AS opened, count(DISTINCT "visitor") FILTER (WHERE "page" = '#tap')::int AS used,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#tawaf')::int AS tawaf, count(DISTINCT "visitor") FILTER (WHERE "page" = '#sai')::int AS sai,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#card')::int AS card, count(DISTINCT "visitor") FILTER (WHERE "page" = '#card-in')::int AS "cardIn",
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#pass')::int AS pass, count(DISTINCT "visitor") FILTER (WHERE "page" = '#miqat')::int AS miqat,
        count(DISTINCT "visitor") FILTER (WHERE "page" IN ('/tools', '/dua-card', '/passport-check', '/miqat', '/my-umrah', '/wasaya'))::int AS tools,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#umrah-done')::int AS done, count(DISTINCT "visitor") FILTER (WHERE "page" = '#mabrook-in')::int AS mabrook,
        count(DISTINCT "visitor") FILTER (WHERE "page" = '#wasaya')::int AS prayed
      FROM "SiteHit" WHERE "day" >= ${from}::date`,
    db.$queryRaw<{ page: string; people: number; views: number }[]>`
      SELECT "page", count(DISTINCT "visitor")::int AS people, sum("n")::int AS views FROM "SiteHit" WHERE "day" >= ${from}::date AND "page" NOT LIKE '#%' GROUP BY "page" ORDER BY people DESC, views DESC LIMIT 50`,
    db.$queryRaw<{ day: Date; people: number; views: number; used: number }[]>`
      SELECT "day", count(DISTINCT "visitor")::int AS people, coalesce(sum("n") FILTER (WHERE "page" NOT LIKE '#%'), 0)::int AS views, count(DISTINCT "visitor") FILTER (WHERE "page" = '#tap')::int AS used
      FROM "SiteHit" WHERE "day" >= ${from}::date GROUP BY "day" ORDER BY "day" DESC LIMIT 60`,
    db.siteHit.findFirst({ orderBy: { day: "asc" }, select: { day: true } }),
    db.trip.findMany({ select: { slug: true, title: true } }),
    db.article.findMany({ select: { slug: true, title: true } }),
    db.$queryRaw<{ source: string; people: number; visits: number }[]>`
      SELECT "source", count(DISTINCT "visitor")::int AS people, sum("n")::int AS visits FROM "SiteVisit" WHERE "day" >= ${from}::date GROUP BY "source"`,
    db.$queryRaw<{ source: string; landing: string; v: number }[]>`
      SELECT "source", "landing", sum("n")::int AS v FROM "SiteVisit" WHERE "day" >= ${from}::date GROUP BY "source", "landing" ORDER BY "source", v DESC`,
    db.$queryRaw<{ source: string; n: number }[]>`
      SELECT "source", count(*)::int AS n FROM "Account" WHERE "kind" = 'PILGRIM' AND "source" IS NOT NULL AND "createdAt" >= ${from} GROUP BY "source"`,
    db.$queryRaw<{ source: string; n: number }[]>`
      SELECT a."source", count(*)::int AS n FROM "Gift" g JOIN "Account" a ON a."id" = g."buyerId" WHERE a."source" IS NOT NULL AND g."paidAt" >= ${from} GROUP BY a."source"`,
    db.$queryRaw<{ source: string; n: number }[]>`
      SELECT a."source", count(*)::int AS n FROM "VisaRequest" r JOIN "Account" a ON a."id" = r."accountId" WHERE a."source" IS NOT NULL AND r."submittedAt" >= ${from} GROUP BY a."source"`,
    db.siteVisit.findFirst({ orderBy: { day: "asc" }, select: { day: true } }),
  ]);
  // المصادر: الزوار ومن عمل حساب أو إهداء أو طلب
  const by = (l: { source: string; n: number }[]) => new Map(l.map((x) => [x.source, x.n]));
  const accN = by(accs), giftN = by(gifts), reqN = by(reqs), visit = new Map(srcs.map((x) => [x.source, x]));
  const topLand = new Map<string, string>();
  for (const l of lands) if (!topLand.has(l.source)) topLand.set(l.source, l.landing);
  const rows = [...new Set([...visit.keys(), ...accN.keys(), ...giftN.keys(), ...reqN.keys()])]
    .map((k) => ({ k, people: visit.get(k)?.people ?? 0, visits: visit.get(k)?.visits ?? 0, acc: accN.get(k) ?? 0, gift: giftN.get(k) ?? 0, req: reqN.get(k) ?? 0 }))
    .sort((a, b) => b.people - a.people || b.gift - a.gift || b.acc - a.acc);
  const maxP = Math.max(1, ...rows.map((r) => r.people)), allP = rows.reduce((t, r) => t + r.people, 0);
  const tot = { acc: rows.reduce((t, r) => t + r.acc, 0), gift: rows.reduce((t, r) => t + r.gift, 0), req: rows.reduce((t, r) => t + r.req, 0) };
  const names = new Map<string, string>([...trips.map((t) => [`/offers/${t.slug}`, `عرض: ${t.title}`] as const), ...posts.map((a) => [`/blog/${a.slug}`, `مقال: ${a.title}`] as const)]);
  const stats = [
    { k: "زوار الموقع", I: Users, v: sum.people, s: `فتحوا ${sum.views} صفحة`, dark: true },
    { k: "فتحوا العدّاد", I: Smartphone, v: sum.opened, s: "دخلوا صفحته" },
    { k: "استعملوا العدّاد", I: MousePointerClick, v: sum.used, s: "ضغطوا شوط واحد على الأقل", dark: true },
    { k: "كمّلوا سبعة أشواط", I: CircleCheck, v: sum.tawaf, s: `في الطواف، و${sum.sai} في السعي` },
  ];
  const tools = [
    { k: "فتحوا الأدوات الجديدة", I: Wrench, v: sum.tools, s: "الرحلة والدفتر والكرت والجواز والميقات", dark: true },
    { k: "عملوا كرت «أدعو لي»", I: HandHeart, v: sum.card, s: `و${sum.cardIn} فتحوا كرت وصلهم` },
    { k: "فحصوا جوازهم", I: ShieldCheck, v: sum.pass, s: "عرفوا إذا صالح للعمرة", dark: true },
    { k: "عرفوا ميقاتهم", I: MapPin, v: sum.miqat, s: "من «ميقاتك وين؟»" },
    { k: "كمّلوا رحلة العمرة", I: ListChecks, v: sum.done, s: `و${sum.mabrook} فتحوا كرت تهنئة وصلهم`, dark: true },
    { k: "دعوا لناس في دفتر الوصايا", I: NotebookPen, v: sum.prayed, s: "علّموا إنهم دعوا لزول" },
  ];
  const results = [
    { k: "حسابات جديدة", I: UserPlus, v: tot.acc, s: "معتمرين عرفنا جوا من وين" },
    { k: "إهداءات مدفوعة", I: Gift, v: tot.gift, s: "دفعوا في المدة دي", dark: true },
    { k: "طلبات تأشيرة", I: FileText, v: tot.req, s: "اتقدّمت في المدة دي" },
  ];
  return (
    <>
      <PageHead title="الزيارات" sub={first ? `العد بدأ ${dateOnly(first.day)}.` : "العد بيبدأ مع أول زائر."} />
      <nav className="row" aria-label="المدة" style={{ gap: 8 }}>{RANGES.map(([k, l]) => <Link key={k} href={`?r=${k}`} aria-current={k === r ? "page" : undefined} className={`nk-btn nk-btn-sm nk-btn-${k === r ? "primary" : "secondary"}`}>{l}</Link>)}</nav>
      <div className="grid g4">{stats.map((s) => <div key={s.k} className={`stat${s.dark ? " dark" : ""}`}><span className="k stat-ico"><s.I size={17} aria-hidden />{s.k}</span><span className="v">{s.v.toLocaleString("en-US")}</span><span className="s">{s.s}</span></div>)}</div>
      <section className="card">
        <h2>أدوات المعتمر</h2>
        <div className="grid g4">{tools.map((s) => <div key={s.k} className={`stat${s.dark ? " dark" : ""}`}><span className="k stat-ico"><s.I size={17} aria-hidden />{s.k}</span><span className="v">{s.v.toLocaleString("en-US")}</span><span className="s">{s.s}</span></div>)}</div>
      </section>
      <section className="card">
        <h2>جوا من وين؟</h2>
        {rows.length ? <>
          <div className="grid g3">{results.map((s) => <div key={s.k} className={`stat${s.dark ? " dark" : ""}`}><span className="k stat-ico"><s.I size={17} aria-hidden />{s.k}</span><span className="v">{s.v.toLocaleString("en-US")}</span><span className="s">{s.s}</span></div>)}</div>
          <div className="tbl-wrap"><table className="tbl"><thead><tr><th>المصدر</th><th>الزوار</th><th>مرات الدخول</th><th>دخلوا من</th><th><span className="stat-ico"><UserPlus size={15} aria-hidden />حسابات</span></th><th><span className="stat-ico"><Gift size={15} aria-hidden />إهداءات</span></th><th><span className="stat-ico"><FileText size={15} aria-hidden />طلبات</span></th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.k}>
              <td><span className="src-cell"><SourceIcon k={x.k} />{sourceName(x.k)}</span></td>
              <td className="num">{x.people} <span className="muted">({Math.round((x.people / Math.max(1, allP)) * 100)}%)</span><div className="src-bar"><span style={{ width: `${(x.people / maxP) * 100}%` }} /></div></td>
              <td className="num">{x.visits}</td>
              <td>{topLand.has(x.k) ? names.get(topLand.get(x.k)!) ?? pageLabel(topLand.get(x.k)!) : "—"}</td>
              <td className="num">{x.acc || "—"}</td><td className="num">{x.gift || "—"}</td><td className="num">{x.req || "—"}</td>
            </tr>)}</tbody></table></div>
        </> : <Empty>لسه ما في زيارات عرفنا مصدرها في المدة دي.</Empty>}
        <p className="caption">{srcFirst ? `عد المصادر بدأ ${dateOnly(srcFirst.day)}.` : "عد المصادر بيبدأ مع أول زائر بعد التحديث."} الحسابات والإهداءات والطلبات بتتحسب للمصدر الجاب صاحبها أول مرة، حتى لو رجع بعدين من مكان تاني. أي حساب اتعمل قبل التحديث ما بيظهر هنا.</p>
      </section>
      <section className="card">
        <h2><span className="stat-ico"><Eye size={19} aria-hidden />روابط التتبّع</span></h2>
        <p className="muted">انسخ رابط كل منصة وختّه في البوست أو البايو. واتساب وتيك توك وإنستغرام كتير ما بيقولوا للموقع الزائر جا منهم، فبالرابط دا بنعرف صاح. وتقدر تعمل رابط لأي مكان بنفسك: زيد في آخره <code dir="ltr">?src=</code> واسم بالإنجليزي، مثلاً <code dir="ltr">?src=wa-group</code> لقروب واتساب.</p>
        <SourceLinks base={siteBase()} />
      </section>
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
