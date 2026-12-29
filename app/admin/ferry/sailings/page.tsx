import { requireAdmin } from "@/lib/auth";
import { SailingDays } from "@/components/ferry/sailing-days";
import { SearchSelect } from "@/components/search-select";
import { db } from "@/lib/db";
import { dayLabel, fmt } from "@/lib/ferry";
import { ferryCfg, sailingBookable, seatsTaken } from "@/lib/ferry-store";
import { addSailingsAction, deleteSailingAction, toggleSailingAction, updateSailingAction } from "@/app/actions/ferry";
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
  const [taken, cfg] = await Promise.all([seatsTaken(db, rows.map((r) => r.id)), ferryCfg()]);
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
              <div className="nk-field"><label className="nk-label" htmlFor="s-ship">العبّارة</label><SearchSelect id="s-ship" name="shipId" required searchable={false} defaultValue={ships[0]?.id} options={ships.map((s) => ({ value: s.id, label: s.name }))} /></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-from">من</label><input id="s-from" className="nk-input" name="fromPort" defaultValue="سواكن" /></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-to">إلى</label><input id="s-to" className="nk-input" name="toPort" defaultValue="جدة" /></div>
            </div>
            <div className="nk-field"><label className="nk-label" htmlFor="s-days">التواريخ</label><SailingDays id="s-days" name="days" /></div>
            <div className="grid g3">
              <div className="nk-field"><label className="nk-label" htmlFor="s-seats">عدد المقاعد للبيع</label><input id="s-seats" className="nk-input" name="seats" inputMode="numeric" placeholder="بدون حد" /><div className="caption">لما تكمل، الرحلة بتظهر «مكتملة» وتتقفل براها.</div></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-sur">زيادة على كل راكب (جنيه)</label><input id="s-sur" className="nk-input" name="surcharge" inputMode="numeric" placeholder="0" /><div className="caption">لأيام الزحمة. بتنزاد على سعر الوكيل والمعتمر.</div></div>
              <div className="nk-field"><label className="nk-label" htmlFor="s-note">ملاحظة (اختياري)</label><input id="s-note" className="nk-input" name="note" placeholder="مثلاً: مغادرة بس" /></div>
            </div>
            <div><button className="nk-btn nk-btn-primary">أضف الرحلات</button></div>
          </form>
        ) : <Empty>أضف عبّارة أول من صفحة الأسعار والعبّارات.</Empty>}
      </section>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>اليوم</th><th>العبّارة</th><th>الركاب / المقاعد</th><th>المقاعد · الزيادة · الملاحظة</th><th>الحالة</th><th /></tr></thead>
            <tbody>{rows.map((r) => {
              const t = taken.get(r.id) ?? 0, full = r.seats !== null && t >= r.seats, late = !sailingBookable({ open: true, departAt: r.departAt }, cfg.cutoffHours);
              const st = !r.open ? ["neutral", "مقفولة"] : full ? ["danger", "مكتملة"] : late ? ["warning", "الحجز اتقفل"] : ["success", "مفتوحة"];
              return (
              <tr key={r.id}>
                <td>{dayLabel(r.departAt, true)}<div className="caption">{r.fromPort} ← {r.toPort}</div></td>
                <td>{r.ship.name}{Number(r.surcharge) > 0 ? <div className="caption">+{fmt(Number(r.surcharge))} جنيه</div> : null}</td>
                <td><b>{t}</b>{r.seats !== null ? <> / {r.seats}</> : <span className="caption"> (بدون حد)</span>}<div className="caption">{r._count.bookings} حجز</div></td>
                <td>
                  <form action={updateSailingAction} className="fr-srow">
                    <input type="hidden" name="id" value={r.id} />
                    <input className="nk-input" name="seats" inputMode="numeric" defaultValue={r.seats ?? ""} placeholder="بدون حد" aria-label="المقاعد" />
                    <input className="nk-input" name="surcharge" inputMode="numeric" defaultValue={Number(r.surcharge) || ""} placeholder="زيادة 0" aria-label="الزيادة بالجنيه" />
                    <input className="nk-input" name="note" defaultValue={r.note} placeholder="ملاحظة" aria-label="الملاحظة" />
                    <button className="nk-btn nk-btn-secondary nk-btn-sm">احفظ</button>
                  </form>
                </td>
                <td><span className={`nk-badge nk-badge-${st[0]}`}><span className="nk-dot" />{st[1]}</span></td>
                <td className="row" style={{ gap: 6 }}>
                  {t ? <a className="nk-btn nk-btn-ghost nk-btn-sm" href={`/admin/ferry/sailings/${r.id}/manifest`}>كشف الركاب</a> : null}
                  <form action={toggleSailingAction}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="open" value={r.open ? "0" : "1"} /><button className="nk-btn nk-btn-ghost nk-btn-sm">{r.open ? "اقفل" : "افتح"}</button></form>
                  {!r._count.bookings ? <form action={deleteSailingAction}><input type="hidden" name="id" value={r.id} /><button className="nk-btn nk-btn-ghost nk-btn-sm">امسح</button></form> : null}
                </td>
              </tr>
            ); })}</tbody>
          </table></div>
        ) : <Empty>ما في رحلات جاية. أضفها فوق.</Empty>}
      </section>
    </>
  );
}
