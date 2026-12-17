import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { GIFT_TERMS, giftDraft, giftPrices } from "@/lib/gifts";
import { getSettings } from "@/lib/settings";
import { balances } from "@/lib/wallet";
import { PageHead } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { FormGuard } from "@/components/form-guard";
import { createGiftAction } from "@/app/actions/portal";

export const metadata = { title: "إهداء جديد" };

export default async function NewGift({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  if (u.account.kind !== "PILGRIM") redirect("/portal");
  const [s, prices, bals, draft] = await Promise.all([getSettings(), giftPrices(), balances(u.account.id), giftDraft()]);
  const has = (c: string) => bals.find((b) => b.currency === c)?.amount ?? 0;
  if (!s.giftsOn || !prices.length) return (<><PageHead title="إهداء جديد" /><Notice tone="warning" title="الإهداء غير متاح حالياً">تابعنا، وحنفتحه قريباً بإذن الله.</Notice></>);
  return (
    <>
      <PageHead title="إهداء جديد" sub="تأشيرة عمرة ومتابعتها، بالجواز السوداني. السفر والسكن ما داخلين في الهدية." />
      <Flash sp={sp} />
      {draft && !sp.error ? <Notice tone="success" title="بطاقتك محفوظة">باقي الاسم كما في الجواز والدفع.</Notice> : null}
      <form action={createGiftAction} className="card" style={{ maxWidth: 680 }}>
        <FormGuard storeKey="gift-new" />
        <Field label="اسم المُهدى له كما في الجواز" name="recipientName" required ltr autoComplete="off" placeholder="FATIMA MOHAMED ALI" hint="بالإنجليزي. التأشيرة بتطلع باسمه هو بس، فراجعه كويس." />
        <div className="grid g2">
          <Field label="الاسم على البطاقة" name="greetName" required defaultValue={draft?.greetName} placeholder="أمي الغالية" />
          <Field label="من" name="fromName" required defaultValue={draft?.fromName ?? u.name} />
        </div>
        <Field label="رسالتك (اختياري)" name="message" textarea defaultValue={draft?.message} placeholder="ربنا يتقبّل منك، وما تنسينا من دعواتك." />
        <Field label="الدفع من محفظة" name="currency" required defaultValue={prices.find((p) => has(p.currency) >= p.amount)?.currency ?? prices[0].currency}
          options={prices.map((p) => ({ value: p.currency, label: `${p.amount} ${p.currency} (رصيدك ${has(p.currency)})` }))}
          hint="لو رصيدك ما بيكفي، بنحفظ الإهداء وبيكتمل تلقائياً بعد ما يُعتمد الشحن." />
        <Notice tone="warning" title="قبل ما تدفع">{GIFT_TERMS} اسأله عن الضامن في السعودية أول، لأن التأشيرة ما بتتقدّم من غيره.</Notice>
        <label className="nk-check"><input type="checkbox" name="terms" required /> فهمت الشرط وموافق عليه</label>
        <div><Submit size="lg" confirm="راجعت اسم المُهدى له؟ ما بيتغير ولا بيُسترد المبلغ بعد الدفع.">ادفع وجهّز الهدية</Submit></div>
      </form>
    </>
  );
}
