import { Tag } from "lucide-react";
import { Submit } from "./client";

/** علامة حرة على الطلب: الوكالة تكتب فيها لمن التأشيرة من عملائها (تظهر في القائمة ويُبحث بها) */
export function ClientMark({ id, value, action, readOnly }: { id: string; value: string | null; action: (fd: FormData) => Promise<void>; readOnly?: boolean }) {
  if (readOnly) return value ? <span className="nk-mark"><Tag size={14} aria-hidden />{value}</span> : null;
  return (
    <form action={action} className="nk-mark-form">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`mark-${id}`} className="nk-mark-label"><Tag size={15} aria-hidden />علامة العميل</label>
      <input id={`mark-${id}`} name="clientMark" className="nk-input" defaultValue={value ?? ""} maxLength={80} placeholder="مثلاً: عميل أحمد — رحلة رمضان" />
      <Submit variant="secondary" size="sm">احفظ</Submit>
    </form>
  );
}
