"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type Theme = "light" | "dark" | "system";
const OPTIONS: { v: Theme; label: string; Icon: typeof Sun }[] = [
  { v: "light", label: "نهاري", Icon: Sun },
  { v: "dark", label: "ليلي", Icon: Moon },
  { v: "system", label: "تلقائي", Icon: Monitor },
];

function apply(t: Theme) {
  const el = document.documentElement;
  if (t === "system") delete el.dataset.theme;
  else el.dataset.theme = t;
  document.cookie = `nk-theme=${t}; path=/; max-age=31536000; samesite=lax`;
}

const current = (): Theme => {
  const d = typeof document !== "undefined" ? document.documentElement.dataset.theme : undefined;
  return d === "light" || d === "dark" ? d : "system";
};

/** الوضع الليلي/النهاري: segmented = ثلاثة أزرار، icon = زر واحد يبدّل بين الأوضاع */
export function ThemeToggle({ variant = "segmented" }: { variant?: "segmented" | "icon" }) {
  const [t, setT] = useState<Theme>("system");
  useEffect(() => setT(current()), []);
  const pick = (v: Theme) => { apply(v); setT(v); };

  if (variant === "icon") {
    const i = OPTIONS.findIndex((o) => o.v === t);
    const next = OPTIONS[(i + 1) % OPTIONS.length];
    const Cur = OPTIONS[i].Icon;
    return (
      <button type="button" className="nk-theme-btn" onClick={() => pick(next.v)} aria-label={`المظهر: ${OPTIONS[i].label} — اضغط للتبديل إلى ${next.label}`} title={`المظهر: ${OPTIONS[i].label}`}>
        <Cur size={18} aria-hidden />
      </button>
    );
  }
  return (
    <div className="nk-theme-seg" role="radiogroup" aria-label="المظهر">
      {OPTIONS.map(({ v, label, Icon }) => (
        <button key={v} type="button" role="radio" aria-checked={t === v} className={t === v ? "is-on" : undefined} onClick={() => pick(v)}>
          <Icon size={15} aria-hidden />{label}
        </button>
      ))}
    </div>
  );
}
