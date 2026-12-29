"use client";
import { useEffect, useRef } from "react";

const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** نفس قواعد الخادم (lib/applicant.ts) — تُفحص قبل الإرسال */
const RULES: Record<string, (v: string) => string | null> = {
  guarantorIdNo: (v) => {
    const d = toLatin(v).replace(/\D/g, "");
    return !d || /^[12]\d{9}$/.test(d) ? null : "10 أرقام تبدأ بـ 1 (مواطن) أو 2 (مقيم).";
  },
  guarantorPhone: (v) => {
    const d = toLatin(v).replace(/\D/g, "");
    if (!d) return null;
    return /^(?:00966|966|0)?5\d{8}$/.test(d) ? null : "رقم سعودي مثل 05XXXXXXXX.";
  },
  passportNo: (v) => {
    const d = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!v.trim()) return null;
    if (/[^A-Za-z0-9\s-]/.test(v)) return "أحرف وأرقام لاتينية فقط.";
    return d.length >= 5 && d.length <= 15 ? null : "من 5 إلى 15 حرفاً ورقماً.";
  },
  recipientName: (v) => (!v.trim() || /^[A-Za-z' -]+$/.test(v.trim()) ? null : "بالأحرف اللاتينية فقط كما في الجواز."),
  fullName: (v) => (!v.trim() || /^[A-Za-z' -]+$/.test(v.trim()) ? null : "بالأحرف اللاتينية فقط كما في الجواز."),
};

const KEEP = 10 * 60 * 1000;

/**
 * يُوضع داخل الفورم: يفحص الحقول أثناء الكتابة ويمنع الإرسال لو في خطأ،
 * ويحفظ نسخة من المدخلات في المتصفح — لو رجع الخادم بخطأ تُستعاد تلقائياً.
 */
export function FormGuard({ storeKey }: { storeKey: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const key = `nk-form:${storeKey}`;
    const fields = () => Array.from(form.elements).filter((e): e is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement =>
      (e instanceof HTMLInputElement && (!["hidden", "file", "submit", "button", "password"].includes(e.type) || (e.type === "hidden" && "restore" in e.dataset))) || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement);

    const show = (el: HTMLInputElement, msg: string | null) => {
      el.setCustomValidity(msg ?? "");
      const box = el.closest(".nk-field") ?? el.parentElement;
      let tip = box?.querySelector<HTMLElement>(":scope > .nk-error[data-live]");
      if (msg) {
        if (!tip && box) { tip = document.createElement("div"); tip.className = "nk-error"; tip.dataset.live = "1"; tip.setAttribute("role", "alert"); box.appendChild(tip); }
        if (tip) tip.textContent = msg;
        box?.classList.add("nk-field-error");
        el.setAttribute("aria-invalid", "true");
      } else {
        tip?.remove();
        box?.classList.remove("nk-field-error");
        el.removeAttribute("aria-invalid");
      }
    };
    const check = (el: Element | null, loud = false) => {
      if (!(el instanceof HTMLInputElement) || !RULES[el.name] || el.disabled) return;
      const msg = RULES[el.name](el.value);
      // أثناء الكتابة: نخفي الخطأ فوراً لما يتصلّح، ونظهره عند مغادرة الحقل
      if (!msg || loud) show(el, msg);
      else el.setCustomValidity(msg);
    };

    // استعادة المدخلات بعد رجوع الخادم بخطأ
    const url = new URL(location.href);
    try {
      // بعد إنشاء مسودة يتغيّر المفتاح (new → رقم الطلب)، فنرجع لآخر إرسال
      const saved = JSON.parse(sessionStorage.getItem(key) || sessionStorage.getItem("nk-form:last") || "null") as { at: number; v: Record<string, string> } | null;
      if (saved && url.searchParams.has("error") && Date.now() - saved.at < KEEP) {
        for (const el of fields()) {
          if (el.disabled || !(el.name in saved.v)) continue;
          if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) continue;
          if (!el.value || el.value !== saved.v[el.name]) {
            el.value = saved.v[el.name];
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
            el.dispatchEvent(new Event("nk:set"));
          }
        }
      }
      if (!url.searchParams.has("error")) sessionStorage.removeItem(key);
      sessionStorage.removeItem("nk-form:last");
    } catch { /* تخزين المتصفح غير متاح */ }
    for (const el of fields()) check(el, !!(el as HTMLInputElement).value);

    const onInput = (e: Event) => check(e.target as Element);
    const onBlur = (e: Event) => check(e.target as Element, true);
    const onSubmit = (e: SubmitEvent) => {
      let first: HTMLInputElement | null = null;
      for (const el of fields()) {
        if (el instanceof HTMLInputElement && RULES[el.name] && !el.disabled) {
          const msg = RULES[el.name](el.value);
          show(el, msg);
          if (msg && !first) first = el;
        }
      }
      // زر "حفظ كمسودة" (formNoValidate) يمرّ: الخادم يحفظ الصحيح ويرجّع الخطأ
      const draft = (e.submitter as HTMLButtonElement | null)?.formNoValidate;
      if (first && !draft) {
        e.preventDefault();
        first.scrollIntoView({ block: "center", behavior: "smooth" });
        first.focus({ preventScroll: true });
        return;
      }
      try {
        const v: Record<string, string> = {};
        for (const el of fields()) if (el.name && !el.disabled) v[el.name] = el.value;
        const snap = JSON.stringify({ at: Date.now(), v });
        sessionStorage.setItem(key, snap);
        sessionStorage.setItem("nk-form:last", snap);
      } catch { /* ignore */ }
    };
    form.addEventListener("input", onInput);
    form.addEventListener("focusout", onBlur);
    form.addEventListener("submit", onSubmit, true);
    return () => {
      form.removeEventListener("input", onInput);
      form.removeEventListener("focusout", onBlur);
      form.removeEventListener("submit", onSubmit, true);
    };
  }, [storeKey]);

  return <span ref={ref} hidden />;
}
