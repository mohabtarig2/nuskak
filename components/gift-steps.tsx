const STEPS = ["البطاقة", "شحن الرصيد", "إرسال الهدية"];
/** موضع المُهدي في خطوات الهدية: 1 البطاقة · 2 الشحن · 3 الإرسال */
export function GiftSteps({ at }: { at: 1 | 2 | 3 }) {
  return <ol className="nk-gift-path" aria-label="خطوات الهدية">{STEPS.map((s, i) => <li key={s} className={i + 1 < at ? "done" : undefined} aria-current={i + 1 === at ? "step" : undefined}><span>{i + 1 < at ? "✓" : i + 1}</span>{s}</li>)}</ol>;
}
