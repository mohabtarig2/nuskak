"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useFormStatus } from "react-dom";
import { useState, type ReactNode } from "react";
import { askConfirm } from "./confirm-dialog";

export function NavLink({ href, children, exact }: { href: string; children: ReactNode; exact?: boolean }) {
  const path = usePathname();
  const on = exact ? path === href : path === href || path.startsWith(href + "/");
  return <Link href={href} aria-current={on ? "page" : undefined}>{children}</Link>;
}

/** زر إرسال مع حالة انتظار، وتأكيد اختياري للأفعال التي لا رجعة فيها */
export function Submit({ children, variant = "primary", size = "md", confirm, block, disabled, name, value, noValidate }: {
  children: ReactNode; variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg"; confirm?: string; block?: boolean; disabled?: boolean; name?: string; value?: string;
  /** حفظ مسودة: بدون فحص الحقول الإلزامية */
  noValidate?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} formNoValidate={noValidate} aria-busy={pending || undefined}
      className={`nk-btn nk-btn-${variant} nk-btn-${size}${block ? " nk-btn-block" : ""}`}
      onClick={(e) => {
        const btn = e.currentTarget;
        // قيمة الزر المضغوط (intent=submit / draft) لا تصل للسيرفر أحياناً مع server actions،
        // فيتحفظ الطلب مسودة بدل الإرسال. نكتبها في حقل مخفي داخل الفورم لتصل دائماً.
        const form = btn.form;
        if (form && name) {
          let hidden = form.querySelector<HTMLInputElement>(`input[type=hidden][data-submitter="${name}"]`);
          if (!hidden) {
            hidden = document.createElement("input");
            hidden.type = "hidden";
            hidden.name = name;
            hidden.dataset.submitter = name;
            form.appendChild(hidden);
          }
          hidden.value = value ?? "";
        }
        if (confirm && btn.dataset.confirmed !== "1") {
          // نوقف الإرسال، نسأل في نافذة التأكيد، ولو وافق نعيد الإرسال بنفس الزر
          e.preventDefault();
          void askConfirm(confirm).then((yes) => {
            if (!yes || !btn.form) return;
            btn.dataset.confirmed = "1";
            btn.form.requestSubmit(btn); // يفحص الحقول بنفسه إلا لو الزر formNoValidate
            delete btn.dataset.confirmed;
          });
          return;
        }
      }}>
      {pending ? <><span className="spin" aria-hidden /> جارٍ الحفظ…</> : children}
    </button>
  );
}

const QUESTIONS = [
  { key: "deported", q: "هل سبق إبعاد المتقدم أو ترحيله من المملكة العربية السعودية؟", block: "لا يمكن التقديم لمن عليه إبعاد. الطلب لن يُرسل ولن يُخصم أي مبلغ." },
  { key: "activeVisa", q: "هل لدى المتقدم تأشيرة عمرة سابقة لم تنتهِ صلاحيتها بعد؟", block: "لا يمكن إصدار تأشيرة عمرة جديدة قبل انتهاء صلاحية التأشيرة الحالية." },
] as const;

type Elig = { deported: boolean | null; activeVisa: boolean | null; ack: boolean };

/**
 * أسئلة الأهلية الإلزامية — الصياغة هي الدليل عند أي نزاع، لا تختصرها.
 * يكتب الإجابات في حقول مخفية: elig_deported, elig_activeVisa, elig_ack.
 * زر الإرسال المرتبط (submitId) يبقى معطّلاً حتى تكون الأهلية مكتملة.
 */
export function EligibilityCheck({ title, defaultValue, agencyName, submitLabel, draftLabel, extra }: { title?: string; defaultValue?: Elig; agencyName?: string | null; submitLabel: string; draftLabel?: string; extra?: ReactNode }) {
  const [v, set] = useState<Elig>(defaultValue ?? { deported: null, activeVisa: null, ack: false });
  const upd = (k: keyof Elig, val: boolean) => set((o) => ({ ...o, [k]: val, ...(k !== "ack" ? { ack: false } : {}) }));
  const blocked = QUESTIONS.filter((q) => v[q.key] === true);
  const answered = v.deported !== null && v.activeVisa !== null && !blocked.length;
  const eligible = v.deported === false && v.activeVisa === false && v.ack;
  return (
    <>
      <fieldset className="nk-elig">
        <legend className="nk-elig-title">{title ?? "شروط التقديم"}</legend>
        {QUESTIONS.map((q) => (
          <div key={q.key} className="nk-elig-q" role="radiogroup" aria-labelledby={`el-${q.key}`}>
            <div id={`el-${q.key}`} className="nk-elig-text">{q.q}</div>
            <div className="nk-elig-opts">
              {([[false, "لا"], [true, "نعم"]] as const).map(([val, l]) => (
                <label key={String(val)} className={`nk-choice${v[q.key] === val ? " is-on" : ""}`}>
                  <input type="radio" name={`elig_${q.key}`} value={String(val)} checked={v[q.key] === val} onChange={() => upd(q.key, val)} /> {l}
                </label>
              ))}
            </div>
          </div>
        ))}
        {blocked.map((q) => (
          <div key={q.key} className="nk-notice nk-notice-danger" role="alert">
            <div className="nk-notice-title">المتقدم غير مؤهل</div>
            <div className="nk-notice-body">{q.block}</div>
          </div>
        ))}
        {answered ? (
          <label className="nk-ack">
            <input type="checkbox" name="elig_ack" value="true" checked={v.ack} onChange={(e) => upd("ack", e.target.checked)} />
            <span>
              {agencyName ? `نقرّ باسم ${agencyName} ` : "أقرّ "}بأن البيانات صحيحة، وأن المتقدم ليس عليه إبعاد. إذا دخل الطلب نظام العمرة ورُفض لأي سبب، <strong>لا يُسترجع المبلغ</strong>.
            </span>
          </label>
        ) : null}
      </fieldset>
      {extra}
      <div className="row">
        <Submit size="lg" name="intent" value="submit" disabled={!eligible}>{submitLabel}</Submit>
        {draftLabel ? <Submit variant="secondary" size="lg" name="intent" value="draft" noValidate>{draftLabel}</Submit> : null}
      </div>
      {!eligible ? <p className="caption">زر الإرسال يتفعّل بعد الإجابة على الشروط والإقرار. لا يُخصم أي مبلغ قبلها.</p> : null}
    </>
  );
}

/** نزّل البطاقة صورة + انسخ رقم الحساب */
export function BankCardActions({ targetId, copyText, fileName }: { targetId: string; copyText?: string | null; fileName: string }) {
  const [msg, setMsg] = useState("");
  async function download() {
    const el = document.getElementById(targetId);
    if (!el) return;
    const { toPng } = await import("html-to-image");
    const url = await toPng(el, { pixelRatio: 2, cacheBust: true });
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName}.png`;
    a.click();
  }
  async function copy() {
    if (!copyText) return;
    try { await navigator.clipboard.writeText(copyText); setMsg("تم النسخ"); } catch { setMsg("انسخ يدوياً"); }
    setTimeout(() => setMsg(""), 2000);
  }
  return (
    <div className="nk-bank-actions">
      <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" onClick={download}>نزّل البطاقة صورة</button>
      {copyText ? <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" onClick={copy}>{msg || "انسخ رقم الحساب"}</button> : null}
    </div>
  );
}

/** «تأكدت من المبلغ» قبل ظهور زر رفع الإشعار — شاشة الشحن بالجنيه */
export function ConfirmGate({ label, children }: { label: string; children: ReactNode }) {
  const [ok, setOk] = useState(false);
  return (
    <>
      <label className="nk-check"><input type="checkbox" name="sdg_confirmed" value="true" checked={ok} onChange={(e) => setOk(e.target.checked)} /> {label}</label>
      {ok ? children : null}
    </>
  );
}

export function PrintButton() {
  return <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm no-print" onClick={() => window.print()}>اطبع</button>;
}
