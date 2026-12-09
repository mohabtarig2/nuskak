"use client";
import { useState } from "react";
import { Landmark, Smartphone, Wallet, Zap, type LucideIcon } from "lucide-react";
import { BankAccountCard } from "./ui";
import { Submit } from "./client";

const TYPES: { value: string; icon: LucideIcon; hint: string }[] = [
  { value: "حساب بنكي", icon: Landmark, hint: "تحويل بنكي / IBAN" },
  { value: "بنكك", icon: Smartphone, hint: "تطبيق بنك الخرطوم" },
  { value: "فوري", icon: Zap, hint: "تحويل فوري" },
  { value: "أوكاش", icon: Smartphone, hint: "محفظة أوكاش" },
  { value: "محفظة إلكترونية", icon: Wallet, hint: "أي محفظة أخرى" },
];
const CURRENCIES = [{ value: "SAR", label: "ريال سعودي" }, { value: "AED", label: "درهم إماراتي" }, { value: "SDG", label: "جنيه سوداني" }];

export type BankValues = { id?: string; type?: string; currency?: string; bankName?: string; holderName?: string; accountNumber?: string | null; iban?: string | null; phone?: string | null; branch?: string | null; note?: string | null };

function Input({ label, name, value, set, required, ltr, hint, placeholder }: { label: string; name: keyof BankValues; value: string; set: (k: keyof BankValues, v: string) => void; required?: boolean; ltr?: boolean; hint?: string; placeholder?: string }) {
  const id = `bank-${name}`;
  return (
    <div className="nk-field">
      <label htmlFor={id} className="nk-label">{label}{required ? <span className="nk-req" aria-hidden> *</span> : null}</label>
      <input id={id} name={name} className={`nk-input${ltr ? " ltr" : ""}`} dir={ltr ? "ltr" : undefined} value={value} required={required} placeholder={placeholder}
        onChange={(e) => set(name, e.target.value)} autoComplete="off" />
      {hint ? <div className="nk-hint">{hint}</div> : null}
    </div>
  );
}

/** إضافة / تعديل حساب استلام: النوع والعملة بطاقات، والحقول في أقسام، ومعاينة حية لما يراه العميل */
export function BankForm({ action, initial, cancelHref }: { action: (fd: FormData) => Promise<void>; initial?: BankValues; cancelHref?: string }) {
  const [v, setV] = useState<Required<{ [K in keyof BankValues]: string }>>({
    id: initial?.id ?? "", type: initial?.type ?? "حساب بنكي", currency: initial?.currency ?? "SAR", bankName: initial?.bankName ?? "", holderName: initial?.holderName ?? "",
    accountNumber: initial?.accountNumber ?? "", iban: initial?.iban ?? "", phone: initial?.phone ?? "", branch: initial?.branch ?? "", note: initial?.note ?? "",
  });
  const set = (k: keyof BankValues, val: string) => setV((o) => ({ ...o, [k]: val }));
  const bank = v.type === "حساب بنكي";
  return (
    <form action={action} className="nk-bankform">
      <input type="hidden" name="op" value="save" />
      {v.id ? <input type="hidden" name="id" value={v.id} /> : null}
      <div className="nk-bankform-fields">
        <fieldset className="nk-bankform-sec">
          <legend>نوع الحساب</legend>
          <div className="nk-tiles">
            {TYPES.map((t) => (
              <label key={t.value} className={`nk-tile${v.type === t.value ? " is-on" : ""}`}>
                <input type="radio" name="type" value={t.value} checked={v.type === t.value} onChange={() => set("type", t.value)} />
                <t.icon size={22} strokeWidth={1.8} aria-hidden />
                <span className="nk-tile-t">{t.value}</span>
                <span className="nk-tile-h">{t.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="nk-bankform-sec">
          <legend>العملة</legend>
          <div className="nk-seg" role="radiogroup">
            {CURRENCIES.map((c) => (
              <label key={c.value} className={v.currency === c.value ? "is-on" : undefined}>
                <input type="radio" name="currency" value={c.value} checked={v.currency === c.value} onChange={() => set("currency", c.value)} required />
                <span className="num">{c.value}</span> {c.label}
              </label>
            ))}
          </div>
          <p className="nk-hint">يظهر الحساب للعملاء الذين يشحنون بهذه العملة فقط.</p>
        </fieldset>
        <fieldset className="nk-bankform-sec">
          <legend>بيانات الحساب</legend>
          <div className="grid g2">
            <Input label={bank ? "اسم البنك" : "اسم الخدمة"} name="bankName" value={v.bankName} set={set} required placeholder={bank ? "مثلاً: مصرف الراجحي" : v.type} />
            <Input label="اسم صاحب الحساب" name="holderName" value={v.holderName} set={set} required hint="كما يظهر للمحوّل عند التحويل." />
            <Input label={bank ? "رقم الحساب" : "رقم الحساب / المحفظة"} name="accountNumber" value={v.accountNumber} set={set} ltr />
            {bank ? <Input label="IBAN" name="iban" value={v.iban} set={set} ltr placeholder="SA00 0000 0000 0000 0000 0000" /> : <Input label="رقم الهاتف" name="phone" value={v.phone} set={set} ltr placeholder="+249…" />}
            {bank ? <Input label="الفرع" name="branch" value={v.branch} set={set} /> : null}
            {bank ? <Input label="رقم الهاتف (اختياري)" name="phone" value={v.phone} set={set} ltr /> : null}
          </div>
          {!bank ? <><input type="hidden" name="iban" value="" /><input type="hidden" name="branch" value="" /></> : null}
        </fieldset>
        <fieldset className="nk-bankform-sec">
          <legend>ملاحظة للعميل <span className="caption">(اختياري)</span></legend>
          <textarea name="note" className="nk-input" rows={2} value={v.note} onChange={(e) => set("note", e.target.value)} placeholder="مثلاً: اكتب رقم طلبك في وصف التحويل." />
        </fieldset>
        <div className="row"><Submit>{v.id ? "احفظ التعديل" : "أضف الحساب"}</Submit>{cancelHref ? <a className="nk-btn nk-btn-ghost" href={cancelHref}>إلغاء</a> : null}</div>
      </div>
      <aside className="nk-bankform-preview" aria-label="معاينة">
        <div className="caption">هكذا يراه العميل في شاشة الشحن</div>
        <BankAccountCard type={v.type} bankName={v.bankName || (bank ? "اسم البنك" : v.type)} accountName={v.holderName || "اسم صاحب الحساب"} accountNumber={v.accountNumber || null}
          iban={bank ? v.iban || null : null} phone={v.phone || null} branch={bank ? v.branch || null : null} currency={v.currency} note={v.note || null} />
      </aside>
    </form>
  );
}
