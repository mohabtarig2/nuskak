import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayLabel } from "@/lib/ferry";
import { addSailingsAction, deleteSailingAction, toggleSailingAction } from "@/app/actions/ferry";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "رحلات البواخر" };

export default async function FerrySailings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const since = new Date(Date.now() - 3 * 864e5);
  const [ships, rows] = await Promise.all([
    db.ferryShip.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }] }),
    db.ferrySailing.findMany({ where: { departAt: { gte: since } }, orderBy: [{ departAt: "asc" }], include: { ship: true, _count: { select: { bookings: { where: { status: { not: "CANCELLED" } } } } } }, take: 500 }),
  ]);
  return (
    <>
      <PageHead title="رحلات البواخر" sub="أيام كل عبّارة. الجدول دا هو البيظهر للوكلاء والمعتمرين في التقويم.">
        <Button href="/ferry">شوف التقويم</Button>
      </PageHead>
      <Flash sp={sp} />
      <section className="card stack">
        <h2>أضف رحلات</h2>
        {ships.length ? (
          <form action={addSailingsAction} className="stack-6">
            <div className="grid g3">
              <div className="nk-field"><label className="nk-label" htmlFor="s-ship">العبّارة</label><select id="s-ship" className="nk-input" name="shipId" required>{ships.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-from">من</label><input id="s-from" className="nk-input" name="fromPort" defaultValue="سواكن" /></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-to">إلى</label><input id="s-to" className="nk-input" name="toPort" defaultValue="جدة" /></div>
            </div>
            <div className="nk-field"><label className="nk-label" htmlFor="s-days">التواريخ</label><textarea id="s-days" className="nk-input" name="days" rows={3} required placeholder="3/1/2027  6/1/2027  9/1/2027" />
              <div className="caption">اكتب تاريخ أو أكتر، مفصولة بمسافة أو سطر. ينفع 3/1/2027 أو 2027-01-03. المكرر ما بيتضاف تاني.</div></div>
            <div className="nk-field"><label className="nk-label" htmlFor="s-note">ملاحظة (اختياري)</label><input id="s-note" className="nk-input" name="note" placeholder="مثلاً: مغادرة بس" /></div>
            <div><button className="nk-btn nk-btn-primary">أضف الرحلات</button></div>
          </form>
        ) : <Empty>أضف عبّارة أول من صفحة الأسعار والعبّارات.</Empty>}
      </section>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>اليوم</th><th>العبّارة</th><th>الخط</th><th>الحجوزات</th><th>الحالة</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td>{dayLabel(r.departAt, true)}{r.note ? <div className="caption">{r.note}</div> : null}</td>
                <td>{r.ship.name}</td>
                <td>{r.fromPort} ← {r.toPort}</td>
                <td>{r._count.bookings}</td>
                <td><span className={`nk-badge nk-badge-${r.open ? "success" : "neutral"}`}><span className="nk-dot" />{r.open ? "مفتوحة" : "مقفولة"}</span></td>
                <td className="row" style={{ gap: 6 }}>
                  <form action={toggleSailingAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="open" value={r.open ? "0" : "1"} /><button className="nk-btn nk-btn-ghost nk-btn-sm">{r.open ? "اقفل" : "افتح"}</button></form>
                  {!r._count.bookings ? <form action={deleteSailingAction}><input type="hidden" name="id" value={r.id} /><button className="nk-btn nk-btn-ghost nk-btn-sm">امسح</button></form> : null}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما في رحلات جاية. أضفها فوق.</Empty>}
      </section>
    </>
  );
}
