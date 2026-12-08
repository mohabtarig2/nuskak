import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { BankAccountCard, Empty, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { receivingAction } from "@/app/actions/admin";

const TYPES = ["حساب بنكي", "بنكك", "فوري", "أوكاش", "محفظة إلكترونية"];

export default async function Receiving({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const rows = await db.receivingAccount.findMany({ orderBy: [{ active: "desc" }, { currency: "asc" }, { createdAt: "asc" }], include: { _count: { select: { topups: true } } } });
  const edit = sp.edit ? rows.find((r) => r.id === sp.edit) : undefined;
  return (
    <>
      <PageHead title="حسابات الاستلام" sub="تظهر للعملاء في شاشة الشحن حسب العملة. الحساب الموقوف يختفي من الشحن ويبقى في الكشوف." />
      <Flash sp={sp} />
      <div className="cols">
        <div className="wide stack">
          {rows.length ? (
            <div className="grid g2">
              {rows.map((r) => (
                <div key={r.id} className="stack-6" style={{ opacity: r.active ? 1 : 0.55 }}>
                  <BankAccountCard type={r.type} bankName={r.bankName} accountName={r.holderName} accountNumber={r.accountNumber} iban={r.iban} phone={r.phone} branch={r.branch} currency={r.currency} note={r.note} />
                  <div className="row">
                    <a className="nk-btn nk-btn-ghost nk-btn-sm" href={`/admin/receiving?edit=${r.id}`}>عدّل</a>
                    <form action={receivingAction}><input type="hidden" name="op" value="toggle" /><input type="hidden" name="id" value={r.id} /><Submit variant="ghost" size="sm">{r.active ? "أوقف" : "فعّل"}</Submit></form>
                    <span className="caption">{r._count.topups} شحنة</span>
                  </div>
                </div>
              ))}
            </div>
          ) : <Empty>لا توجد حسابات. أضف حساباً ليقدر العملاء يشحنون.</Empty>}
        </div>
        <section className="card narrow stack">
          <h2>{edit ? "عدّل الحساب" : "أضف حساباً"}</h2>
          <form action={receivingAction} className="stack" key={edit?.id ?? "new"}>
            <input type="hidden" name="op" value="save" />
            {edit ? <input type="hidden" name="id" value={edit.id} /> : null}
            <Field label="النوع" name="type" options={TYPES} defaultValue={edit?.type ?? "حساب بنكي"} required />
            <Field label="العملة" name="currency" options={[{ value: "SAR", label: "ريال سعودي" }, { value: "AED", label: "درهم إماراتي" }, { value: "SDG", label: "جنيه سوداني" }]} defaultValue={edit?.currency} required />
            <Field label="اسم البنك أو الخدمة" name="bankName" defaultValue={edit?.bankName} required />
            <Field label="اسم صاحب الحساب" name="holderName" defaultValue={edit?.holderName} required />
            <Field label="رقم الحساب / المحفظة" name="accountNumber" defaultValue={edit?.accountNumber} ltr />
            <Field label="IBAN" name="iban" defaultValue={edit?.iban} ltr />
            <Field label="رقم الهاتف" name="phone" defaultValue={edit?.phone} ltr />
            <Field label="الفرع" name="branch" defaultValue={edit?.branch} />
            <Field label="ملاحظة للعميل" name="note" defaultValue={edit?.note} />
            <div className="row"><Submit>احفظ</Submit>{edit ? <a className="nk-btn nk-btn-ghost" href="/admin/receiving">إلغاء</a> : null}</div>
          </form>
        </section>
      </div>
    </>
  );
}
