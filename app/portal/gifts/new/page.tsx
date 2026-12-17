import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { GIFT_TERMS, giftDraft, giftPrices } from "@/lib/gifts";
import { getSettings } from "@/lib/settings";
import { balances } from "@/lib/wallet";
import { PageHead } from "@/components/shell";
import { Flash, Notice } from "@/components/ui";
import { GiftForm } from "@/components/gift-form";
import { GiftSteps } from "@/components/gift-steps";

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
      <GiftSteps at={1} />
      <Flash sp={sp} />
      {draft && !sp.error ? <Notice tone="success" title="بطاقتك محفوظة">اكتب اسمه كما في الجواز، وكمّل للخطوة الجاية.</Notice> : null}
      <GiftForm prices={prices.map((p) => ({ ...p, has: has(p.currency) }))} draft={{ greetName: draft?.greetName, fromName: draft?.fromName ?? u.name, message: draft?.message }} terms={GIFT_TERMS} />
    </>
  );
}
