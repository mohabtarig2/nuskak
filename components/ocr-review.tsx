"use client";
import { useEffect, useRef, useState } from "react";
import { ClipboardList, CircleCheck } from "lucide-react";

/* ─────────────────────────────────────────────
 * مراجعة بيانات الجواز بعد القراءة التلقائية (PassportDrop يرسل nk:read-state):
 * ReadBadges: «تمت قراءة 8 حقول» و«2 للمراجعة» فوق.
 * ReviewTabs: «جميع الحقول» / «تحتاج مراجعة أو إكمال» — يخفي الحقول السليمة.
 * ReviewConfirm: «راجعت البيانات المقروءة» (إلزامي لما في قراءة).
 * ───────────────────────────────────────────── */

type State = { filled: string[]; unsure: string[]; todo: string[] } | null;

function useReadState(): State {
  const [s, setS] = useState<State>(null);
  useEffect(() => {
    const on = (e: Event) => setS((e as CustomEvent<State>).detail);
    const done = (e: Event) => { const k = (e as CustomEvent<string>).detail; setS((x) => (x ? { ...x, todo: x.todo.filter((t) => t !== k) } : x)); };
    window.addEventListener("nk:read-state", on);
    window.addEventListener("nk:read-todo", done);
    return () => { window.removeEventListener("nk:read-state", on); window.removeEventListener("nk:read-todo", done); };
  }, []);
  return s;
}
const attention = (s: NonNullable<State>) => new Set([...s.unsure, ...s.todo]).size;

export function ReadBadges() {
  const s = useReadState();
  if (!s) return null;
  const n = attention(s);
  return (
    <div className="nk-read-badges" role="status">
      <span className="is-ok"><CircleCheck size={16} aria-hidden />تمت قراءة {s.filled.length} حقول</span>
      {n ? <span className="is-warn"><ClipboardList size={16} aria-hidden />{n} للمراجعة والإكمال</span> : null}
    </div>
  );
}

export function ReviewTabs({ total }: { total: number }) {
  const s = useReadState();
  const [only, setOnly] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const n = s ? attention(s) : 0;
  useEffect(() => {
    const col = ref.current?.parentElement;
    col?.classList.toggle("only-attention", only && n > 0);
  }, [only, n]);
  useEffect(() => { if (!n) setOnly(false); }, [n]);
  if (!s) return <div ref={ref} hidden />;
  return (
    <div ref={ref} className="nk-rv-tabs" role="tablist" aria-label="تصفية الحقول">
      <button type="button" role="tab" aria-selected={!only} onClick={() => setOnly(false)}>جميع الحقول <span>{total}</span></button>
      <button type="button" role="tab" aria-selected={only} disabled={!n} onClick={() => setOnly(true)}>تحتاج مراجعة أو إكمال <span className="is-warn">{n}</span></button>
    </div>
  );
}

export function ReviewConfirm() {
  const s = useReadState();
  if (!s) return null;
  return (
    <label className="nk-rv-confirm">
      <input type="checkbox" name="ocr_confirm" value="true" required />
      <span>راجعت البيانات المقروءة وهي مطابقة للجواز</span>
    </label>
  );
}
