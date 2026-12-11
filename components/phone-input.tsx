"use client";
import { useEffect, useRef, useState } from "react";
import { COUNTRY_CODES, matchCode } from "@/lib/phone";

const toLatin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** يفصل رقماً محفوظاً إلى رمز دولة + الرقم المحلي. رقم قديم بدون رمز يبقى بدون رمز (لازم يختاره) */
function split(v: string | null | undefined): { code: string; local: string } {
  let d = toLatin(String(v ?? "")).replace(/[^\d+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (d.startsWith("+")) {
    const c = matchCode(d.slice(1));
    if (c) return { code: c.code, local: d.slice(1 + c.code.length).replace(/^0+/, "") };
  }
  return { code: "", local: d.replace(/\D/g, "") };
}

/**
 * خانة الجوال: قائمة رمز الدولة (إجبارية) + الرقم. القيمة المرسلة: +رمز+رقم في حقل مخفي بنفس الاسم.
 */
export function PhoneInput({ id, name, required, disabled, defaultValue, describedBy, invalid }: {
  id: string; name: string; required?: boolean; disabled?: boolean; defaultValue?: string | null; describedBy?: string; invalid?: boolean;
}) {
  const init = split(defaultValue);
  const [code, setCode] = useState(init.code);
  const [local, setLocal] = useState(init.local);
  const [touched, setTouched] = useState(!!defaultValue && !init.code);
  const num = useRef<HTMLInputElement>(null);
  const sel = useRef<HTMLSelectElement>(null);

  const digits = local.replace(/\D/g, "").replace(/^0+/, "");
  const total = code.length + digits.length;
  const msg = !digits ? (required ? "اكتب رقم الهاتف." : null)
    : !code ? "اختر رمز الدولة — بدونه الرسائل بتمشي لرقم غلط."
    : total < 8 || total > 15 ? "الرقم ناقص أو زايد. راجعه."
    : null;
  const value = code && digits ? `+${code}${digits}` : "";

  useEffect(() => {
    num.current?.setCustomValidity(digits && msg ? msg : !digits && required ? "اكتب رقم الهاتف." : "");
    sel.current?.setCustomValidity(digits && !code ? "اختر رمز الدولة." : "");
  }, [msg, digits, code, required]);

  const onNumber = (raw: string) => {
    const t = toLatin(raw);
    // لصق رقم كامل (+966… أو 00966…): نختار الدولة تلقائياً
    const full = t.replace(/[^\d+]/g, "").replace(/^00/, "+");
    if (full.startsWith("+")) {
      const c = matchCode(full.slice(1));
      if (c) { setCode(c.code); setLocal(full.slice(1 + c.code.length).replace(/^0+/, "")); return; }
    }
    setLocal(t.replace(/[^\d\s-]/g, ""));
  };

  const show = touched && msg && digits ? msg : null;
  return (
    <>
      <div className={`nk-phone${show || invalid ? " is-bad" : ""}`} dir="ltr">
        <select ref={sel} className="nk-input nk-phone-cc" value={code} disabled={disabled} required={required || !!digits}
          aria-label="رمز الدولة" onChange={(e) => { setCode(e.target.value); setTouched(true); }}>
          <option value="">رمز الدولة</option>
          {COUNTRY_CODES.map((c) => <option key={c.code + c.name} value={c.code}>{c.flag} +{c.code} {c.name}</option>)}
        </select>
        <input ref={num} id={id} className="nk-input ltr" type="tel" inputMode="tel" autoComplete="tel-national" dir="ltr" disabled={disabled}
          value={local} placeholder={code === "966" ? "5XXXXXXXX" : code === "249" ? "9XXXXXXXX" : "الرقم"}
          aria-describedby={describedBy} aria-invalid={show || invalid ? true : undefined}
          onChange={(e) => onNumber(e.target.value)} onBlur={() => setTouched(true)} />
      </div>
      <input type="hidden" name={name} value={value} disabled={disabled} />
      {show ? <div className="nk-error" role="alert">{show}</div> : null}
    </>
  );
}
