import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { BankAccountCard, Empty, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { BankForm } from "@/components/bank-form";
import { receivingAction } from "@/app/actions/admin";

export default async function Receiving({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const rows = await db.receivingAccount.findMany({ orderBy: [{ active: "desc" }, { currency: "asc" }, { createdAt: "asc" }], include: { _count: { select: { topups: true } } } });
  const edit = sp.edit ? rows.find((r) => r.id === sp.edit) : undefined;
  const showForm = !!edit || sp.new === "1" || !rows.length;
  return (
    <>
      <PageHead title="حسابات الاستلام" sub="تظهر للعملاء في شاشة الشحن حسب العملة. الحساب الموقوف يختفي من الشحن ويبقى في الكشوف.">
        {!showForm ? <a className="nk-btn nk-btn-primary" href="/admin/receiving?new=1#form">+ أضف حساباً</a> : null}
      </PageHead>
      <Flash sp={sp} />

      {showForm ? (
        <section className="card stack" id="form">
          <div className="card-head"><h2>{edit ? `عدّل: ${edit.bankName}` : "حساب استلام جديد"}</h2></div>
          <BankForm key={edit?.id ?? "new"} action={receivingAction} initial={edit ?? undefined} cancelHref={rows.length ? "/admin/receiving" : undefined} />
        </section>
      ) : null}

      {rows.length ? (
        <section className="stack">
          <h2>الحسابات <span className="caption num">{rows.length}</span></h2>
          <div className="nk-bank-grid">
            {rows.map((r) => (
              <div key={r.id} className={`nk-bank-item${r.active ? "" : " is-off"}`}>
                <BankAccountCard type={r.type} bankName={r.bankName} accountName={r.holderName} accountNumber={r.accountNumber} iban={r.iban} phone={r.phone} branch={r.branch} currency={r.currency} note={r.note} />
                <div className="nk-bank-actions">
                  <span className={`chip${r.active ? " chip-success" : ""}`}>{r.active ? "مفعّل" : "موقوف"}</span>
                  <span className="caption"><span className="num">{r._count.topups}</span> شحنة</span>
                  <span style={{ marginInlineStart: "auto" }} className="row">
                    <a className="nk-btn nk-btn-secondary nk-btn-sm" href={`/admin/receiving?edit=${r.id}#form`}>عدّل</a>
                    <form action={receivingAction}><input type="hidden" name="op" value="toggle" /><input type="hidden" name="id" value={r.id} /><Submit variant="ghost" size="sm">{r.active ? "أوقف" : "فعّل"}</Submit></form>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : <Empty>لا توجد حسابات. أضف حساباً ليقدر العملاء يشحنون.</Empty>}
    </>
  );
}
