import { requireCustomer } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Avatar, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { changePasswordAction, logoAction } from "@/app/actions/portal";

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
      {u.account.kind === "AGENCY" && u.isOwner ? (
        <section className="card stack" style={{ maxWidth: 720 }}>
          <h2>شعار وكالتك</h2>
          <div className="nk-logo-box">
            <Avatar name={u.account.name} logo={u.account.logoFileId ? `/api/files/${u.account.logoFileId}` : null} size={64} />
            <span className="caption">PNG أو JPG، حتى 2 ميجابايت. يساعد فريق نُسُكَك يتعرّف على طلباتكم بسرعة.</span>
          </div>
          <form action={logoAction} className="row">
            <input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp" required className="nk-input" style={{ maxWidth: 320 }} />
            <Submit size="sm" variant="secondary">{u.account.logoFileId ? "غيّر الشعار" : "ارفع الشعار"}</Submit>
          </form>
          {u.account.logoFileId ? <form action={logoAction}><input type="hidden" name="op" value="remove" /><Submit size="sm" variant="ghost" confirm="تحذف الشعار؟">احذف الشعار</Submit></form> : null}
        </section>
      ) : null}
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
