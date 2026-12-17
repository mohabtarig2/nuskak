import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, isoDate } from "@/lib/format";
import { seatsText, tripMoney } from "@/lib/trips";
import { addBookingAction, bookingAction } from "@/app/actions/trips";
import { PageHead } from "@/components/shell";
import { Submit } from "@/components/client";
import { Empty, Field, Flash } from "@/components/ui";
import { TripEditor } from "@/components/trip-editor";

export const metadata = { title: "تعديل فوج" };

export default async function EditTrip({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const t = await db.trip.findUnique({ where: { id }, include: { bookings: { orderBy: { createdAt: "desc" } } } });
  if (!t) notFound();
  const now = new Date();
  const rows = t.bookings.map((b) => {
    const live = b.status === "CONFIRMED" || (b.status === "HELD" && !!b.holdUntil && b.holdUntil > now);
    const tag = b.status === "CONFIRMED" ? ["مؤكد", "success"] : b.status === "CANCELLED" ? ["ملغي", "neutral"] : live ? ["مؤقت", "warning"] : ["انتهى المؤقت", "neutral"];
    return { ...b, live, tag, total: Number(b.unitPrice) * b.seats };
  });
  const sure = rows.filter((b) => b.status === "CONFIRMED");
  const sum = (l: typeof rows, f: (b: (typeof rows)[number]) => number) => l.reduce((s, b) => s + f(b), 0);
  const taken = sum(rows.filter((b) => b.live), (b) => b.seats);
  const n = (v: unknown) => (v === null ? "" : String(v));
  return (
    <>
      <PageHead title={t.title} />
      <Flash sp={sp} />
      <section className="card" id="bookings">
        <div className="card-head"><h2>الحجوزات</h2><span>{t.capacity === null ? `المحجوز: ${taken}` : `المحجوز ${taken} من ${t.capacity}، والباقي ${t.capacity - taken}`}</span></div>
        {rows.length ? <p className="caption">المؤكد: {sum(sure, (b) => b.seats)}{t.minSize ? ` (أقل عدد للفوج ${t.minSize})` : ""} · اتدفع {tripMoney(sum(sure, (b) => Number(b.paid)), t.currency)} · باقي على المؤكدين {tripMoney(sum(sure, (b) => b.total - Number(b.paid)), t.currency)}</p> : null}
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الاسم</th><th>المقاعد</th><th>المبلغ</th><th>المدفوع</th><th>الحالة</th><th><span className="sr">إجراءات</span></th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id}>
                <td>{b.name}{b.office ? " (مكتب)" : ""}{b.phone ? <div className="caption"><bdi dir="ltr">{b.phone}</bdi></div> : null}{b.note ? <div className="caption">{b.note}</div> : null}</td>
                <td className="num">{b.seats}</td>
                <td>{tripMoney(b.total, t.currency)}</td>
                <td>{b.status === "CANCELLED" ? tripMoney(b.paid, t.currency) : (
                  <form action={bookingAction} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                    <input type="hidden" name="tripId" value={t.id} /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="op" value="pay" />
                    <input key={String(b.paid)} className="nk-input ltr" dir="ltr" inputMode="decimal" name="paid" aria-label={`المدفوع من ${b.name}`} defaultValue={String(b.paid)} style={{ width: 96 }} />
                    <Submit size="sm" variant="ghost">احفظ</Submit>
                  </form>
                )}</td>
                <td><span className={`nk-badge nk-badge-${b.tag[1]}`}><span className="nk-dot" />{b.tag[0]}</span>{b.status === "HELD" && b.live ? <div className="caption">لحد {dateTime(b.holdUntil)}</div> : null}</td>
                <td>{b.status !== "CANCELLED" ? (
                  <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                    {(b.status === "HELD" ? ["confirm", "cancel"] : ["cancel"]).map((op) => (
                      <form key={op} action={bookingAction}>
                        <input type="hidden" name="tripId" value={t.id} /><input type="hidden" name="id" value={b.id} /><input type="hidden" name="op" value={op} />
                        {op === "confirm" ? <Submit size="sm">أكّد</Submit> : <Submit size="sm" variant="ghost" confirm={`تلغي حجز ${b.name}؟ المقاعد بترجع للبيع.`}>ألغِ</Submit>}
                      </form>
                    ))}
                  </div>
                ) : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما في حجوزات لسه. لما زول يتفق معاك في واتساب، سجّله هنا والعدد بينقص براهو.</Empty>}
        <details open={!!sp.error || !rows.length}>
          <summary style={{ cursor: "pointer", fontWeight: 600, paddingBlock: 10 }}>سجّل حجز</summary>
          <form action={addBookingAction} className="stack" style={{ marginTop: 12 }}>
            <input type="hidden" name="tripId" value={t.id} />
            <div className="grid g3">
              <Field label="الحاجز" name="office" id="b-office" options={[{ value: "0", label: "شخص" }, { value: "1", label: "مكتب أو وكالة" }]} defaultValue="0" required />
              <Field label="الاسم" name="name" required />
              <Field label="الجوال" name="phone" type="tel" />
              <Field label="عدد المقاعد" name="seats" ltr inputMode="numeric" defaultValue="1" required />
              <Field label="سعر المقعد" name="unitPrice" ltr inputMode="decimal" hint={`فاضي = ${tripMoney(t.price, t.currency)}${t.agencyPrice ? `، وللمكتب ${tripMoney(t.agencyPrice, t.currency)}` : ""}`} />
              <Field label="المدفوع" name="paid" id="b-paid" ltr inputMode="decimal" />
              <Field label="الحالة" name="status" options={[{ value: "HELD", label: `مؤقت (${t.holdHours} ساعة)` }, { value: "CONFIRMED", label: "مؤكد" }]} defaultValue="HELD" required />
              <Field label="ملاحظة" name="note" />
            </div>
            <div className="row"><Submit>سجّل الحجز</Submit><span className="caption">الفاضي حالياً: {t.capacity === null ? "بدون حد" : seatsText(t.capacity - taken)}</span></div>
          </form>
        </details>
      </section>
      <TripEditor key={t.id} initial={{
        id: t.id, slug: t.slug, title: t.title, excerpt: t.excerpt, audience: t.audience, departAt: isoDate(t.departAt), returnAt: isoDate(t.returnAt), closeAt: isoDate(t.closeAt),
        fromCity: t.fromCity, transport: t.transport, hotels: t.hotels, includes: t.includes, excludes: t.excludes, body: t.body, currency: t.currency, price: n(t.price), oldPrice: n(t.oldPrice),
        agencyPrice: n(t.agencyPrice), deposit: n(t.deposit), cancelPolicy: t.cancelPolicy, capacity: n(t.capacity), minSize: n(t.minSize), holdHours: n(t.holdHours), featured: t.featured, published: t.published,
      }} />
    </>
  );
}
