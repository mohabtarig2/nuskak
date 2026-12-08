import { requireCustomer } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { changePasswordAction } from "@/app/actions/portal";

export const metadata = { title: "حسابي" };

export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  return (
    <>
      <PageHead title="حسابي" />
      <Flash sp={sp} />
      <section className="card" style={{ maxWidth: 720 }}>
        <dl className="dl">
          <dt>الاسم</dt><dd>{u.name}</dd>
          <dt>البريد</dt><dd className="ltr" style={{ textAlign: "right" }}>{u.email}</dd>
          <dt>الهاتف</dt><dd className="num" style={{ textAlign: "right" }}>{u.phone ?? "—"}</dd>
          {u.account.kind === "AGENCY" ? <><dt>الوكالة</dt><dd>{u.account.name}</dd></> : null}
        </dl>
      </section>
      <form action={changePasswordAction} className="card" style={{ maxWidth: 720 }}>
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
