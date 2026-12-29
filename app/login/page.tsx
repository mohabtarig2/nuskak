import { googleConfig } from "@/lib/google";
import { GoogleButton } from "@/components/google-button";
import { getIntegrations, mailDomain } from "@/lib/integrations";
import Link from "next/link";
import { contestNext } from "@/lib/contests";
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
  if (u) redirect(contestNext(sp.next) ?? homeFor(u));
  const [regOff, joinOff] = await Promise.all([registerClosed(), joinClosed()]);
  const google = !!(await googleConfig());
  const partners = `partners@${mailDomain((await getIntegrations()).email.user)}`, subject = "أرغب في الانضمام لزائرون كوكيل";
  return (
    <AuthLayout title="تأشيرة عمرتك تبدأ من هنا" lead="ادخل لحسابك لتقديم الطلبات ومتابعتها حتى تستلم التأشيرة.">
      <div className="stack">
        <h1>تسجيل الدخول</h1>
        <p className="muted">{sp.next?.startsWith("/portal/ferry/book/") ? "ادخل عشان تكمّل حجز الباخرة. ما عندك حساب؟ سجّل بإيميلك تحت." : "للوكالات والمعتمرين والموردين."}</p>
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
      {google ? <div className="stack"><GoogleButton next={contestNext(sp.next)}>ادخل بحساب Google</GoogleButton><p className="caption" style={{ textAlign: "center" }}>للمعتمرين. الوكالات والموردون يدخلون بالبريد وكلمة المرور.</p></div> : null}
      {!regOff || contestNext(sp.next) ? <><hr className="sep" /><p>معتمر وما عندك حساب؟ <Link href={contestNext(sp.next) ? `/register?next=${encodeURIComponent(sp.next)}` : "/register"}>أنشئ حسابك</Link></p></> : null}
      <hr className="sep" />
      <div className="stack">
        <div><strong>وكالة سفر أو شركة سياحة؟</strong><p className="muted">الحسابات بتتفتح من فريق زائرون بعد التواصل والاتفاق.</p></div>
        {/* mailto ما بيفتح حاجة في جهاز ما فيهو برنامج بريد، فالزر بيفتح رسالة في Gmail والعنوان ظاهر تحت للنسخ */}
        <a className="nk-btn nk-btn-secondary nk-btn-block" target="_blank" rel="noopener" href={`https://mail.google.com/mail/?view=cm&fs=1&to=${partners}&su=${encodeURIComponent(subject)}`}>تواصل معنا بالإيميل</a>
        <p className="caption" style={{ textAlign: "center" }}>أو راسلنا على <a className="ltr" href={`mailto:${partners}?subject=${encodeURIComponent(subject)}`}>{partners}</a></p>
        {!joinOff ? <p className="muted" style={{ textAlign: "center" }}><Link href="/join">أو سجّل بيانات وكالتك هنا</Link> وحنتواصل معك</p> : null}
      </div>
    </AuthLayout>
  );
}
