"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { DateParts, judge, type DateCheck } from "./date-parts";

/* ─────────────────────────────────────────────
 * تواريخ الجواز: حقل يوم/شهر/سنة عادي، وجنب العنوان مصدر التاريخ
 * (MRZ أو نص الصفحة أو يدوي) وعلامة ✓ خضراء لما يكون التاريخ صحيحاً.
 * ───────────────────────────────────────────── */

type Src = "mrz" | "page" | "manual";
type Key = "birthDate" | "passportIssuedAt" | "passportExpiry";
const SRC_LABEL: Record<Src, string> = { mrz: "من MRZ", page: "من نص الصفحة", manual: "يدوي" };
// مصدر كل تاريخ عند القراءة الآلية
const OCR_SRC: Record<Key, Src> = { birthDate: "mrz", passportExpiry: "mrz", passportIssuedAt: "page" };

const parts = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? { y: m[1], m: m[2], d: m[3] } : null; };
const slash = (iso: string) => { const p = parts(iso); return p ? `${p.d}/${p.m}/${p.y}` : ""; };

function age(iso: string) {
  const p = parts(iso)!;
  const now = new Date();
  let a = now.getFullYear() - +p.y;
  if (now.getMonth() + 1 < +p.m || (now.getMonth() + 1 === +p.m && now.getDate() < +p.d)) a--;
  return a;
}

function DateField({ k, label, check, initial, initialSrc, disabled, flag, required }: {
  k: Key; label: string; check: DateCheck; initial: string; initialSrc: Src | null; disabled?: boolean; flag?: boolean; required?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [src, setSrc] = useState<Src | null>(initial ? initialSrc ?? "manual" : null);
  const [ocr, setOcr] = useState<string | null>(null); // القيمة كما قُرئت آلياً
  const [unsure, setUnsure] = useState(false);
  const ocrRef = useRef<string | null>(null);

  useEffect(() => {
    const onRead = (e: Event) => {
      const d = (e as CustomEvent<{ fields: Record<string, string>; unsure: string[] } | null>).detail;
      if (!d || !d.fields[k]) return;
      ocrRef.current = d.fields[k];
      setOcr(d.fields[k]);
      setSrc(OCR_SRC[k]);
      setUnsure(d.unsure.includes(k));
    };
    window.addEventListener("nk:passport-read", onRead);
    return () => window.removeEventListener("nk:passport-read", onRead);
  }, [k]);

  const onValue = (iso: string) => {
    setValue(iso);
    const o = ocrRef.current;
    if (!o) { if (iso && iso !== initial) setSrc("manual"); return; }
    if (iso === o) setSrc(OCR_SRC[k]);
    else if (iso) {
      setSrc((s) => { if (s !== "manual") window.dispatchEvent(new CustomEvent("nk:field-manual", { detail: k })); return "manual"; });
      setUnsure(false);
    }
  };

  const p = value ? parts(value) : null;
  const j = p ? judge(p.d, p.m, p.y, check) : null;
  const good = !!j?.iso && !j.error;

  return (
    <div className={`nk-field nk-pdate${good ? " is-good" : ""}`}>
      <label htmlFor={`f-${k}`} className="nk-label nk-pdate-label">
        <span className={flag ? "field-flag" : undefined}>{label}</span>
        {required ? <span className="nk-req" aria-hidden> *</span> : null}
        <span className="nk-pdate-meta">
          {src && value ? <span className={`nk-pdate-src is-${src}`}>{SRC_LABEL[src]}</span> : null}
          {good ? <span className="nk-pdate-ok" aria-label="التاريخ صحيح"><Check size={12} strokeWidth={3.5} aria-hidden /></span> : null}
        </span>
      </label>
      <DateParts id={`f-${k}`} name={k} defaultValue={initial || null} required={required} disabled={disabled} check={check} onValue={onValue} />
      {good && k === "birthDate" ? <div className="nk-hint">العمر {age(value)} سنة</div> : null}
      {good && k === "passportIssuedAt" && src === "page" ? <div className="nk-hint">مقروء من نص الصفحة. قارنه بعينك مع الصورة.</div> : null}
      {unsure && src !== "manual" ? <div className="nk-date-msg is-warn">رقم التحقق في سطر MRZ ما تطابق، راجعه مع الصورة.</div> : null}
      {ocr && src === "manual" && OCR_SRC[k] === "mrz" ? (
        <div className="nk-date-msg is-warn">يختلف عن المقروء من MRZ (<span dir="ltr" className="num">{slash(ocr)}</span>). خلّيه كدا فقط لو الصورة تقول كذا.</div>
      ) : null}
    </div>
  );
}

/** التواريخ الثلاثة في فورم الطلب */
export function PassportDates({ values, sources, editable, flagged, required = true }: {
  values: Partial<Record<Key, string | null>>;
  /** مصدر القيم المحفوظة (fieldSources): ocr ← حسب نوع التاريخ */
  sources?: Partial<Record<Key, string>>;
  /** التواريخ المسموح تعديلها (عند الإرجاع: المحددة فقط) */
  editable: readonly Key[];
  /** التواريخ اللي أرجعتها الإدارة للتعديل */
  flagged: readonly Key[];
  required?: boolean;
}) {
  const src = (k: Key): Src | null => (sources?.[k] === "ocr" ? OCR_SRC[k] : sources?.[k] ? "manual" : null);
  const fields: [Key, string, DateCheck][] = [["birthDate", "تاريخ الميلاد", "birth"], ["passportIssuedAt", "تاريخ إصدار الجواز", "issue"], ["passportExpiry", "تاريخ انتهاء الجواز", "expiry"]];
  return (
    <>
      {fields.map(([k, label, check]) => (
        <DateField key={k} k={k} label={label} check={check} initial={values[k] ?? ""} initialSrc={src(k)}
          disabled={!editable.includes(k)} flag={flagged.includes(k)} required={required && editable.includes(k)} />
      ))}
    </>
  );
}
