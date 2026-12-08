import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { saveBankAction } from "@/app/actions/portal";

export const metadata = { title: "الحساب البنكي" };

export default async function Bank({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  const b = await db.bankDetail.findFirst({ where: { accountId: u.account.id } });
  const owner = u.isOwner || u.account.kind === "PILGRIM";
  return (
    <>
      <PageHead title="الحساب البنكي" sub="لاستلام الاسترجاع إذا طلبت تحويله لحسابك بدل المحفظة." />
      <Flash sp={sp} />
      {!owner ? <Notice tone="info">الحساب الرئيسي للوكالة فقط يعدّل الحساب البنكي.</Notice> : null}
      <form action={saveBankAction} className="card" style={{ maxWidth: 720 }}>
        <div className="grid g2">
          <Field label="اسم البنك" name="bankName" required defaultValue={b?.bankName} disabled={!owner} />
          <Field label="اسم صاحب الحساب" name="holderName" required defaultValue={b?.holderName} disabled={!owner} />
          <Field label="رقم الحساب" name="accountNumber" ltr defaultValue={b?.accountNumber} disabled={!owner} />
          <Field label="IBAN" name="iban" ltr defaultValue={b?.iban} disabled={!owner} />
          <Field label="العملة" name="currency" defaultValue={b?.currency ?? "SAR"} disabled={!owner} options={["SAR", "AED", "SDG"]} />
        </div>
        {owner ? <div><Submit>احفظ</Submit></div> : null}
      </form>
    </>
  );
}
