"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * يُظهر محتواه فقط لما حقل ثاني في نفس الفورم يكون بقيمة معيّنة.
 * - is: قيمة (أو قيم) القائمة / الاختيار (select أو radio)
 * - checked: لمربع اختيار — يظهر لما يكون معلّم (أو غير معلّم مع not)
 * الحقول المخفية تتعطّل فما تُرسل (إلا مع keep: تُخفى فقط وتُرسل قيمتها كما هي)
 */
export function ShowWhen({ name, is, checked, not, keep, initial = false, children }: {
  name: string;
  is?: string | string[];
  checked?: boolean;
  not?: boolean;
  keep?: boolean;
  initial?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFieldSetElement>(null);
  const [show, setShow] = useState(initial);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const values = is === undefined ? null : Array.isArray(is) ? is : [is];
    const check = () => {
      const els = [...form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)].filter((el) => !ref.current?.contains(el));
      let ok: boolean;
      if (checked !== undefined) ok = els.some((el) => el instanceof HTMLInputElement && el.checked) === checked;
      else {
        const radio = els.find((el) => el instanceof HTMLInputElement && (el.type === "radio" || el.type === "checkbox"));
        const v = radio ? (els.find((el) => (el as HTMLInputElement).checked)?.value ?? "") : (els[0]?.value ?? "");
        ok = values ? values.includes(v) : !!v;
      }
      setShow(not ? !ok : ok);
    };
    check();
    form.addEventListener("change", check);
    form.addEventListener("input", check);
    return () => { form.removeEventListener("change", check); form.removeEventListener("input", check); };
  }, [name, is, checked, not]);
  return <fieldset ref={ref} className="nk-when" hidden={!show} disabled={!show && !keep}>{children}</fieldset>;
}
