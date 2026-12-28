import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { catLabel, dayLabel, fmt, money, stamp, STATUS } from "@/lib/ferry";
import { cancelFerryAction, ticketAction } from "@/app/actions/ferry";
import { PageHead } from "@/components/shell";
import { Button, FileThumb, Flash, Notice } from "@/components/ui";
import { FileDrop } from "@/components/upload";

export const metadata = { title: "حجز باخرة" };

export default async function FerryBooking({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireAdmin();
  const b = await db.ferryBooking.findUnique({ where: { id }, include: { account: true, sailing: { include: { ship: true } }, passengers: true } });
  if (!b) notFound();
  const ra = b.receivingAccountId ? await db.receivingAccount.findUnique({ where: { id: b.receivingAccountId } }) : null;
  const st = STATUS[b.status];
  return (
    <>
      <PageHead title={`حجز باخرة ${b.code}`} sub={<span className={`nk-badge nk-badge-${st.tone}`}><span className="nk-dot" />{st.label}</span>}>
        <Button href="/admin/ferry">كل الحجوزات</Button><Button href={`/admin/accounts/${b.accountId}`}>حساب العميل</Button>
      </PageHead>
      <Flash sp={sp} />
      <section className="card stack">
        <div className="grid g3">
          <div><div className="caption">العميل</div><b>{b.account.name}</b> <span className="caption">({b.account.kind === "AGENCY" ? "وكيل" : "معتمر"})</span>{b.phone ? <div dir="ltr">{b.phone}</div> : null}</div>
          <div><div className="caption">الرحلة</div><b>{b.sailing.ship.name}</b> · {b.klass}<div>{dayLabel(b.sailing.departAt, true)} · {b.sailing.fromPort} ← {b.sailing.toPort}</div></div>
          <div><div className="caption">المبلغ</div><b>{money(Number(b.total), b.currency)}</b>{b.currency !== "SDG" ? <div className="caption">من المحفظة · بالجنيه {fmt(Number(b.totalSdg))} · السعر {fmt(Number(b.rate ?? 0))}</div> : <div className="caption">تحويل بالجنيه</div>}</div>
        </div>
        {b.note ? <Notice title="ملاحظة العميل">{b.note}</Notice> : null}
        <div className="caption">اتعمل {stamp(b.createdAt)} بواسطة {b.createdByName}{b.submittedAt ? ` · أُرسل ${stamp(b.submittedAt)}` : ""}{b.holdUntil && b.status === "HELD" ? ` · السعر مثبّت لحدي ${stamp(b.holdUntil)}` : ""}</div>
      </section>

      <section className="card stack">
        <h2>الركاب ({b.passengers.length})</h2>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>الاسم</th><th>الفئة</th><th>رقم الجواز</th><th>الجواز</th><th>السعر</th></tr></thead>
          <tbody>{b.passengers.map((p) => (
            <tr key={p.id}><td>{p.name}</td><td>{catLabel(p.category)}</td><td dir="ltr">{p.passportNo}</td><td>{p.passportFileId ? <FileThumb id={p.passportFileId} label="الجواز" /> : "—"}</td><td>{money(Number(p.price), b.currency)}</td></tr>
          ))}</tbody>
        </table></div>
      </section>

      {b.receiptFileId ? (
        <section className="card stack">
          <h2>إشعار التحويل</h2>
          <div className="row" style={{ gap: 16, alignItems: "center" }}><FileThumb id={b.receiptFileId} label="الإشعار" />
            <div>{ra ? <div>{ra.type} · {ra.bankName} · {ra.holderName}</div> : null}{b.transferRef ? <div dir="ltr">رقم العملية: {b.transferRef}</div> : null}<div className="caption">راجع المبلغ ({money(Number(b.total), "SDG")}) في الحساب قبل ما ترفع التذكرة.</div></div>
          </div>
        </section>
      ) : null}

      {b.status === "PENDING" || b.status === "TICKETED" ? (
        <section className="card stack">
          <h2>{b.status === "TICKETED" ? "التذكرة" : "ارفع التذكرة"}</h2>
          {b.ticketFileId ? <div className="row" style={{ gap: 12 }}><FileThumb id={b.ticketFileId} label="التذكرة" /> <span className="caption">العميل بيقدر ينزّلها من حسابه. ارفع ملف جديد لو عايز تبدّلها.</span></div> : null}
          <form action={ticketAction} className="stack-6">
            <input type="hidden" name="id" value={b.id} />
            <FileDrop kind="doc" name="ticketFileId" label="التذكرة (PDF أو صورة)" required />
            <div><button className="nk-btn nk-btn-primary">{b.ticketFileId ? "بدّل التذكرة" : "ارفع التذكرة وبلّغ العميل"}</button></div>
          </form>
        </section>
      ) : null}

      {b.status !== "CANCELLED" ? (
        <section className="card stack">
          <h2>إلغاء الحجز</h2>
          <form action={cancelFerryAction} className="stack-6">
            <input type="hidden" name="id" value={b.id} />
            <div className="nk-field"><label className="nk-label" htmlFor="c-reason">السبب (بيوصل للعميل)</label><input id="c-reason" className="nk-input" name="reason" required /></div>
            {b.currency !== "SDG" && b.status !== "HELD" && !b.refunded ? <label className="nk-check"><input type="checkbox" name="refund" value="1" defaultChecked /> رجّع {money(Number(b.total), b.currency)} لمحفظة العميل</label> : null}
            {b.currency === "SDG" && b.status === "PENDING" ? <div className="caption">المبلغ اتحوّل بالجنيه: الاسترجاع بيكون برّه المنصة.</div> : null}
            <div><button className="nk-btn nk-btn-danger">ألغِ الحجز</button></div>
          </form>
        </section>
      ) : <Notice tone="warning" title="الحجز ملغي">{b.cancelReason}{b.refunded ? " · المبلغ رجع للمحفظة." : ""}</Notice>}
    </>
  );
}
