import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireCustomer } from "@/lib/auth";
import { audienceOf } from "@/lib/ferry-store";
import { Upsell } from "@/components/upsell";
import { db } from "@/lib/db";
import { catLabel, dayLabel, money, stamp, STATUS } from "@/lib/ferry";
import { cancelHeldAction } from "@/app/actions/ferry";
import { FerryReceiptForm } from "@/components/ferry/receipt-form";
import { PageHead } from "@/components/shell";
import { BankAccountCard, Flash, Notice } from "@/components/ui";

export const metadata = { title: "حجز باخرة" };

export default async function MyFerryBooking({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireCustomer();
  const b = await db.ferryBooking.findFirst({ where: { id, accountId: u.account.id }, include: { sailing: { include: { ship: true } }, passengers: true } });
  if (!b) notFound();
  const st = STATUS[b.status];
  const held = b.status === "HELD";
  const accounts = held ? await db.receivingAccount.findMany({ where: { currency: "SDG", active: true }, orderBy: { createdAt: "asc" } }) : [];
  const expired = held && b.holdUntil && b.holdUntil < new Date();
  return (
    <>
      <PageHead title={`حجز ${b.code}`} sub={<span className={`nk-badge nk-badge-${st.tone}`}><span className="nk-dot" />{st.label}</span>}>
        <Link className="nk-btn nk-btn-secondary" href="/portal/ferry">كل الحجوزات</Link>
      </PageHead>
      <Flash sp={sp} />
      {b.status === "TICKETED" && b.ticketFileId ? (
        <Notice tone="success" title="تذكرتك جاهزة">
          <a className="nk-btn nk-btn-primary" href={`/api/files/${b.ticketFileId}?download`}>حمّل التذكرة</a>
        </Notice>
      ) : null}
      {b.status === "PENDING" ? <Notice title="وصلنا حجزك">بنجهّز التذكرة، وبيوصلك إشعار أول ما تكون جاهزة.</Notice> : null}
      {b.status === "CANCELLED" ? <Notice tone="warning" title="الحجز ملغي">{b.cancelReason}{b.refunded ? " · المبلغ رجع لمحفظتك." : ""}</Notice> : null}

      <section className="card stack">
        <div className="grid g3">
          <div><div className="caption">العبّارة</div><b>{b.sailing.ship.name}</b> · {b.klass}</div>
          <div><div className="caption">اليوم</div><b>{dayLabel(b.sailing.departAt, true)}</b><div className="caption">{b.sailing.fromPort} ← {b.sailing.toPort}</div></div>
          <div><div className="caption">الإجمالي</div><b>{money(Number(b.total), b.currency)}</b>{b.currency !== "SDG" ? <div className="caption">اتخصم من المحفظة</div> : null}</div>
        </div>
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th>الراكب</th><th>الفئة</th><th>رقم الجواز</th><th>السعر</th></tr></thead>
          <tbody>{b.passengers.map((p) => <tr key={p.id}><td>{p.name}</td><td>{catLabel(p.category)}</td><td dir="ltr">{p.passportNo}</td><td>{money(Number(p.price), b.currency)}</td></tr>)}</tbody>
        </table></div>
      </section>

      {b.status === "PENDING" || b.status === "TICKETED" ? <Upsell after="ferry" aud={audienceOf(u)} canSubmit={can(u, "submit")} /> : null}

      {held ? (
        <section className="card stack">
          <h2>حوّل {money(Number(b.total), "SDG")} وارفع الإشعار</h2>
          {b.holdUntil ? (
            expired
              ? <Notice tone="warning" title="مدة تثبيت السعر انتهت">لو رفعت الإشعار هسي، بنراجع السعر قبل الإرسال. لو اتغيّر بنوريك الجديد وتأكّد.</Notice>
              : <Notice title={`الإجمالي مثبّت لحدي ${stamp(b.holdUntil)}`}>حوّل وارفع الإشعار قبل الوقت دا، ويُقبل بالسعر دا.</Notice>
          ) : null}
          {accounts.length ? (
            <>
              <div className="grid g2">{accounts.map((a) => <BankAccountCard key={a.id} type={a.type} bankName={a.bankName} accountName={a.holderName} accountNumber={a.accountNumber} iban={a.iban} phone={a.phone} branch={a.branch} currency={a.currency} note={a.note} />)}</div>
              <FerryReceiptForm id={b.id} accounts={accounts.map((a) => ({ id: a.id, label: `${a.type} · ${a.bankName} · ${a.holderName}` }))} />
            </>
          ) : <Notice tone="warning" title="ما في حساب جنيه للتحويل هسي">كلّمنا في واتساب، أو ادفع بالريال أو الدرهم.</Notice>}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Link className="nk-btn nk-btn-ghost" href={`/portal/ferry/book/${b.sailingId}?from=${b.id}`}>غيّر العملة أو البيانات</Link>
            <form action={cancelHeldAction}><input type="hidden" name="id" value={b.id} /><button className="nk-btn nk-btn-ghost">ألغِ الحجز</button></form>
          </div>
        </section>
      ) : null}
    </>
  );
}
