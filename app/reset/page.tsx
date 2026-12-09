import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { resetAction } from "@/app/actions/auth";
import { findValidReset } from "@/lib/password-reset";

export const metadata = { title: "تعيين كلمة مرور جديدة", referrer: "no-referrer" };

export default async function Reset({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const r = await findValidReset(token);
  return (
    <AuthLayout title="كلمة مرور جديدة" lead="اختر كلمة مرور قوية لا تستخدمها في مواقع أخرى.">
      <div className="stack">
        <h1>تعيين كلمة مرور جديدة</h1>
        {r ? <p className="muted" dir="ltr" style={{ textAlign: "right" }}>{r.user.email}</p> : null}
      </div>
      <Flash sp={sp} />
      {r ? (
        <form action={resetAction} className="stack-6">
          <input type="hidden" name="token" value={token} />
          <Field label="كلمة المرور الجديدة" name="password" type="password" ltr required autoComplete="new-password" hint="8 أحرف على الأقل." />
          <Field label="أعد كتابة كلمة المرور" name="confirm" type="password" ltr required autoComplete="new-password" />
          <Submit block size="lg">احفظ كلمة المرور</Submit>
        </form>
      ) : (
        <Notice tone="danger" title="الرابط غير صالح">الرابط منتهي أو استُخدم من قبل. <Link href="/forgot">اطلب رابطاً جديداً</Link>.</Notice>
      )}
      <hr className="sep" />
      <p><Link href="/login">رجوع لتسجيل الدخول</Link></p>
    </AuthLayout>
  );
}
