"use client";
import { useState } from "react";
import { GiftCard } from "@/components/gift-card";
import { Submit } from "@/components/client";
import { giftDraftAction } from "@/app/actions/auth";

const WHO = ["أمي الغالية", "أبوي الغالي", "أختي", "أخوي", "حبوبتي", "جدي", "زوجتي", "زوجي", "ود خالي", "بنت خالي", "ابن أختي", "بنت أختي", "صديقي", "صديقتي"];

/** البطاقة تتغير قدام الزائر مع الكتابة، بدون دخول */
export function GiftComposer({ draft }: { draft: { greetName: string; fromName: string; message: string } | null }) {
  const [to, setTo] = useState(draft?.greetName ?? "");
  const [from, setFrom] = useState(draft?.fromName ?? "");
  const [msg, setMsg] = useState(draft?.message ?? "");
  return (
    <div className="zs-gift">
      <div className="zs-gift-card"><GiftCard to={to || "أمي الغالية"} from={from || "اسمك"} message={msg || "ربنا يتقبّل منك، وما تنسينا من دعواتك."} /></div>
      <form action={giftDraftAction} className="zs-gift-form">
        <div className="nk-field">
          <label className="nk-label" htmlFor="g-to">لمين الهدية؟</label>
          <div className="zs-gift-who" role="group" aria-label="اختيارات سريعة">{WHO.map((w) => <button key={w} type="button" aria-pressed={to === w} onClick={() => setTo(w)}>{w}</button>)}</div>
          <input id="g-to" name="greetName" className="nk-input" required maxLength={40} value={to} onChange={(e) => setTo(e.target.value)} placeholder="أو اكتب الاسم" autoComplete="off" />
        </div>
        <div className="nk-field">
          <label className="nk-label" htmlFor="g-from">من منو؟</label>
          <input id="g-from" name="fromName" className="nk-input" required maxLength={40} value={from} onChange={(e) => setFrom(e.target.value)} placeholder="اسمك" autoComplete="given-name" />
        </div>
        <div className="nk-field">
          <label className="nk-label" htmlFor="g-msg">رسالتك (اختياري)</label>
          <textarea id="g-msg" name="message" className="nk-input" maxLength={300} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="ربنا يتقبّل منك، وما تنسينا من دعواتك." />
        </div>
        <Submit block size="lg">جهّز الهدية</Submit>
      </form>
    </div>
  );
}
