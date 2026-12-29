"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Ship } from "lucide-react";
import { CUR_LABEL, fmt, type Cur } from "@/lib/ferry";
import { SearchSelect } from "../search-select";
import { DatePicker } from "../date-picker";

export type CalSailing = { id: string; day: string; shipId: string; ship: string; from: string; to: string; open: boolean; full?: boolean; left?: number | null; note: string; prices: Partial<Record<Cur, number>>; pub?: Partial<Record<Cur, number>> };
const WEEK = ["أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة", "سبت"];
// الأسبوع يبدأ بالسبت، زي تقويم اختيار التاريخ
const HEAD = ["سبت", "أحد", "اثنين", "ثلاثاء", "أربعاء", "خميس", "جمعة"];
const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const COLORS = ["#1F7A4D", "#8A4FB5", "#B8893B", "#2F6FA8", "#B5523B", "#3E8C8C"];
const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const labelOf = (k: string) => { const [y, m, d] = k.split("-").map(Number); return `${WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MONTHS[m - 1]}`; };

/**
 * تقويم الرحلات: بحث بالعبّارة والتاريخ، وشهر كامل بألوان العبّارات، والضغط على يوم يعرض رحلاته.
 * loginFirst: الزائر بيدخل أو يسجّل (بالإيميل أو جيميل) ويرجع لصفحة الحجز. noBook: حساب ما بيحجز (أدمن أو مورد)
 */
export function FerryCalendar({ sailings, ships, curs = ["SDG"], bookBase, loginFirst, noBook }: { sailings: CalSailing[]; ships: { id: string; name: string }[]; curs?: Cur[]; bookBase: string; loginFirst?: boolean; noBook?: boolean }) {
  // العملة اللي يعرض بيها الأسعار: يختارها الزول وتتحفظ في جهازو
  const [cur, setCur] = useState<Cur>(curs[0] ?? "SDG");
  useEffect(() => { const c = localStorage.getItem("nk_fcur") as Cur | null; if (c && curs.includes(c)) setCur(c); }, [curs]);
  const pickCur = (c: Cur) => { setCur(c); localStorage.setItem("nk_fcur", c); };
  const [ship, setShip] = useState("");
  const [route, setRoute] = useState("");
  const [picked, setPicked] = useState<string>("");
  const [all, setAll] = useState(false);
  const first = sailings[0]?.day ?? new Date().toISOString().slice(0, 10);
  const [ym, setYm] = useState(() => { const [y, m] = first.split("-").map(Number); return { y, m: m - 1 }; });
  const routes = useMemo(() => [...new Set(sailings.map((s) => `${s.from} ← ${s.to}`))], [sailings]);
  const color = (id: string) => COLORS[Math.max(0, ships.findIndex((s) => s.id === id)) % COLORS.length];
  const shown = sailings.filter((s) => (!ship || s.shipId === ship) && (!route || `${s.from} ← ${s.to}` === route));
  const byDay = useMemo(() => { const m = new Map<string, CalSailing[]>(); for (const s of shown) m.set(s.day, [...(m.get(s.day) ?? []), s]); return m; }, [shown]);
  const sailDays = useMemo(() => new Set(shown.map((s) => s.day)), [shown]);
  const href = (id: string) => (loginFirst ? `/login?next=${encodeURIComponent(`${bookBase}${id}`)}` : `${bookBase}${id}`);

  // البحث بتاريخ: يفتح شهره، ولو اليوم ما فيهو رحلة يعرض أقرب رحلة بعده
  function goDate(k: string) {
    if (!k) return setPicked("");
    const [y, m] = k.split("-").map(Number);
    setYm({ y, m: m - 1 });
    setPicked(byDay.has(k) ? k : shown.find((s) => s.day >= k)?.day ?? k);
  }
  const days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate(), lead = (new Date(Date.UTC(ym.y, ym.m, 1)).getUTCDay() + 1) % 7;
  const prevDays = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  // خانات الشهر الفات والجاي بتظهر باهتة عشان الجدول يكون مستطيل كامل
  const cells = Array.from({ length: total }, (_, i) => i < lead ? { d: prevDays - lead + i + 1, out: true } : i < lead + days ? { d: i - lead + 1, out: false } : { d: i - lead - days + 1, out: true });
  const today = new Date().toISOString().slice(0, 10);
  const move = (d: number) => setYm(({ y, m }) => { const t = new Date(Date.UTC(y, m + d, 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() }; });
  const month = shown.filter((s) => s.day.startsWith(`${ym.y}-${pad(ym.m + 1)}`));
  // بدون يوم مختار: أول 8 رحلات بس، والباقي بزر (القائمة الكاملة طويلة)
  const list = picked ? byDay.get(picked) ?? [] : all ? month : month.slice(0, 8);

  return (
    <div className="fr-cal">
      <div className="fr-search" role="search">
        <div className="fr-sf"><span>العبّارة</span>
          <SearchSelect ariaLabel="العبّارة" searchable={false} value={ship} onChange={(v) => { setShip(v); setPicked(""); }}
            options={[{ value: "", label: "كل العبّارات" }, ...ships.map((s) => ({ value: s.id, label: s.name }))]} />
        </div>
        {routes.length > 1 ? (
          <div className="fr-sf"><span>الخط</span>
            <SearchSelect ariaLabel="الخط" searchable={false} value={route} onChange={(v) => { setRoute(v); setPicked(""); }}
              options={[{ value: "", label: "كل الخطوط" }, ...routes.map((r) => ({ value: r, label: r }))]} />
          </div>
        ) : null}
        <div className="fr-sf"><span>التاريخ</span><DatePicker value={picked} min={first} clearable placeholder="أي تاريخ" marked={sailDays} onChange={goDate} /></div>
        <span className="fr-search-ico" aria-hidden><Search size={18} /></span>
      </div>

      <div className="fr-month">
        <div className="fr-month-head">
          <button type="button" onClick={() => move(-1)} aria-label="الشهر الفات"><ChevronRight size={18} /></button>
          <b>{MONTHS[ym.m]} {ym.y}</b>
          <button type="button" onClick={() => move(1)} aria-label="الشهر الجاي"><ChevronLeft size={18} /></button>
        </div>
        {ships.length > 1 ? (
          <div className="fr-legend">
            {ships.map((s) => (
              <button type="button" key={s.id} className={ship === s.id ? "on" : ""} aria-pressed={ship === s.id} onClick={() => { setShip(ship === s.id ? "" : s.id); setPicked(""); }}>
                <i style={{ background: color(s.id) }} />{s.name}
              </button>
            ))}
          </div>
        ) : null}
        <div className="fr-grid" role="grid">
          {HEAD.map((w, i) => <div key={w} className={`fr-wd${i === 0 || i === 6 ? " is-we" : ""}`}>{w}</div>)}
          {cells.map((c, i) => {
            if (c.out) return <div key={`x${i}`} className="fr-day is-out" aria-hidden><span className="fr-dn">{c.d}</span></div>;
            const k = keyOf(ym.y, ym.m, c.d), items = byDay.get(k) ?? [];
            const cls = `fr-day${items.length ? " has" : ""}${picked === k ? " on" : ""}${k === today ? " is-today" : ""}${k < today ? " is-past" : ""}`;
            return (
              <button type="button" key={k} className={cls} disabled={!items.length} onClick={() => setPicked(picked === k ? "" : k)} aria-label={`${labelOf(k)}${items.length ? `: ${items.length} رحلة` : ""}`}>
                <span className="fr-dn">{c.d}</span>
                <span className="fr-chips">
                  {items.map((s) => <span key={s.id} className={`fr-chip${s.full ? " is-full" : ""}`} style={{ ["--c" as string]: color(s.shipId) }}>{s.ship}{s.full ? " · مكتملة" : ""}</span>)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="fr-list">
        <div className="fr-list-head">
          <h3>{picked ? `رحلات ${labelOf(picked)}` : `رحلات ${MONTHS[ym.m]}`}{picked ? <button type="button" className="fr-clear" onClick={() => setPicked("")}>اعرض الشهر كله</button> : null}</h3>
          {curs.length > 1 ? (
            <div className="fr-cur" role="radiogroup" aria-label="عملة الأسعار">
              {curs.map((c) => <button type="button" key={c} role="radio" aria-checked={cur === c} className={cur === c ? "on" : ""} onClick={() => pickCur(c)}>{CUR_LABEL[c]}</button>)}
            </div>
          ) : null}
        </div>
        {list.length ? list.map((s) => {
          const [y, m, d] = s.day.split("-").map(Number), price = s.prices[cur], pub = s.pub?.[cur];
          return (
            <article key={s.id} className={`fr-tk${s.open ? "" : " is-closed"}`} style={{ ["--c" as string]: color(s.shipId) }}>
              <div className="fr-tk-date">
                <span>{WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}</span>
                <b>{d}</b>
                <span>{MONTHS[m - 1]}</span>
              </div>
              <div className="fr-tk-main">
                <div className="fr-tk-ship"><i />{s.ship}</div>
                <div className="fr-tk-route">
                  <span>{s.from}</span>
                  <span className="fr-tk-line" aria-hidden><Ship size={15} /></span>
                  <span>{s.to}</span>
                </div>
                {s.note ? <p className="fr-tk-note">{s.note}</p> : null}
                {s.full ? <span className="fr-tk-seats is-full">مكتملة</span> : s.left != null && s.left <= 10 ? <span className="fr-tk-seats">فاضل {s.left} مقعد</span> : null}
              </div>
              <div className="fr-tk-buy">
                {price !== undefined ? <div className="fr-tk-price"><small>{s.pub ? "سعرك من" : "من"}</small><b>{fmt(price)}</b><small>{CUR_LABEL[cur]}</small></div> : <div className="fr-tk-ask">السعر عند الحجز</div>}
                {price !== undefined && pub !== undefined && pub > price ? <div className="fr-tk-margin">سعر المعتمر {fmt(pub)} · ربحك {fmt(pub - price)}</div> : null}
                {!s.open ? <span className="fr-tk-closed">{s.full ? "مكتملة" : "الحجز اتقفل"}</span> : noBook ? null : <Link className="nk-btn nk-btn-primary nk-btn-sm" href={href(s.id)}>احجز</Link>}
              </div>
            </article>
          );
        }) : null}
        {!picked && !all && month.length > 8 ? <button type="button" className="nk-btn nk-btn-secondary" onClick={() => setAll(true)}>اعرض كل رحلات الشهر ({month.length})</button> : null}
        {list.length ? null : <p className="caption">ما في رحلات {picked ? "في اليوم دا" : "في الشهر دا"} بالبحث دا.</p>}
      </div>
    </div>
  );
}
