"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";

/** آخر نافذة أُرسل منها فورم — بالاسم لا بالموضع، لأن React ممكن ينقل الحالة بين النوافذ بعد رجوع الخادم */
let lastSent: string | null = null;

/**
 * زر يفتح نافذة فيها فورم الإجراء (السبب، المبلغ…) بدل ما الفورم ياخد مساحة في الصفحة.
 * بعد الإرسال: لو نجح تقفل النافذة، ولو رجع خطأ تبقى مفتوحة والخطأ ظاهر فيها.
 */
export function ActionDialog({ label, title, desc, icon, variant = "secondary", size = "sm", tone, wide, children }: {
  label: ReactNode;
  title?: string;
  desc?: ReactNode;
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  /** لون رأس النافذة */
  tone?: "danger" | "default";
  wide?: boolean;
  children: ReactNode;
}) {
  const myId = title ?? (typeof label === "string" ? label : "");
  const dlg = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sp = useSearchParams();
  const qs = sp.toString();
  const error = sp.get("error");

  const close = () => {
    const d = dlg.current;
    if (!d) return;
    d.classList.remove("in");
    setTimeout(() => { try { d.close(); } catch { /* مقفولة */ } setOpen(false); }, 140);
  };
  const show = (keepErr = false) => {
    if (!keepErr) setErr(null);
    setOpen(true);
  };
  // نفتح النافذة بعد ما تُرسم فعلاً (setOpen ممكن يتأخر داخل تحديث الصفحة)
  useEffect(() => {
    const d = dlg.current;
    if (!open || !d || d.open) return;
    d.showModal();
    requestAnimationFrame(() => d.classList.add("in"));
    d.querySelector<HTMLElement>("textarea, input:not([type=hidden]):not([type=checkbox]), select")?.focus();
  }, [open]);

  // رجع الخادم بعد الإرسال: النافذة اللي أرسلت تبقى مفتوحة بالخطأ لو في خطأ، وكل الباقي يقفل
  // يشتغل عند التركيب كمان: الخادم ممكن يعيد بناء النوافذ من الصفر بعد الإرسال
  useEffect(() => {
    if (lastSent === myId && error) { setErr(error); show(true); }
    else if (dlg.current?.open || open) close();
    if (lastSent) setTimeout(() => { lastSent = null; }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs]);

  return (
    <>
      <button type="button" className={`nk-btn nk-btn-${variant} nk-btn-${size}`} onClick={() => show()} aria-haspopup="dialog">
        {icon}{label}
      </button>
      {open ? (
        <dialog ref={dlg} className={`nk-dlg${wide ? " is-wide" : ""}`} dir="rtl" aria-label={title ?? (typeof label === "string" ? label : undefined)}
          onCancel={(e) => { e.preventDefault(); close(); }}
          onClick={(e) => { if (e.target === dlg.current) close(); }}
          onSubmit={() => { lastSent = myId; setErr(null); }}>
          <div className="nk-dlg-box">
            <div className={`nk-dlg-head${tone === "danger" || variant === "danger" ? " is-danger" : ""}`}>
              <h3>{title ?? label}</h3>
              <button type="button" className="nk-dlg-x" onClick={close} aria-label="إغلاق"><X size={18} aria-hidden /></button>
            </div>
            <div className="nk-dlg-body">
              {err ? <div className="nk-notice nk-notice-danger" role="alert">{err}</div> : null}
              {desc ? <p className="caption">{desc}</p> : null}
              {children}
            </div>
          </div>
        </dialog>
      ) : null}
    </>
  );
}

/** صف أزرار الإجراءات */
export function ActionBar({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <div className="nk-actionbar" role="group" aria-label={label}>
      {label ? <span className="nk-actionbar-k">{label}</span> : null}
      <div className="nk-actionbar-btns">{children}</div>
    </div>
  );
}
