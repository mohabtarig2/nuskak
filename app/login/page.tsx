import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthLayout } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { loginAction } from "@/app/actions/auth";
import { currentUser, homeFor } from "@/lib/auth";
import { joinClosed, registerClosed } from "@/lib/settings";

export const metadata = { title: "تسجيل الدخول" };

export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await currentUser();
  if (u) redirect(homeFor(u));
  const [regOff, joinOff] = await Promise.all([registerClosed(), joinClosed()]);
  const google = !!process.env.GOOGLE_CLIENT_ID;
  return (
    <AuthLayout title="تأشيرة عمرتك تبدأ من هنا" lead="ادخل لحسابك لتقديم الطلبات ومتابعتها حتى تستلم التأشيرة.">
      <div className="stack">
        <h1>تسجيل الدخول</h1>
        <p className="muted">للوكالات والمعتمرين والموردين.</p>
      </div>
      <Flash sp={sp} />
      {sp.google === "fail" ? <Flash sp={{ error: "تعذّر الدخول بحساب Google. جرّب مرة أخرى." }} /> : null}
      <form action={loginAction} className="stack-6">
        <input type="hidden" name="next" value={sp.next ?? ""} />
        <Field label="البريد الإلكتروني" name="email" type="email" ltr required autoComplete="email" />
        <Field label="كلمة المرور" name="password" type="password" ltr required autoComplete="current-password" />
        <p className="muted" style={{ marginTop: -8 }}><Link href="/forgot">نسيت كلمة المرور؟</Link></p>
        <Submit block size="lg">ادخل</Submit>
      </form>
      {google ? <a className="nk-btn nk-btn-secondary nk-btn-block nk-btn-lg" href="/api/auth/google">ادخل بحساب Google</a> : null}
      {!regOff || !joinOff ? <hr className="sep" /> : null}
      <div className="stack">
        {!regOff ? <p>معتمر وما عندك حساب؟ <Link href="/register">أنشئ حسابك</Link></p> : null}
        {!joinOff ? <p>وكالة سفر أو فري لانسر؟ <Link href="/join">قدّم طلب انضمام</Link></p> : null}
      </div>
    </AuthLayout>
  );
}
