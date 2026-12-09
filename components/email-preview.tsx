"use client";
import { useState } from "react";

const KINDS = [
  { key: "issued", label: "تأشيرة صدرت" },
  { key: "returned", label: "طلب أُرجع" },
  { key: "rejected", label: "طلب مرفوض" },
  { key: "processing", label: "قيد الإجراء" },
  { key: "welcome", label: "ترحيب بمورّد جديد" },
  { key: "reset", label: "استعادة كلمة المرور" },
  { key: "custom", label: "إشعار مخصص" },
  { key: "test", label: "رسالة التجربة" },
];

/** معاينة قالب البريد داخل الإعدادات */
export function EmailPreview() {
  const [kind, setKind] = useState("issued");
  return (
    <div className="nk-mailpv">
      <div className="nk-mailpv-tabs" role="tablist">
        {KINDS.map((k) => (
          <button key={k.key} type="button" role="tab" aria-selected={kind === k.key} className={kind === k.key ? "on" : ""} onClick={() => setKind(k.key)}>{k.label}</button>
        ))}
      </div>
      <iframe key={kind} title="معاينة البريد" src={`/api/admin/email-preview?kind=${kind}`} sandbox="" />
    </div>
  );
}
