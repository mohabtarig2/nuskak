"use client";
import { useMemo, useState } from "react";
import { CalendarPanel, dateLabel } from "../date-picker";

const pad = (n: number) => String(n).padStart(2, "0");
const AR = /[٠-٩]/g;

/** يقرا التواريخ المكتوبة (3/1/2027 أو 2027-01-03) ويرجعها YYYY-MM-DD */
function parseDays(text: string): string[] {
  const out = new Set<string>();
  for (const t of text.replace(AR, (c) => String(c.charCodeAt(0) - 0x0660)).split(/[\s,،]+/)) {
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
    if (m) { out.add(`${m[1]}-${pad(+m[2])}-${pad(+m[3])}`); continue; }
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t);
    if (m) out.add(`${m[3]}-${pad(+m[2])}-${pad(+m[1])}`);
  }
  return [...out].sort();
}
const toText = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${d}/${m}/${y}`; };

/** تواريخ الرحلات: تختارها من التقويم (ضغطة تضيف، وضغطة تانية تشيل) أو تلصقها مكتوبة */
export function SailingDays({ id, name }: { id: string; name: string }) {
  const [text, setText] = useState("");
  const days = useMemo(() => parseDays(text), [text]);
  const marked = useMemo(() => new Set(days), [days]);
  const toggle = (iso: string) => {
    const next = marked.has(iso) ? days.filter((d) => d !== iso) : [...days, iso].sort();
    setText(next.map(toText).join("  "));
  };
  return (
    <div className="fr-days">
      <div className="fr-days-cal nk-dp-inline">
        <CalendarPanel value="" marked={marked} onPick={toggle} min={new Date().toISOString().slice(0, 10)} />
      </div>
      <div className="stack-6" style={{ flex: 1, minWidth: 0 }}>
        <textarea id={id} className="nk-input" name={name} rows={4} required value={text} onChange={(e) => setText(e.target.value)} placeholder="3/1/2027  6/1/2027  9/1/2027" />
        <div className="caption">اضغط على الأيام في التقويم، أو الصق التواريخ هنا (3/1/2027 أو 2027-01-03). المكرر ما بيتضاف تاني.</div>
        {days.length ? (
          <div className="fr-days-chips">
            <b>{days.length} رحلة:</b>
            {days.map((d) => <button type="button" key={d} className="fr-dchip" onClick={() => toggle(d)} title="شيل التاريخ">{dateLabel(d, false)} ×</button>)}
          </div>
        ) : null}
      </div>
    </div>
  );
}
