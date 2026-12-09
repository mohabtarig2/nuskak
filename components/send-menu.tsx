"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, Mail, MessageCircle, Send } from "lucide-react";
import { sendAction, type SendState } from "@/app/actions/send";

const META = {
  whatsapp: { label: "واتساب", icon: MessageCircle, ph: "9665xxxxxxxx", type: "tel" },
  email: { label: "بريد", icon: Mail, ph: "name@example.com", type: "email" },
} as const;
type Ch = keyof typeof META;

/**
 * زر «إرسال» بجانب الطباعة: يختار القناة (واتساب / بريد — وأي قناة تُضاف لاحقاً)،
 * والمستلم مقترح من بيانات الطلب، ويرفق التأشيرة لو صدرت.
 */
export function SendMenu({ id, channels, phone, email, visa, small, lockPhone }: {
  id: string; channels: string[]; phone?: string | null; email?: string | null; visa?: boolean; small?: boolean;
  /** العميل: واتساب يصل لرقم حسابه المسجّل فقط (الخادم يفرض ذلك أيضاً) */
  lockPhone?: boolean;
}) {
  const list = channels.filter((c): c is Ch => c in META);
  const [ch, setCh] = useState<Ch>(list[0] ?? "whatsapp");
  const [state, action, pending] = useActionState<SendState, FormData>(sendAction, null);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!state?.ok) return;
    const t = setTimeout(() => ref.current?.removeAttribute("open"), 1800);
    return () => clearTimeout(t);
  }, [state]);

  if (!list.length) return null;
  const M = META[ch];
  const def = ch === "whatsapp" ? (phone ?? "").replace(/[^\d]/g, "").replace(/^00/, "") : email ?? "";

  return (
    <details className="nk-send no-print" ref={ref}>
      <summary className={`nk-btn nk-btn-ghost nk-btn-sm${small ? " nk-btn-xs" : ""}`}><Send size={small ? 14 : 16} aria-hidden />إرسال</summary>
      <form action={action} className="nk-send-pop stack-6">
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="channel" value={ch} />
        <div className="nk-seg" role="radiogroup" aria-label="القناة">
          {list.map((c) => {
            const I = META[c].icon;
            return (
              <button key={c} type="button" role="radio" aria-checked={ch === c} className={ch === c ? "is-on" : ""} onClick={() => setCh(c)}>
                <I size={15} aria-hidden />{META[c].label}
              </button>
            );
          })}
        </div>
        {ch === "whatsapp" && lockPhone ? (
          def ? (
            <div className="nk-send-fixed"><span className="caption">يصل لرقم حسابك</span><b className="num ltr">+{def}</b><input type="hidden" name="to" value={def} /></div>
          ) : <span className="nk-err-text">ما في رقم واتساب مسجّل لحسابك. تواصل مع الإدارة.</span>
        ) : (
          <input key={ch} className="nk-input ltr" name="to" type={M.type} defaultValue={def} placeholder={M.ph} required aria-label={ch === "whatsapp" ? "رقم واتساب" : "البريد"} />
        )}
        {visa ? <label className="nk-check"><input type="checkbox" name="withVisa" defaultChecked /> أرفق ملف التأشيرة</label> : null}
        <button className="nk-btn nk-btn-primary nk-btn-sm" disabled={pending || (ch === "whatsapp" && !!lockPhone && !def)}>
          {pending ? <Loader2 className="nk-spin" size={15} aria-hidden /> : <M.icon size={15} aria-hidden />}
          {pending ? "نرسل…" : `أرسل على ${M.label}`}
        </button>
        {state?.ok ? <span className="nk-ok-text" role="status">{state.ok}</span> : null}
        {state?.error ? <span className="nk-err-text" role="alert">{state.error}</span> : null}
      </form>
    </details>
  );
}
