"use client";
import { Children, useState, type ReactNode } from "react";

/**
 * تبويبات القرار (أصدر بنفسي / حوّل للمورّد / أرجع للعميل).
 * كل اللوحات مرسومة من الخادم وتبقى في الصفحة — التبويب يخفي ويظهر بس، فما يضيع شي مكتوب.
 */
export function DecisionTabs({ labels, initial = 0, children }: { labels: string[]; initial?: number; children: ReactNode }) {
  const panels = Children.toArray(children);
  const [tab, setTab] = useState(Math.min(initial, labels.length - 1));
  return (
    <div className="nk-dtabs">
      <div className="nk-dseg" role="tablist" aria-label="الإجراء">
        {labels.map((l, i) => (
          <button key={l} type="button" role="tab" id={`dt-${i}`} aria-selected={tab === i} aria-controls={`dp-${i}`}
            className={tab === i ? "is-on" : undefined} onClick={() => setTab(i)}>{l}</button>
        ))}
      </div>
      {panels.map((p, i) => (
        <div key={i} role="tabpanel" id={`dp-${i}`} aria-labelledby={`dt-${i}`} hidden={tab !== i} className="nk-dpanel">{p}</div>
      ))}
    </div>
  );
}
