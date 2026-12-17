"use client";
import { useEffect, useRef, useState } from "react";
import { Field, Notice } from "./ui";
import { Submit } from "./client";
import { FormGuard } from "./form-guard";
import { GiftCard } from "./gift-card";
import { createGiftAction } from "@/app/actions/portal";

type Price = { currency: string; amount: number; has: number };
const fmt = (n: number, c: string) => `${n.toLocaleString("en-US")} ${c === "SAR" ? "ريال" : c === "AED" ? "درهم" : c}`;

/** نموذج الإهداء، والبطاقة جنبه تتغير مع الكتابة. الزر يقول الخطوة الجاية: دفع، أو شحن الرصيد */
export function GiftForm({ prices, draft, terms }: { prices: Price[]; draft: { greetName?: string; fromName: string; message?: string }; terms: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const start = (prices.find((p) => p.has >= p.amount) ?? prices[0]).currency;
  const [v, setV] = useState({ greetName: draft.greetName ?? "", fromName: draft.fromName, message: draft.message ?? "", currency: start });
  const read = () => {
    if (!ref.current) return;
    const d = new FormData(ref.current), s = (k: string) => String(d.get(k) ?? "");
    setV({ greetName: s("greetName"), fromName: s("fromName"), message: s("message"), currency: s("currency") });
  };
  useEffect(read, []); // ما يعبّيه المتصفح أو FormGuard قبل التحميل
  const p = prices.find((x) => x.currency === v.currency) ?? prices[0];
  const short = Math.max(0, Math.round((p.amount - p.has) * 100) / 100);
  return (
    <div className="nk-gift-make">
      <div className="nk-gift-live"><GiftCard to={v.greetName.trim() || "أمي الغالية"} from={v.fromName.trim() || "اسمك"} message={v.message.trim() || null} /></div>
      <form ref={ref} action={createGiftAction} onInput={read} onChange={read} className="card">
        <FormGuard storeKey="gift-new" />
        <Field label="اسم المُهدى له كما في الجواز" name="recipientName" required ltr autoComplete="off" placeholder="FATIMA MOHAMED ALI" hint="بالإنجليزي. التأشيرة بتطلع باسمه هو بس، فراجعه كويس." />
        <div className="grid g2">
          <Field label="الاسم على البطاقة" name="greetName" required defaultValue={draft.greetName} placeholder="أمي الغالية" />
          <Field label="من" name="fromName" required defaultValue={draft.fromName} />
        </div>
        <Field label="رسالتك (اختياري)" name="message" textarea defaultValue={draft.message} placeholder="ربنا يتقبّل منك، وما تنسينا من دعواتك." />
        <Field label="الدفع من محفظة" name="currency" required defaultValue={start} options={prices.map((x) => ({ value: x.currency, label: x.currency === "SAR" ? "الريال السعودي" : "الدرهم الإماراتي" }))} />
        <dl className="nk-gift-sum" aria-live="polite">
          <div><dt>سعر الهدية</dt><dd>{fmt(p.amount, p.currency)}</dd></div>
          <div><dt>رصيدك</dt><dd>{fmt(p.has, p.currency)}</dd></div>
          {short ? <div className="due"><dt>باقي تشحن</dt><dd>{fmt(short, p.currency)}</dd></div> : null}
        </dl>
        <Notice tone="warning" title="قبل ما تدفع">{terms} اسأله عن الضامن في السعودية أول، لأن التأشيرة ما بتتقدّم من غيره.</Notice>
        <label className="nk-check"><input type="checkbox" name="terms" required /> فهمت الشرط وموافق عليه</label>
        <Submit block size="lg" confirm="راجعت اسم المُهدى له؟ ما بيتغير ولا بيُسترد المبلغ بعد الدفع.">{short ? "التالي: اشحن الرصيد" : "ادفع وجهّز الهدية"}</Submit>
      </form>
    </div>
  );
}
