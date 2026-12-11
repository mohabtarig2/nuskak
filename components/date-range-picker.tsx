"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";

/* ─────────────────────────────────────────────
 * منتقي فترة للبحث: اختيارات جاهزة (اليوم، أمس، آخر 7 أيام…) + تقويم لاختيار من/إلى.
 * يرسل from و to بصيغة YYYY-MM-DD في حقول مخفية — نفس أسماء البحث القديمة.
 * ───────────────────────────────────────────── */

const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
// الأسبوع يبدأ السبت
const DAYS = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (s?: string | null) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

type Preset = { key: string; label: string; range: () => [string, string] | null };
const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
const PRESETS: Preset[] = [
  { key: "today", label: "اليوم", range: () => [iso(today()), iso(today())] },
  { key: "yesterday", label: "أمس", range: () => [iso(addDays(today(), -1)), iso(addDays(today(), -1))] },
  { key: "7d", label: "آخر 7 أيام", range: () => [iso(addDays(today(), -6)), iso(today())] },
  { key: "30d", label: "آخر 30 يوم", range: () => [iso(addDays(today(), -29)), iso(today())] },
  { key: "month", label: "هذا الشهر", range: () => { const t = today(); return [iso(new Date(t.getFullYear(), t.getMonth(), 1)), iso(t)]; } },
  { key: "lastmonth", label: "الشهر الماضي", range: () => { const t = today(); return [iso(new Date(t.getFullYear(), t.getMonth() - 1, 1)), iso(new Date(t.getFullYear(), t.getMonth(), 0))]; } },
  { key: "all", label: "كل التواريخ", range: () => null },
];

function presetOf(from: string, to: string) {
  if (!from && !to) return PRESETS.find((p) => p.key === "all")!;
  return PRESETS.find((p) => { const r = p.range(); return r && r[0] === from && r[1] === to; }) ?? null;
}

export function DateRangePicker({ label = "تاريخ الطلب", from: from0, to: to0, allowAll = true }: {
  label?: string; from?: string | null; to?: string | null;
  /** «كل التواريخ» (بدون فلترة) — التقارير لازم فترة */
  allowAll?: boolean;
}) {
  const [from, setFrom] = useState(from0 ?? "");
  const [to, setTo] = useState(to0 ?? "");
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState<string | null>(null); // أول نقرة في الفترة المخصصة
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState(() => { const d = parse(to0) ?? parse(from0) ?? today(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [shift, setShift] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  const presets = PRESETS.filter((p) => allowAll || p.key !== "all");
  const cur = presetOf(from, to);
  const summary = cur ? cur.label : from && to ? (from === to ? from : `${from} → ${to}`) : from ? `من ${from}` : `حتى ${to}`;

  // إغلاق بالنقر خارجها أو Esc
  useEffect(() => {
    if (!open) return;
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) close(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); btn.current?.focus(); } };
    document.addEventListener("mousedown", out);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc); };
  });

  // النافذة ما تطلع برا الشاشة
  useLayoutEffect(() => {
    if (!open || !pop.current) { setShift(0); return; }
    const r = pop.current.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    if (r.left < 12) setShift((s) => s + (12 - r.left));
    else if (r.right > vw - 12) setShift((s) => s - (r.right - (vw - 12)));
  }, [open]);

  const close = () => { setOpen(false); setPick(null); setHover(null); };
  const apply = (f: string, t: string) => { setFrom(f); setTo(t); };
  const choosePreset = (p: Preset) => {
    const r = p.range();
    apply(r ? r[0] : "", r ? r[1] : "");
    if (r) { const d = parse(r[1])!; setView(new Date(d.getFullYear(), d.getMonth(), 1)); }
    close();
  };
  const clickDay = (d: string) => {
    if (!pick) { setPick(d); apply(d, d); return; }
    const [a, b] = pick <= d ? [pick, d] : [d, pick];
    apply(a, b);
    close();
  };

  // أيام الشهر المعروض، تبدأ من السبت
  const first = view;
  const lead = (first.getDay() + 1) % 7; // السبت = 0
  const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1))];
  const lo = pick && hover ? (pick < hover ? pick : hover) : from;
  const hi = pick && hover ? (pick < hover ? hover : pick) : to;
  const tdy = iso(today());

  return (
    <div className="nk-drp" ref={box}>
      <input type="hidden" name="from" value={from} />
      <input type="hidden" name="to" value={to} />
      <button ref={btn} type="button" className="nk-input nk-drp-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        <CalendarDays size={18} aria-hidden />
        <span className="nk-drp-k">{label}</span>
        <span className="nk-drp-v" dir={cur ? undefined : "ltr"}>{summary}</span>
        <ChevronDown size={16} aria-hidden className="nk-drp-chev" />
      </button>
      {open ? (
        <div ref={pop} className="nk-drp-pop" role="dialog" aria-label={label} style={shift ? { transform: `translateX(${shift}px)` } : undefined}>
          <ul className="nk-drp-presets">
            {presets.map((p) => (
              <li key={p.key}><button type="button" className={cur?.key === p.key && !pick ? "is-on" : undefined} onClick={() => choosePreset(p)}>{p.label}</button></li>
            ))}
            <li><button type="button" className={!cur || pick ? "is-on" : undefined} onClick={() => { setPick(null); pop.current?.querySelector<HTMLButtonElement>(".nk-drp-day")?.focus(); }}>فترة مخصصة</button></li>
          </ul>
          <div className="nk-drp-cal">
            <div className="nk-drp-head">
              <button type="button" className="nk-drp-nav" aria-label="الشهر السابق" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}><ChevronRight size={18} aria-hidden /></button>
              <strong>{MONTHS[view.getMonth()]} <span className="num">{view.getFullYear()}</span></strong>
              <button type="button" className="nk-drp-nav" aria-label="الشهر التالي" onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}><ChevronLeft size={18} aria-hidden /></button>
            </div>
            <div className="nk-drp-grid" role="grid" onMouseLeave={() => setHover(null)}>
              {DAYS.map((d) => <span key={d} className="nk-drp-dow" role="columnheader">{d}</span>)}
              {cells.map((c, i) => {
                if (!c) return <span key={`e${i}`} />;
                const v = iso(c);
                const edge = v === lo || v === hi;
                const inRange = lo && hi && v > lo && v < hi;
                return (
                  <button key={v} type="button" className={`nk-drp-day${edge ? " is-edge" : ""}${inRange ? " is-in" : ""}${v === tdy ? " is-today" : ""}`}
                    aria-pressed={edge || !!inRange} aria-label={v} onClick={() => clickDay(v)} onMouseEnter={() => pick && setHover(v)}>
                    <span className="num">{c.getDate()}</span>
                  </button>
                );
              })}
            </div>
            <div className="nk-drp-foot">
              <span className="caption">{pick ? "اختر يوم النهاية" : "اختر يوم البداية ثم النهاية"}</span>
              <span className="num nk-drp-range" dir="ltr">{from || "…"} → {to || "…"}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
