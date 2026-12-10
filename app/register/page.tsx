import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { registerAction } from "@/app/actions/auth";
import { pilgrimsClosed } from "@/lib/settings";
import { Notice } from "@/components/ui";

export const metadata = { title: "حساب معتمر جديد" };

export default async function Register({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const google = !!process.env.GOOGLE_CLIENT_ID;
  const closed = await pilgrimsClosed();
  if (closed) return (
    <AuthLayout title="قدّم لنفسك ولأسرتك" lead="حساب واحد تقدّم منه لأكثر من شخص، وتتابع كل طلب حتى تنزّل التأشيرة.">
      <div className="stack"><h1>حساب معتمر جديد</h1></div>
      <Notice tone="warning" title="التسجيل متوقف مؤقتاً">{closed}</Notice>
      <p>عندك حساب؟ <Link href="/login">ادخل</Link></p>
      <p className="muted">وكالة سفر أو فري لانسر؟ <Link href="/join">قدّم طلب انضمام</Link></p>
    </AuthLayout>
  );
  return (
    <AuthLayout title="قدّم لنفسك ولأسرتك" lead="حساب واحد تقدّم منه لأكثر من شخص، وتتابع كل طلب حتى تنزّل التأشيرة.">
      <div className="stack"><h1>حساب معتمر جديد</h1><p className="muted">الوكالات تقدّم <Link href="/join">طلب انضمام</Link> بدل التسجيل.</p></div>
      <Flash sp={sp} />
      {google ? <a className="nk-btn nk-btn-secondary nk-btn-block nk-btn-lg" href="/api/auth/google">سجّل بحساب Google</a> : null}
      <form action={registerAction} className="stack-6">
        <Field label="الاسم الكامل" name="name" required autoComplete="name" />
        <Field label="البريد الإلكتروني" name="email" type="email" ltr required autoComplete="email" />
        <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" ltr required autoComplete="tel" placeholder="+249..." hint="مع رمز الدولة. نرسل عليه تحديثات طلبك." />
        <Field label="كلمة المرور" name="password" type="password" ltr required autoComplete="new-password" hint="8 أحرف على الأقل." />
        <Submit block size="lg">أنشئ الحساب</Submit>
      </form>
      <p>عندك حساب؟ <Link href="/login">ادخل</Link></p>
    </AuthLayout>
  );
}
