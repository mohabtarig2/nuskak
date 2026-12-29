import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayLabel, money, STATUS } from "@/lib/ferry";
import { audienceOf, calendarData } from "@/lib/ferry-store";
import { FerryCalendar } from "@/components/ferry/calendar";
import { PageHead } from "@/components/shell";
import { Empty, Flash } from "@/components/ui";

export const metadata = { title: "تذاكر البواخر" };

export default async function PortalFerry({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  const aud = audienceOf(u);
  const [cal, mine] = await Promise.all([
    calendarData(aud),
    db.ferryBooking.findMany({ where: { accountId: u.account.id }, orderBy: { createdAt: "desc" }, take: 50, include: { sailing: { include: { ship: true } }, _count: { select: { passengers: true } } } }),
  ]);
  const now = Date.now() - 864e5;
  const upcoming = mine.filter((b) => b.status !== "CANCELLED" && b.sailing.departAt.getTime() > now);
  return (
    <>
      <PageHead title="تذاكر البواخر" sub={aud === "agency" ? "أسعار الوكلاء. اختار اليوم والعبّارة من الجدول، وأضف الركاب." : "اختار اليوم والعبّارة من الجدول، وأضف الركاب."} />
      <Flash sp={sp} />
      <section className="card">
        {cal.sailings.length ? <FerryCalendar sailings={cal.sailings} ships={cal.ships} curs={cal.curs} bookBase="/portal/ferry/book/" /> : <Empty>ما في رحلات معلنة هسي. ارجع بعدين.</Empty>}
      </section>
      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
          <h2>حجوزاتي</h2>
          {mine.some((b) => b.status !== "CANCELLED") ? <a className="nk-btn nk-btn-secondary nk-btn-sm" href="/portal/ferry/passengers">نزّل كشف ركابي (Excel)</a> : null}
        </div>
        {upcoming.length ? (
          <div className="fr-stats">
            <div><b>{upcoming.length}</b><span>حجز جاي</span></div>
            <div><b>{upcoming.reduce((n, b) => n + b._count.passengers, 0)}</b><span>راكب</span></div>
            <div><b>{upcoming.filter((b) => b.status === "TICKETED").length}</b><span>تذكرة جاهزة</span></div>
            <div><b>{upcoming.filter((b) => b.status === "HELD").length}</b><span>منتظر دفع</span></div>
          </div>
        ) : null}
        {mine.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الحجز</th><th>الرحلة</th><th>الركاب</th><th>المبلغ</th><th>الحالة</th></tr></thead>
            <tbody>{mine.map((b) => (
              <tr key={b.id}>
                <td><Link href={`/portal/ferry/${b.id}`}>{b.code}</Link></td>
                <td>{b.sailing.ship.name} · {b.klass}<div className="caption">{dayLabel(b.sailing.departAt)}</div></td>
                <td>{b._count.passengers}</td>
                <td>{money(Number(b.total), b.currency)}</td>
                <td><span className={`nk-badge nk-badge-${STATUS[b.status].tone}`}><span className="nk-dot" />{STATUS[b.status].label}</span></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما عندك حجوزات بواخر لسه.</Empty>}
      </section>
    </>
  );
}
