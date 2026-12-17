import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { registerClosed, getSettings } from "@/lib/settings";
import { GIFT_TERMS, giftPrices } from "@/lib/gifts";
import { money } from "@/lib/format";
import { AuthLayout } from "@/components/shell";
import { Button, Notice } from "@/components/ui";

export const metadata = { title: "أهدِ عمرة" };
export const dynamic = "force-dynamic";

/** تعريف الإهداء للزائر قبل الدخول */
export default async function GiftIntro() {
  const [s, u] = await Promise.all([getSettings(), currentUser()]);
  if (s.giftsOn && u?.account?.kind === "PILGRIM") redirect("/portal/gifts/new");
  const [prices, regOff] = await Promise.all([giftPrices(), registerClosed()]);
  const next = encodeURIComponent("/portal/gifts/new");
  return (
    <AuthLayout title="أهدِ عمرة لمن تحب" lead="ادفع التأشيرة، وأرسل بطاقة باسم الشخص. هو يقدّم مستنداته في الوقت المناسب ليه.">
      <h1>أهدِ عمرة</h1>
      {!s.giftsOn || !prices.length ? <Notice tone="warning" title="الإهداء غير متاح حالياً">تابعنا، وحنفتحه قريباً بإذن الله.</Notice> : (
        <>
          <p>سعر الهدية: <strong className="num">{money(prices[0].amount, prices[0].currency)}</strong>. تشمل تأشيرة العمرة ومتابعتها فقط، بالجواز السوداني.</p>
          <ol className="nk-gift-steps">
            <li>اكتب اسم الشخص كما في جوازه، ورسالتك ليه.</li>
            <li>ادفع من محفظتك، وأرسل ليه الرابط.</li>
            <li>هو يقدّم جوازه وصورته وبيانات الضامن، ويستلم التأشيرة.</li>
          </ol>
          <Notice tone="info" title="قبل ما تدفع">{GIFT_TERMS} اسأله عن الضامن في السعودية أول، لأن التأشيرة ما بتتقدّم من غيره.</Notice>
          {u ? <Notice tone="warning">الإهداء لحسابات المعتمرين. حسابك الحالي من نوع آخر.</Notice> : (
            <div className="stack">
              {!regOff ? <Button variant="primary" size="lg" block href={`/register?next=${next}`}>افتح حساب وابدأ</Button> : null}
              <Button variant={regOff ? "primary" : "secondary"} size="lg" block href={`/login?next=${next}`}>عندي حساب</Button>
            </div>
          )}
        </>
      )}
      <p><Link href="/">الصفحة الرئيسية</Link></p>
    </AuthLayout>
  );
}
