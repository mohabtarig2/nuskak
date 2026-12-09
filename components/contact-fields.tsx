"use client";
import { useState } from "react";
import { Field } from "./ui";

/**
 * بريد ورقم المتقدم. افتراضياً يُستخدم رقم الواتساب وبريد الحساب (الوكالة أو المعتمر)
 * عشان ما يكتبهم في كل طلب. إلغاء الصح يفتح الحقول لكتابة بريد أو رقم مختلف.
 */
export function ContactFields({ account, email, phone, isNew }: {
  account: { email: string | null; phone: string | null };
  email: string | null;
  phone: string | null;
  isNew: boolean;
}) {
  const same = (email ?? "") === (account.email ?? "") && (phone ?? "") === (account.phone ?? "");
  const [useAccount, setUseAccount] = useState(isNew || same || (!email && !phone));

  return (
    <>
      <label className="nk-check span-all">
        <input type="checkbox" checked={useAccount} onChange={(e) => setUseAccount(e.target.checked)} />
        <span>
          استخدم رقم الواتساب والبريد المسجّلين في الحساب
          {useAccount ? (
            <span className="caption ltr nk-contact-use">{[account.phone, account.email].filter(Boolean).join(" · ")}</span>
          ) : null}
        </span>
      </label>
      {useAccount ? (
        <>
          <input type="hidden" name="email" value={account.email ?? ""} />
          <input type="hidden" name="phone" value={account.phone ?? ""} />
        </>
      ) : (
        <>
          <Field label="البريد الإلكتروني" name="email" type="email" ltr star defaultValue={same ? null : email} hint="للمتقدم نفسه." />
          <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" ltr star defaultValue={same ? null : phone} placeholder="+249..." hint="مع رمز الدولة." />
        </>
      )}
    </>
  );
}
