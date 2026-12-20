import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { registerAction } from "@/app/actions/auth";
import { googleConfig } from "@/lib/google";
import { GoogleButton } from "@/components/google-button";
import { registerClosed } from "@/lib/settings";
import { Notice } from "@/components/ui";
import { pendingGift } from "@/lib/gifts";
import { contestNext } from "@/lib/contests";

export const metadata = { title: "حساب معتمر جديد" };

export default async function Register({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const google = !!(await googleConfig());
  const gift = await pendingGift();
  const closed = gift || contestNext(sp.next) ? null : await registerClosed();
  if (closed) return (
    <AuthLayout title="قدّم لنفسك ولأسرتك" lead="حساب واحد تقدّم منه لأكثر من شخص، وتتابع كل طلب حتى تنزّل التأشيرة.">
      <div className="stack"><h1>حساب معتمر جديد</h1></div>
      <Notice tone="warning" title="التسجيل متوقف مؤقتاً">{closed}</Notice>
      <p>عندك حساب؟ <Link href="/login">ادخل</Link></p>
    </AuthLayout>
  );
  return (
    <AuthLayout title="قدّم لنفسك ولأسرتك" lead="حساب واحد تقدّم منه لأكثر من شخص، وتتابع كل طلب حتى تنزّل التأشيرة.">
      <div className="stack"><h1>حساب معتمر جديد</h1><p className="muted">الوكالات تقدّم <Link href="/join">طلب انضمام</Link> بدل التسجيل.</p></div>
      <Flash sp={sp} />
      {gift ? <Notice tone="success" title="هديتك محفوظة">افتح حسابك، وبعدها تستلمها مباشرة.</Notice> : null}
      {google ? <GoogleButton next={contestNext(sp.next)}>سجّل بحساب Google</GoogleButton> : null}
      <form action={registerAction} className="stack-6">
        <input type="hidden" name="next" value={sp.next ?? ""} />
        <Field label="الاسم الكامل" name="name" required autoComplete="name" />
        <Field label="البريد الإلكتروني" name="email" type="email" ltr required autoComplete="email" />
        <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" ltr required autoComplete="tel" placeholder="+249..." hint="مع رمز الدولة. نرسل عليه تحديثات طلبك." />
        <Field label="كلمة المرور" name="password" type="password" ltr required autoComplete="new-password" hint="8 أحرف على الأقل." />
        <Submit block size="lg">أنشئ الحساب</Submit>
      </form>
      <p>عندك حساب؟ <Link href={sp.next ? `/login?next=${encodeURIComponent(sp.next)}` : "/login"}>ادخل</Link></p>
    </AuthLayout>
  );
}
