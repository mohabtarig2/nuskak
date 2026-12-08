import { requireSupplier } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { supplierPasswordAction, supplierProfileAction } from "@/app/actions/supplier";

export default async function SupplierAccount({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  return (
    <>
      <PageHead title="حسابي" />
      <Flash sp={sp} />
      <section className="card" style={{ maxWidth: 720 }}>
        <dl className="dl">
          <dt>الاسم</dt><dd>{u.name}</dd>
          <dt>المورّد</dt><dd>{u.account.name}</dd>
          <dt>البريد</dt><dd className="ltr" style={{ textAlign: "right" }}>{u.email}</dd>
          <dt>الجوال / واتساب</dt><dd className="num" style={{ textAlign: "right" }}>{u.phone ?? u.account.phone ?? "— أضفه بالأسفل"}</dd>
        </dl>
      </section>
      <form action={supplierProfileAction} className="card stack" style={{ maxWidth: 720 }}>
        <h2>رقم الجوال (واتساب)</h2>
        <Field label="رقم جوالك — نفس رقم الواتساب" name="phone" type="tel" ltr required defaultValue={u.phone ?? u.account.phone}
          placeholder="+249912345678" autoComplete="tel" hint="مع رمز الدولة. نتواصل معك عليه بخصوص الطلبات." />
        <div><Submit>احفظ الرقم</Submit></div>
      </form>
      <form action={supplierPasswordAction} className="card" style={{ maxWidth: 720 }}>
        <h2>تغيير كلمة المرور</h2>
        <div className="grid g2">
          {u.passwordHash ? <Field label="كلمة المرور الحالية" name="current" type="password" ltr required autoComplete="current-password" /> : null}
          <Field label="كلمة المرور الجديدة" name="password" type="password" ltr required autoComplete="new-password" hint="8 أحرف على الأقل." />
        </div>
        <div><Submit>احفظ</Submit></div>
      </form>
    </>
  );
}
