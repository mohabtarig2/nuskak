"use client";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ferryReceiptAction, type BookResult } from "@/app/actions/ferry";
import { FileDrop } from "@/components/upload";
import { money } from "@/lib/ferry";

type Acc = { id: string; label: string };

/** إشعار تحويل الجنيه: لو انتهت مدة التثبيت والسعر اتغيّر، بنعرض الجديد ونطلب التأكيد قبل الإرسال */
export function FerryReceiptForm({ id, accounts }: { id: string; accounts: Acc[] }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [res, setRes] = useState<BookResult | null>(null);
  const [pending, start] = useTransition();

  function submit(confirm?: number) {
    if (!form.current?.reportValidity()) return;
    const fd = new FormData(form.current);
    if (confirm !== undefined) fd.set("confirmTotal", String(confirm));
    start(async () => {
      const r = await ferryReceiptAction(fd);
      if (r.ok) { router.push(r.to); router.refresh(); } else setRes(r);
    });
  }

  return (
    <form ref={form} className="stack-6" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input type="hidden" name="id" value={id} />
      <div className="nk-field">
        <div className="nk-label">حوّلت لياتو حساب؟ <span className="nk-req">*</span></div>
        <div className="stack-6">
          {accounts.map((a, i) => <label key={a.id} className="nk-check"><input type="radio" name="receivingAccountId" value={a.id} required defaultChecked={i === 0 && accounts.length === 1} /> {a.label}</label>)}
        </div>
      </div>
      <FileDrop kind="receipt" name="receiptFileId" label="إشعار التحويل" required />
      <div className="nk-field"><label className="nk-label" htmlFor="fr-ref">رقم العملية (اختياري)</label><input id="fr-ref" className="nk-input" dir="ltr" name="transferRef" /></div>
      {res && !res.ok && "message" in res ? <div className="nk-notice nk-notice-danger" role="alert"><div className="nk-notice-body">{res.message}</div></div> : null}
      {res && !res.ok && "changed" in res ? (
        <div className="nk-notice nk-notice-warning" role="alert">
          <div className="nk-notice-title">مدة تثبيت السعر انتهت، والسعر اتغيّر</div>
          <div className="nk-notice-body stack-6">
            <div>كان <s>{money(res.changed.old, "SDG")}</s>، وهسي <b>{money(res.changed.now, "SDG")}</b>. لو حوّلت المبلغ القديم، حوّل الفرق قبل ما ترسل.</div>
            <div><button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={pending} onClick={() => submit(res.changed.now)}>موافق، أرسل بالسعر الجديد</button></div>
          </div>
        </div>
      ) : null}
      <button type="submit" className="nk-btn nk-btn-primary" disabled={pending}>{pending ? "لحظة…" : "أرسل الإشعار"}</button>
    </form>
  );
}
