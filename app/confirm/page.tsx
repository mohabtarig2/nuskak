import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { confirmChangeAction } from "@/app/actions/contact";
import { findChange } from "@/lib/contact-change";

export const metadata = { title: "تأكيد تغيير البيانات", referrer: "no-referrer", robots: { index: false } };

const DONE: Record<string, [string, string]> = {
  sent: ["باقي خطوة واحدة", "أرسلنا رابط تاني على بريدك الجديد. افتحه وأكّد، وبعدها يتغير بريد الدخول. لو ما لقيته، راجع الرسائل غير المرغوبة."],
  code: ["باقي خطوة واحدة", "أرسلنا كود على واتساب الرقم الجديد. ادخل حسابك واكتبه في صفحة «حسابي» خلال 10 دقائق."],
  phone: ["تغيّر رقم الهاتف", "تحديثات طلباتك حتوصلك على الرقم الجديد."],
  cancel: ["أُلغي طلب التغيير", "بياناتك زي ما هي. لو ما أنت الطلبت التغيير، غيّر كلمة المرور الآن."],
};

export default async function Confirm({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const done = Object.hasOwn(DONE, sp.done ?? "") ? DONE[sp.done] : null;
  const token = sp.token ?? "";
  const c = done ? null : await findChange(token);
  return (
    <AuthLayout title="أمان حسابك" lead="ما بيتغير شي في حسابك إلا بعد تأكيدك.">
      {done ? <Notice tone={sp.done === "cancel" ? "info" : "success"} title={done[0]}>{done[1]}{sp.done === "cancel" ? <> <Link href="/forgot">غيّر كلمة المرور</Link></> : null}</Notice> : (
        <>
          <h1>{c?.step === "new" ? "أكّد بريدك الجديد" : "تأكيد تغيير البيانات"}</h1>
          <Flash sp={sp} />
          {c ? (
            <>
              <dl className="dl">
                {c.email ? <><dt>{c.step === "new" ? "البريد" : "البريد الجديد"}</dt><dd className="ltr" style={{ textAlign: "right", overflowWrap: "anywhere" }}>{c.email}</dd></> : null}
                {c.phone ? <><dt>الهاتف الجديد</dt><dd className="ltr" style={{ textAlign: "right" }}>{c.phone}</dd></> : null}
              </dl>
              <p className="muted">{c.step === "new" ? "بعد التأكيد حتطلع من كل الأجهزة وتدخل بالبريد الجديد." : c.email ? "بعد موافقتك، نرسل رابط أخير على البريد الجديد." : "بعد موافقتك، نرسل كود على واتساب الرقم الجديد لتأكيده."}</p>
              <form action={confirmChangeAction}><input type="hidden" name="token" value={token} /><Submit block size="lg">{c.step === "new" ? "أكّد البريد" : "موافق على التغيير"}</Submit></form>
              <form action={confirmChangeAction}><input type="hidden" name="token" value={token} /><input type="hidden" name="op" value="cancel" /><Submit block variant="ghost">ما طلبت التغيير، ألغيه</Submit></form>
            </>
          ) : <Notice tone="danger" title="الرابط غير صالح">الرابط منتهي أو استُخدم من قبل. اطلب التغيير من جديد من <Link href="/portal/account">حسابي</Link>.</Notice>}
        </>
      )}
      <hr className="sep" />
      <p><Link href="/login">صفحة الدخول</Link></p>
    </AuthLayout>
  );
}
