import { notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { isGiftCode } from "@/lib/gifts";
import { Button, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { GiftCard } from "@/components/gift-card";
import { giftStartAction, logoutAction } from "@/app/actions/auth";

export const metadata = { title: "وصلتك هدية عمرة", description: "افتح الرابط وشوف هديتك من زائرون.", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** صفحة الهدية عند المُهدى له: البطاقة فقط، بدون سعر أو اسم الجواز */
export default async function GiftPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  const g = isGiftCode(code) ? await db.gift.findUnique({ where: { code } }) : null;
  if (!g || g.status === "AWAITING" || g.status === "CANCELLED") notFound();
  const u = await currentUser();
  const mine = !!u?.accountId && u.accountId === g.claimedById;
  const pilgrim = u?.account?.kind === "PILGRIM";
  return (
    <main className="nk-gift-page">
      <GiftCard to={g.greetName} from={g.fromName} message={g.message} />
      <section className="card">
        <Flash sp={sp} />
        {mine ? (
          <>
            <h2>الهدية في حسابك</h2>
            {g.status === "CLAIMED" ? <Button variant="primary" size="lg" block href="/portal">كمّل التقديم</Button> : <Button variant="primary" size="lg" block href="/portal/requests">تابع طلبك</Button>}
          </>
        ) : g.status !== "READY" ? (
          <Notice tone="info" title="الهدية استُلمت">لو إنت الاستلمتها، <a href="/login">ادخل بنفس حسابك</a> وكمّل منه.</Notice>
        ) : u && !pilgrim ? (
          <>
            <Notice tone="warning">الهدية تُستلم بحساب معتمر. اخرج من حسابك الحالي وافتح الرابط من جديد.</Notice>
            <form action={logoutAction}><Submit variant="secondary">اخرج</Submit></form>
          </>
        ) : (
          <>
            <h2>تأشيرة عمرتك مدفوعة</h2>
            <p>باقي عليك مستنداتك فقط. جهّز:</p>
            <ul className="nk-gift-steps">
              <li>صورة صفحة بيانات الجواز، وساري ٦ أشهر على الأقل</li>
              <li>صورة شخصية بخلفية بيضاء</li>
              <li>ضامن في السعودية: صورة هويته وجواله المسجّل في أبشر</li>
            </ul>
            <p className="caption">الهدية للتأشيرة فقط، والسفر والسكن عليك. ولصاحب الاسم نفسه، وما بتتحول لغيره.</p>
            <form action={giftStartAction} className="stack">
              <input type="hidden" name="code" value={g.code} />
              {u ? <Submit size="lg" block>استلم الهدية في حسابي</Submit> : (
                <>
                  <Submit size="lg" block name="go" value="register">استلم الهدية</Submit>
                  <Submit size="lg" block variant="secondary" name="go" value="login">عندي حساب في زائرون</Submit>
                </>
              )}
            </form>
          </>
        )}
      </section>
    </main>
  );
}
