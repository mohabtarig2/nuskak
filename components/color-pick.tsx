"use client";
import { useState } from "react";
import { Check } from "lucide-react";

/** اختيار لون: ألوان جاهزة + لون مخصص. القيمة في حقل مخفي بنفس الاسم */
export function ColorPick({ name, value, presets, label = "لون الفاتورة" }: { name: string; value: string; presets: { hex: string; label: string }[]; label?: string }) {
  const [v, setV] = useState(value);
  const custom = !presets.some((p) => p.hex === v);
  return (
    <fieldset className="nk-colors">
      <legend className="nk-label">{label}</legend>
      <input type="hidden" name={name} value={v} />
      <div className="nk-colors-row">
        {presets.map((p) => (
          <button key={p.hex} type="button" className={`nk-swatch${v === p.hex ? " on" : ""}`} style={{ background: p.hex }} title={p.label} aria-label={p.label} aria-pressed={v === p.hex} onClick={() => setV(p.hex)}>
            {v === p.hex ? <Check size={16} strokeWidth={3} aria-hidden /> : null}
          </button>
        ))}
        <label className={`nk-swatch nk-swatch-custom${custom ? " on" : ""}`} title="لون آخر" style={custom ? { background: v } : undefined}>
          <input type="color" value={v} onChange={(e) => setV(e.target.value.toUpperCase())} aria-label="لون آخر" />
          {custom ? <Check size={16} strokeWidth={3} aria-hidden /> : <span aria-hidden>+</span>}
        </label>
      </div>
      <div className="nk-colors-preview" style={{ borderColor: v }}><span style={{ background: v }} /> شكل رأس الجدول والخطوط في فاتورتك</div>
    </fieldset>
  );
}
