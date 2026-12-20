import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { GIFT_TERMS, giftDraft, giftPrices } from "@/lib/gifts";
import { siteBase } from "@/lib/articles-store";
import { landingPrice } from "@/lib/landing-store";
import { money } from "@/lib/format";
import { Flash, Notice } from "@/components/ui";
import { GiftComposer } from "@/components/site/gift-composer";

export const dynamic = "force-dynamic";
const title = "أهدِ عمرة لمن تحب", description = "اكتب بطاقة إهداء باسم أمك أو أبوك أو أي شخص عزيز عليك، وادفع عنه تأشيرة العمرة.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/gift` }, openGraph: { title, description, url: `${siteBase()}/gift`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

/** الزائر يكتب البطاقة ويشوفها أولاً، والدخول يجي بعدها في /gift/ready */
export default async function GiftIntro({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const [sp, s, u, prices, draft, price] = await Promise.all([searchParams, getSettings(), currentUser(), giftPrices(), giftDraft(), landingPrice()]);
  const on = s.giftsOn && prices.length > 0;
  if (on && u?.account?.kind === "PILGRIM") redirect("/portal/gifts/new");
  return (
    <>
      <section className="zs-sec"><div className="zs-wrap">
        <h1 className="zs-gift-h">أهدِ عمرة لمن تحب</h1>
        <p className="zs-gift-lead">اكتب البطاقة وشوفها قدامك. {on ? <>سعر الهدية <strong>{price ?? money(prices[0].amount, prices[0].currency)}</strong>، وما بتدفع شي في الخطوة دي.</> : null}</p>
        <Flash sp={sp} />
        {!on ? <Notice tone="warning" title="الإهداء غير متاح حالياً">تابعنا، وحنفتحه قريباً بإذن الله. <Link href="/">الصفحة الرئيسية</Link></Notice>
          : u ? <Notice tone="warning" title="الإهداء لحسابات المعتمرين">حسابك الحالي من نوع آخر.</Notice>
            : <GiftComposer draft={draft} />}
      </div></section>
      {on ? (
        <section className="zs-sec alt"><div className="zs-wrap narrow">
          <h2>كيف بتوصل الهدية؟</h2>
          <ol className="nk-gift-steps zs-gift-how">
            <li>تجهّز البطاقة وتدفع من حسابك.</li>
            <li>ترسل ليه رابط الهدية على واتساب.</li>
            <li>هو يقدّم جوازه وصورته وبيانات الضامن، ويستلم التأشيرة. ولو ما بيعرف للموقع، قدّم إنت بالنيابة عنه.</li>
          </ol>
          <Notice tone="info" title="قبل ما تدفع">الهدية تأشيرة عمرة ومتابعتها، بالجواز السوداني. السفر والسكن ما داخلين فيها. {GIFT_TERMS} اسأله عن الضامن في السعودية أول، لأن التأشيرة ما بتتقدّم من غيره.</Notice>
        </div></section>
      ) : null}
    </>
  );
}
