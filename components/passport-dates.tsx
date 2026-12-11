"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { DateParts, judge, MONTHS, type DateCheck } from "./date-parts";

/* ─────────────────────────────────────────────
 * تواريخ الجواز كبطاقات تأكيد: كل تاريخ يظهر بخط الجواز (15 MAR 1990) ومصدره
 * (سطر MRZ أو نص الصفحة أو يدوي)، والمستخدم يأكّده بعلامة ✓ أو يعدّله.
 * الإرسال يتوقف لحدي ما كل تاريخ فيه قيمة يتأكد.
 * ───────────────────────────────────────────── */

type Src = "mrz" | "page" | "manual";
type Key = "birthDate" | "passportIssuedAt" | "passportExpiry";
const EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const SRC_LABEL: Record<Src, string> = { mrz: "من MRZ", page: "من نص الصفحة", manual: "يدوي" };
// مصدر كل تاريخ عند القراءة الآلية
const OCR_SRC: Record<Key, Src> = { birthDate: "mrz", passportExpiry: "mrz", passportIssuedAt: "page" };

const parts = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); return m ? { y: m[1], m: m[2], d: m[3] } : null; };
const big = (iso: string) => { const p = parts(iso); return p ? `${p.d} ${EN[+p.m - 1]} ${p.y}` : ""; };
const human = (iso: string) => { const p = parts(iso); return p ? `${+p.d} ${MONTHS[+p.m - 1]} ${p.y}` : ""; };
const slash = (iso: string) => { const p = parts(iso); return p ? `${p.d} / ${p.m} / ${p.y}` : ""; };

function context(k: Key, iso: string, src: Src | null) {
  const p = parts(iso);
  if (!p) return "";
  const now = new Date();
  if (k === "birthDate") {
    let age = now.getFullYear() - +p.y;
    if (now.getMonth() + 1 < +p.m || (now.getMonth() + 1 === +p.m && now.getDate() < +p.d)) age--;
    return `${human(iso)} · العمر ${age} سنة`;
  }
  if (k === "passportIssuedAt") return `${human(iso)}${src === "page" ? " · من نص الصفحة. قارنه بعينك مع الصورة." : ""}`;
  const months = (+p.y - now.getFullYear()) * 12 + (+p.m - 1 - now.getMonth());
  return `${human(iso)}${months >= 0 ? ` · باقي ${months} شهر` : ""}`;
}

function DateCard({ k, label, check, initial, initialSrc, disabled, flag, required }: {
  k: Key; label: string; check: DateCheck; initial: string; initialSrc: Src | null; disabled?: boolean; flag?: boolean; required?: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [src, setSrc] = useState<Src | null>(initial ? initialSrc ?? "manual" : null);
  const [mrz, setMrz] = useState<string | null>(null); // القيمة كما قرأناها من MRZ (للمقارنة)
  const [unsure, setUnsure] = useState(false);
  // قيمة محفوظة سابقاً (مسودة) تُعتبر مؤكدة، إلا لو الإدارة أرجعت الحقل للتعديل
  const [ok, setOk] = useState(!!initial && !flag);
  const [editing, setEditing] = useState(!initial && !disabled);
  const [draft, setDraft] = useState(initial);
  const [editKey, setEditKey] = useState(0);
  const hidden = useRef<HTMLInputElement>(null);
  const gate = useRef<HTMLInputElement>(null);

  // القراءة الآلية: upload.tsx يضبط الحقل المخفي ويطلق nk:set، ثم nk:passport-read بالمصدر
  useEffect(() => {
    const el = hidden.current;
    if (!el) return;
    const onSet = () => { setValue(el.value); setDraft(el.value); setOk(false); setEditing(!el.value); setEditKey((n) => n + 1); };
    const onRead = (e: Event) => {
      const d = (e as CustomEvent<{ fields: Record<string, string>; unsure: string[] } | null>).detail;
      if (!d || !d.fields[k]) return;
      const s = OCR_SRC[k];
      setSrc(s);
      setMrz(s === "mrz" ? d.fields[k] : null);
      setUnsure(d.unsure.includes(k));
    };
    el.addEventListener("nk:set", onSet);
    window.addEventListener("nk:passport-read", onRead);
    return () => { el.removeEventListener("nk:set", onSet); window.removeEventListener("nk:passport-read", onRead); };
  }, [k]);

  const j = value ? judge(parts(value)!.d, parts(value)!.m, parts(value)!.y, check) : { iso: "" };
  const blocked = !!j.error;
  // يمنع الإرسال: تاريخ فيه قيمة وما اتأكد، أو مفتوح للتعديل، أو فيه خطأ (جواز منتهي…)
  const gateMsg = disabled ? "" : editing ? `احفظ ${label} أو تراجع عن تعديله.` : value && !ok ? `أكّد ${label} بعلامة ✓ أو عدّله.` : blocked ? j.error! : required && !value ? `أدخل ${label}.` : "";
  useEffect(() => { gate.current?.setCustomValidity(gateMsg); }, [gateMsg]);

  const startEdit = () => { setDraft(value); setEditing(true); setEditKey((n) => n + 1); };
  const save = () => {
    if (!draft) return;
    setValue(draft);
    const ns: Src = mrz && draft === mrz ? "mrz" : draft === value && src ? src : "manual";
    setSrc(ns);
    if (ns === "manual") window.dispatchEvent(new CustomEvent("nk:field-manual", { detail: k }));
    setOk(true);
    setEditing(false);
  };
  const cancel = () => { setDraft(value); setEditing(!value); };

  const differs = editing && mrz && draft && draft !== mrz;
  const state = editing ? "is-edit" : ok && !blocked ? "is-ok" : "is-pending";

  return (
    <div className={`nk-dcard ${state}${flag ? " is-flag" : ""}${disabled ? " is-disabled" : ""}`}>
      <input ref={hidden} type="hidden" name={k} value={value} />
      <input ref={gate} className="nk-dcard-gate" tabIndex={-1} aria-hidden value={gateMsg ? "" : "ok"} onChange={() => {}} />
      <div className="nk-dcard-head">
        <button type="button" className="nk-dcard-tick" disabled={disabled || editing || !value || blocked} aria-pressed={ok}
          aria-label={ok ? `${label}: مؤكد — اضغط لإلغاء التأكيد` : `أكّد ${label}`} onClick={() => setOk(!ok)}>
          {ok && !editing ? <Check size={15} strokeWidth={3} aria-hidden /> : null}
        </button>
        <span className="nk-dcard-title">{label}{required ? <span className="nk-req" aria-hidden> *</span> : null}</span>
        {src && !editing ? <span className={`nk-dcard-src is-${src}`}>{SRC_LABEL[src]}</span> : mrz && editing ? <span className="nk-dcard-src is-mrz">من MRZ</span> : null}
      </div>

      {!editing ? (
        value ? (
          <div className="nk-dcard-body">
            <div>
              <div className="nk-dcard-big" dir="ltr">{big(value)}</div>
              <div className="caption">{context(k, value, src)}</div>
              {unsure && !ok ? <div className="nk-date-msg is-warn">رقم التحقق في سطر MRZ ما تطابق — راجعه مع الصورة.</div> : null}
              {j.error ? <div className="nk-date-msg is-error">{j.error}</div> : j.warn ? <div className="nk-date-msg is-warn">{j.warn}</div> : null}
            </div>
            {!disabled ? (
              <div className="nk-dcard-acts">
                {!ok && !blocked ? <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" onClick={() => setOk(true)}><Check size={15} aria-hidden /> مطابق</button> : null}
                <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" onClick={startEdit}>عدّل</button>
              </div>
            ) : null}
          </div>
        ) : <p className="caption">—</p>
      ) : (
        <div className="nk-dcard-edit">
          {mrz && draft !== mrz ? (
            <div className="nk-dcard-mrz">
              <span>في MRZ: <b className="num" dir="ltr">{slash(mrz)}</b></span>
              <button type="button" className="nk-btn nk-btn-sm nk-dcard-use" onClick={() => { setDraft(mrz); setEditKey((n) => n + 1); }}>استخدمها</button>
            </div>
          ) : null}
          <div className="nk-dcard-editrow">
            <DateParts key={editKey} id={`f-${k}`} name={`_edit_${k}`} defaultValue={draft || null} check={check} onValue={setDraft} />
            {draft ? <span className="nk-dcard-human">{human(draft)}</span> : null}
            <div className="nk-dcard-acts">
              <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={!draft} onClick={save}>احفظ</button>
              {value ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={cancel}>تراجع</button> : null}
            </div>
          </div>
          {differs ? <p className="nk-date-msg is-warn">يختلف عن المقروء من MRZ (<span dir="ltr" className="num">{slash(mrz!)}</span>). احفظه فقط لو الصورة تقول كذا.</p> : null}
        </div>
      )}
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
  const cards: [Key, string, DateCheck][] = [["birthDate", "تاريخ الميلاد", "birth"], ["passportIssuedAt", "تاريخ إصدار الجواز", "issue"], ["passportExpiry", "تاريخ انتهاء الجواز", "expiry"]];
  return (
    <div className="nk-dcards span-all">
      <div>
        <h3 style={{ margin: 0 }}>راجع التواريخ قبل الإرسال</h3>
        <p className="caption" style={{ margin: "2px 0 0" }}>قارن كل تاريخ بصورة الجواز، ثم أكّده بعلامة ✓ أو عدّله.</p>
      </div>
      {cards.map(([k, label, check]) => (
        <DateCard key={k} k={k} label={label} check={check} initial={values[k] ?? ""} initialSrc={src(k)}
          disabled={!editable.includes(k)} flag={flagged.includes(k)} required={required && editable.includes(k)} />
      ))}
    </div>
  );
}
