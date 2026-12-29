"use client";
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { CalendarDays } from "lucide-react";
import { CalendarPanel } from "./date-picker";

/* ─────────────────────────────────────────────
 * تاريخ بثلاث خانات: يوم / شهر / سنة — أسهل من منتقي التاريخ وبنفس ترتيب الجواز
 * القيمة المرسلة: حقل مخفي بنفس الاسم بصيغة YYYY-MM-DD (فارغ لو التاريخ ناقص أو غلط)
 * check: يفحص المعنى — الجواز منتهي؟ الميلاد في المستقبل؟
 * ───────────────────────────────────────────── */

export type DateCheck = "birth" | "issue" | "expiry";

const AR_DIGITS = /[٠-٩]/g;
const digits = (s: string) => s.replace(AR_DIGITS, (c) => String(c.charCodeAt(0) - 0x0660)).replace(/\D/g, "");
const pad2 = (s: string) => (s.length === 1 ? "0" + s : s);

function split(iso?: string | null) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? "");
  return m ? { d: m[3], m: m[2], y: m[1] } : { d: "", m: "", y: "" };
}

/** يفهم التاريخ الملصوق: 15/01/1990 أو 15-1-1990 أو 1990-01-15 */
function parsePasted(text: string) {
  const t = text.replace(AR_DIGITS, (c) => String(c.charCodeAt(0) - 0x0660)).trim();
  let m = /^(\d{4})[/.\- ](\d{1,2})[/.\- ](\d{1,2})$/.exec(t);
  if (m) return { d: pad2(m[3]), m: pad2(m[2]), y: m[1] };
  m = /^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/.exec(t);
  if (m) return { d: pad2(m[1]), m: pad2(m[2]), y: m[3] };
  return null;
}

export const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

export function judge(d: string, m: string, y: string, check?: DateCheck): { iso: string; error?: string; warn?: string; ok?: string } {
  if (!d && !m && !y) return { iso: "" };
  if (!d || !m || y.length !== 4) return { iso: "", error: "أكمل اليوم والشهر والسنة (السنة 4 أرقام)." };
  const dd = Number(d), mm = Number(m), yy = Number(y);
  const dt = new Date(Date.UTC(yy, mm - 1, dd));
  if (mm < 1 || mm > 12 || dd < 1 || dt.getUTCMonth() !== mm - 1 || yy < 1900 || yy > 2100) return { iso: "", error: "التاريخ غير صحيح. راجع اليوم والشهر." };
  const iso = `${y}-${pad2(m)}-${pad2(d)}`;
  const today = new Date();
  const todayUTC = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((dt.getTime() - todayUTC) / 86400000);
  const human = `${dd} ${MONTHS[mm - 1]} ${yy}`;
  if (check === "birth" && days > 0) return { iso, error: "تاريخ الميلاد في المستقبل. راجعه." };
  if (check === "issue" && days > 0) return { iso, error: "تاريخ الإصدار في المستقبل. راجعه." };
  if (check === "expiry") {
    if (days < 0) return { iso, error: `الجواز منتهي الصلاحية منذ ${human}. لا يمكن التقديم به — يلزم جواز ساري.` };
    if (days < 183) return { iso, warn: `صلاحية الجواز أقل من 6 أشهر (تنتهي ${human}). التأشيرة غالباً تُرفض — تأكد قبل الإرسال.` };
    return { iso, ok: `ساري حتى ${human}` };
  }
  return { iso };
}

export function DateParts(p: {
  id: string; name: string; defaultValue?: string | null; required?: boolean; disabled?: boolean;
  check?: DateCheck; describedBy?: string; invalid?: boolean; compact?: boolean;
  /** يُستدعى كلما تغيّر التاريخ الكامل (فارغ لو ناقص) */
  onValue?: (iso: string) => void;
}) {
  const [v, setV] = useState(() => split(p.defaultValue));
  const refs = [useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null), useRef<HTMLInputElement>(null)];
  const hidden = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(!!p.defaultValue);
  const [cal, setCal] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!cal) return;
    const out = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setCal(false); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setCal(false); };
    document.addEventListener("mousedown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  }, [cal]);
  const r = judge(v.d, v.m, v.y, p.check);

  // تعبئة من الخارج (قراءة الجواز): الحقل المخفي يُضبط ثم يُطلق nk:set
  useEffect(() => {
    const el = hidden.current;
    if (!el) return;
    const on = () => { setV(split(el.value)); setTouched(true); };
    el.addEventListener("nk:set", on);
    return () => el.removeEventListener("nk:set", on);
  }, []);

  useEffect(() => { p.onValue?.(r.iso); }, [r.iso]); // eslint-disable-line react-hooks/exhaustive-deps

  // منع الإرسال: تاريخ ناقص/غلط، جواز منتهي، أو حقل إلزامي فارغ
  useEffect(() => {
    const msg = r.error ?? (p.required && !r.iso ? "أدخل التاريخ: اليوم والشهر والسنة." : "");
    refs[0].current?.setCustomValidity(msg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r.error, r.iso, p.required]);

  function set(i: 0 | 1 | 2, raw: string) {
    const max = i === 2 ? 4 : 2;
    const val = digits(raw).slice(0, max);
    setV((o) => ({ ...o, [i === 0 ? "d" : i === 1 ? "m" : "y"]: val }));
    // انتقال تلقائي للخانة التالية
    if (val.length === max && i < 2) refs[i + 1].current?.focus();
    // «4» في الشهر أو «5» في اليوم لا تحتمل رقماً ثانياً
    if (val.length === 1 && i < 2 && Number(val) > (i === 0 ? 3 : 1)) {
      setV((o) => ({ ...o, [i === 0 ? "d" : "m"]: "0" + val }));
      refs[i + 1].current?.focus();
    }
  }

  function onKey(i: number, e: KeyboardEvent<HTMLInputElement>) {
    const el = e.currentTarget;
    if (e.key === "Backspace" && !el.value && i > 0) { e.preventDefault(); refs[i - 1].current?.focus(); }
    if ((e.key === "/" || e.key === "-" || e.key === ".") && i < 2) { e.preventDefault(); if (el.value) refs[i + 1].current?.focus(); }
    // الحاوية بالاتجاه اليساري، فالأسهم تتحرك بصرياً كما يتوقع المستخدم
    if (e.key === "ArrowRight" && el.selectionStart === el.value.length && i < 2) { e.preventDefault(); refs[i + 1].current?.focus(); }
    if (e.key === "ArrowLeft" && el.selectionStart === 0 && i > 0) { e.preventDefault(); refs[i - 1].current?.focus(); }
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const got = parsePasted(e.clipboardData.getData("text"));
    if (got) { e.preventDefault(); setV(got); setTouched(true); refs[2].current?.focus(); }
  }

  const show = touched || !!r.iso;
  const bad = (show && !!r.error) || p.invalid;
  const boxes: [0 | 1 | 2, string, string, string][] = [[0, v.d, "يوم", "DD"], [1, v.m, "شهر", "MM"], [2, v.y, "سنة", "YYYY"]];

  return (
    <div className="nk-date-wrap" ref={wrap}>
      <input ref={hidden} type="hidden" name={p.name} value={r.iso} />
      <div className={`nk-date${bad ? " is-bad" : ""}${p.disabled ? " is-disabled" : ""}${p.compact ? " is-compact" : ""}`} dir="ltr" role="group" aria-describedby={p.describedBy}>
        {boxes.map(([i, val, ar, ph]) => (
          <span key={i} className={`nk-date-part p${i}`}>
            <input ref={refs[i]} id={i === 0 ? p.id : undefined} className="nk-input" inputMode="numeric" autoComplete="off"
              aria-label={ar} placeholder={ph} value={val} disabled={p.disabled} maxLength={i === 2 ? 4 : 2}
              aria-invalid={bad || undefined}
              onChange={(e) => set(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onPaste={onPaste}
              onBlur={(e) => {
                setTouched(true);
                // نقرأ القيمة الحالية من الخانة نفسها (لا من حالة قديمة) — الكتابة السريعة تسبق إعادة الرسم
                const cur = digits(e.currentTarget.value);
                if (i < 2 && cur.length === 1 && cur !== "0") setV((o) => ({ ...o, [i === 0 ? "d" : "m"]: "0" + cur }));
              }} />
            <span className="nk-date-cap" aria-hidden>{ar}</span>
          </span>
        ))}
        <button type="button" className="nk-date-cal" aria-label="اختر من التقويم" aria-expanded={cal} disabled={p.disabled} onClick={() => setCal((o) => !o)}>
          <CalendarDays size={18} aria-hidden />
        </button>
      </div>
      {cal ? (
        <div className="nk-drp-pop nk-date-pop" role="dialog" aria-label="اختر التاريخ">
          <CalendarPanel value={r.iso} max={p.check === "birth" || p.check === "issue" ? new Date().toISOString().slice(0, 10) : undefined}
            onPick={(iso) => { setV(split(iso)); setTouched(true); setCal(false); }} />
        </div>
      ) : null}
      {show && r.error ? <div className="nk-date-msg is-error" role="alert">{r.error}</div> : null}
      {show && !r.error && r.warn ? <div className="nk-date-msg is-warn" role="status">{r.warn}</div> : null}
      {show && !r.error && !r.warn && r.ok ? <div className="nk-date-msg is-ok">{r.ok}</div> : null}
    </div>
  );
}
