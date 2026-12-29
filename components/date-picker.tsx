"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { SearchSelect } from "./search-select";

/* ─────────────────────────────────────────────
 * اختيار تاريخ بتقويم (نفس شكل منتقي الفترة) بدل خانة المتصفح البدائية.
 * CalendarPanel: التقويم نفسه — شهر وسنة من قائمة (للميلاد والسنين البعيدة)، والأسبوع يبدأ السبت.
 * DatePicker: زر يعرض التاريخ بالعربي + التقويم + حقل مخفي بصيغة YYYY-MM-DD (أو YYYY-MM-DDTHH:MM مع الوقت).
 * ───────────────────────────────────────────── */

export const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const DAYS = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];
const WEEKDAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

const pad = (n: number) => String(n).padStart(2, "0");
const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s?: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const todayIso = () => isoOf(new Date());

/** «الثلاثاء 29 ديسمبر 2026» */
export function dateLabel(iso: string, withDay = true) {
  const d = parse(iso);
  if (!d) return "";
  return `${withDay ? WEEKDAY[d.getDay()] + " " : ""}${d.getDate()} ${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
}

export function CalendarPanel(p: {
  value: string; onPick: (iso: string) => void; min?: string; max?: string;
  /** أيام عليها علامة (مثلاً أيام فيها رحلات) */
  marked?: Set<string>;
  onClear?: () => void;
  footer?: React.ReactNode;
}) {
  const start = parse(p.value) ?? parse(p.min && p.min > todayIso() ? p.min : null) ?? parse(p.max && p.max < todayIso() ? p.max : null) ?? new Date();
  const [view, setView] = useState(() => new Date(start.getFullYear(), start.getMonth(), 1));
  const now = new Date().getFullYear();
  const y0 = parse(p.min)?.getFullYear() ?? 1920, y1 = parse(p.max)?.getFullYear() ?? now + 15;
  const years = Array.from({ length: Math.max(1, y1 - y0 + 1) }, (_, i) => String(y1 - i));

  const lead = (view.getDay() + 1) % 7; // السبت = 0
  const count = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(view.getFullYear(), view.getMonth(), i + 1))];
  const tdy = todayIso();
  const go = (y: number, m: number) => setView(new Date(y, m, 1));
  const out = (v: string) => (!!p.min && v < p.min.slice(0, 10)) || (!!p.max && v > p.max.slice(0, 10));

  return (
    <div className="nk-drp-cal nk-dp-cal">
      <div className="nk-drp-head">
        <button type="button" className="nk-drp-nav" aria-label="الشهر السابق" onClick={() => go(view.getFullYear(), view.getMonth() - 1)}><ChevronRight size={18} aria-hidden /></button>
        <div className="nk-dp-ym">
          <SearchSelect searchable={false} ariaLabel="الشهر" className="nk-dp-sel" value={String(view.getMonth())}
            options={MONTHS_AR.map((m, i) => ({ value: String(i), label: m }))} onChange={(v) => go(view.getFullYear(), Number(v))} />
          <SearchSelect searchable={false} ariaLabel="السنة" className="nk-dp-sel is-year" value={String(view.getFullYear())}
            options={(years.includes(String(view.getFullYear())) ? years : [String(view.getFullYear()), ...years]).map((y) => ({ value: y, label: y }))} onChange={(v) => go(Number(v), view.getMonth())} />
        </div>
        <button type="button" className="nk-drp-nav" aria-label="الشهر التالي" onClick={() => go(view.getFullYear(), view.getMonth() + 1)}><ChevronLeft size={18} aria-hidden /></button>
      </div>
      <div className="nk-drp-grid" role="grid">
        {DAYS.map((d) => <span key={d} className="nk-drp-dow" role="columnheader">{d}</span>)}
        {cells.map((c, i) => {
          if (!c) return <span key={`e${i}`} />;
          const v = isoOf(c);
          const on = v === p.value.slice(0, 10);
          return (
            <button key={v} type="button" disabled={out(v)} className={`nk-drp-day${on ? " is-edge" : ""}${v === tdy ? " is-today" : ""}${p.marked?.has(v) ? " is-mark" : ""}`}
              aria-pressed={on} aria-label={dateLabel(v)} onClick={() => p.onPick(v)}>
              <span className="num">{c.getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="nk-dp-foot">
        {!out(tdy) ? <button type="button" className="nk-dp-link" onClick={() => { const d = new Date(); go(d.getFullYear(), d.getMonth()); p.onPick(tdy); }}>اليوم</button> : <span />}
        {p.footer}
        {p.onClear && p.value ? <button type="button" className="nk-dp-link is-mut" onClick={p.onClear}>مسح</button> : null}
      </div>
    </div>
  );
}

const TIMES = Array.from({ length: 96 }, (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`);
const timeLabel = (t: string) => { const [h, m] = t.split(":").map(Number); const h12 = h % 12 || 12; return `${h12}:${pad(m)} ${h < 12 ? "ص" : "م"}`; };

/** زر التاريخ + التقويم. القيمة: YYYY-MM-DD، أو YYYY-MM-DDTHH:MM لو time */
export function DatePicker(p: {
  id?: string; name?: string; defaultValue?: string | null; value?: string; onChange?: (v: string) => void;
  min?: string; max?: string; required?: boolean; disabled?: boolean; placeholder?: string; time?: boolean;
  clearable?: boolean; className?: string; marked?: Set<string>; describedBy?: string; invalid?: boolean;
}) {
  const [inner, setInner] = useState(p.defaultValue ?? "");
  const val = p.value !== undefined ? p.value : inner;
  const set = (v: string) => { if (p.value === undefined) setInner(v); p.onChange?.(v); };
  const [open, setOpen] = useState(false);
  const [shift, setShift] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const day = val.slice(0, 10), time = val.slice(11, 16);
  const hidden = useRef<HTMLInputElement>(null);
  const first = useRef(true);

  // تعبئة من الخارج (قراءة المستند / استعادة الفورم): input.value = x ثم nk:set
  useEffect(() => {
    const h = hidden.current;
    if (!h) return;
    const on = () => { if (/^\d{4}-\d{2}-\d{2}/.test(h.value) || !h.value) set(h.value); else h.value = val; };
    h.addEventListener("nk:set", on);
    return () => h.removeEventListener("nk:set", on);
  });
  // الفورم يسمع التغيير زي الخانة العادية
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    hidden.current?.dispatchEvent(new Event("change", { bubbles: true }));
  }, [val]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", esc); };
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !pop.current) { setShift(0); return; }
    const r = pop.current.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    if (r.left < 12) setShift((s) => s + (12 - r.left));
    else if (r.right > vw - 12) setShift((s) => s - (r.right - (vw - 12)));
  }, [open]);

  const pick = (d: string) => {
    if (p.time) set(`${d}T${time || "00:00"}`);
    else { set(d); setOpen(false); }
  };
  const shown = day ? `${dateLabel(day)}${p.time && time ? ` · ${timeLabel(time)}` : ""}` : "";

  return (
    <div className={`nk-drp nk-dp${p.className ? ` ${p.className}` : ""}`} ref={box}>
      {p.name ? <input ref={hidden} type="hidden" name={p.name} value={val} disabled={p.disabled} data-restore="" /> : null}
      {/* للتحقق قبل الإرسال: الحقل المخفي ما بيتفحص */}
      {p.required ? <input className="nk-dp-req" tabIndex={-1} aria-hidden required value={day} onChange={() => {}} onFocus={() => btn.current?.focus()} onInvalid={(e) => e.currentTarget.setCustomValidity("اختر التاريخ.")} /> : null}
      <button ref={btn} id={p.id} type="button" className={`nk-input nk-drp-btn${p.invalid ? " is-bad" : ""}`} disabled={p.disabled} aria-haspopup="dialog" aria-expanded={open}
        aria-describedby={p.describedBy} onClick={() => setOpen((o) => !o)}>
        <CalendarDays size={18} aria-hidden />
        <span className={shown ? "nk-drp-v" : "nk-dp-ph"}>{shown || p.placeholder || "اختر التاريخ"}</span>
        {p.clearable && val && !p.disabled
          ? <span role="button" tabIndex={0} aria-label="مسح التاريخ" className="nk-dp-x" onClick={(e) => { e.stopPropagation(); set(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.stopPropagation(); set(""); } }}><X size={15} aria-hidden /></span>
          : <ChevronDown size={16} aria-hidden className="nk-drp-chev" />}
      </button>
      {open ? (
        <div ref={pop} className="nk-drp-pop" role="dialog" aria-label="اختر التاريخ" style={shift ? { transform: `translateX(${shift}px)` } : undefined}>
          <CalendarPanel value={day} onPick={pick} min={p.min} max={p.max} marked={p.marked}
            onClear={p.clearable || !p.required ? () => { set(""); setOpen(false); } : undefined}
            footer={p.time ? (
              <span className="nk-dp-time">
                <span className="caption">الساعة</span>
                <SearchSelect searchable={false} ariaLabel="الساعة" className="nk-dp-sel" value={time || "00:00"}
                  options={TIMES.map((t) => ({ value: t, label: timeLabel(t) }))} onChange={(t) => set(`${day || todayIso()}T${t}`)} />
                <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" onClick={() => setOpen(false)}>تم</button>
              </span>
            ) : null} />
        </div>
      ) : null}
    </div>
  );
}
