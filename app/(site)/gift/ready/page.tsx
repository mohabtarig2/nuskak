import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getSettings, registerClosed } from "@/lib/settings";
import { GIFT_TERMS, giftDraft, giftPrices, NEW_GIFT } from "@/lib/gifts";
import { googleConfig } from "@/lib/google";
import { landingPrice } from "@/lib/landing-store";
import { money } from "@/lib/format";
import { Button, Notice } from "@/components/ui";
import { GoogleButton } from "@/components/google-button";
import { ScrollTop } from "@/components/site/scroll-top";
import { GiftCard } from "@/components/gift-card";

export const dynamic = "force-dynamic";
export const metadata = { title: "بطاقتك جاهزة", robots: { index: false } };

export default async function GiftReady() {
  const [s, u, prices, draft, google, regOff, price] = await Promise.all([getSettings(), currentUser(), giftPrices(), giftDraft(), googleConfig(), registerClosed(), landingPrice()]);
  if (!s.giftsOn || !prices.length || !draft) redirect("/gift");
  if (u) redirect(u.account?.kind === "PILGRIM" ? NEW_GIFT : "/gift");
  const next = encodeURIComponent(NEW_GIFT);
  return (
    <section className="zs-sec"><div className="zs-wrap zs-gift">
      <ScrollTop />
      <div className="zs-gift-card"><GiftCard to={draft.greetName} from={draft.fromName} message={draft.message} /></div>
      <div className="zs-gift-form">
        <h1 className="zs-gift-h">بطاقتك جاهزة</h1>
        <p>باقي تأكد الاسم كما في الجواز وتدفع <strong>{price ?? money(prices[0].amount, prices[0].currency)}</strong>. ادخل بحسابك عشان نحفظ الهدية ليك وتتابعها.</p>
        {regOff ? <><Notice tone="warning" title="التسجيل الجديد متوقف مؤقتاً">لو عندك حساب، ادخل وكمّل هديتك.</Notice><Button variant="primary" size="lg" block href={`/login?next=${next}`}>ادخل وكمّل الهدية</Button></>
          : google ? (
            <>
              <GoogleButton>كمّل بحساب Google</GoogleButton>
              <p className="zs-gift-alt">أو <Link href={`/register?next=${next}`}>سجّل بالبريد</Link>. عندك حساب؟ <Link href={`/login?next=${next}`}>ادخل</Link></p>
            </>
          ) : (
            <>
              <Button variant="primary" size="lg" block href={`/register?next=${next}`}>افتح حساب وكمّل</Button>
              <p className="zs-gift-alt">عندك حساب؟ <Link href={`/login?next=${next}`}>ادخل</Link></p>
            </>
          )}
        <p className="zs-gift-alt">{GIFT_TERMS}</p>
        <p><Link href="/gift">عدّل البطاقة</Link></p>
      </div>
    </div></section>
  );
}
