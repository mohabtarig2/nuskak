import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { forgotAction } from "@/app/actions/auth";
import { currentUser, homeFor } from "@/lib/auth";

export const metadata = { title: "نسيت كلمة المرور" };

export default async function Forgot({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await currentUser();
  if (u) redirect(homeFor(u));
  return (
    <AuthLayout title="نرجّعك لحسابك" lead="اكتب بريدك المسجّل ونرسل لك رابطاً تعيّن به كلمة مرور جديدة.">
      <div className="stack">
        <h1>نسيت كلمة المرور</h1>
        <p className="muted">الرابط صالح لمدة ساعة ولمرة واحدة.</p>
      </div>
      <Flash sp={sp} />
      {sp.ok ? null : (
        <form action={forgotAction} className="stack-6">
          <Field label="البريد الإلكتروني" name="email" type="email" ltr required autoComplete="email" />
          <Submit block size="lg">أرسل رابط الاستعادة</Submit>
        </form>
      )}
      <hr className="sep" />
      <p><Link href="/login">رجوع لتسجيل الدخول</Link></p>
    </AuthLayout>
  );
}
