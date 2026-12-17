"use client";
import { useState, useTransition } from "react";
import { Check, Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { saveRepliesAction } from "@/app/actions/replies";
import type { Reply } from "@/lib/replies";
import { askConfirm } from "./confirm-dialog";

const PRICE = "{السعر}";

/** ردود واتساب: بحث ونسخ بضغطة، وتعديل في مكانها */
export function Replies({ initial, price }: { initial: Reply[]; price: string | null }) {
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ i: number; title: string; text: string } | null>(null);
  const [copied, setCopied] = useState(-1);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();

  const filled = (t: string) => (price ? t.replaceAll(PRICE, price) : t);
  const save = (next: Reply[], text: string) => start(async () => {
    try {
      const r = await saveRepliesAction(next);
      setRows(r);
      setEdit(null);
      setMsg({ ok: true, text });
    } catch { setMsg({ ok: false, text: "ما اتحفظ. راجع الاتصال وجرّب مرة أخرى." }); }
  });
  async function copy(i: number) {
    const t = rows[i].text;
    if (!price && t.includes(PRICE)) return setMsg({ ok: false, text: "الرد فيه السعر، وسعر المعتمر غير محدد. أضفه من صفحة الأسعار." });
    try {
      await navigator.clipboard.writeText(filled(t));
      setMsg(null); setCopied(i); setTimeout(() => setCopied(-1), 1800);
    } catch { setMsg({ ok: false, text: "ما قدرنا ننسخ. ظلّل النص وانسخه." }); }
  }
  const submit = () => {
    if (!edit) return;
    const row = { title: edit.title.trim(), text: edit.text.trim() };
    if (!row.title || !row.text) return setMsg({ ok: false, text: "اكتب السؤال والرد." });
    save(edit.i < 0 ? [row, ...rows] : rows.map((r, i) => (i === edit.i ? row : r)), "حُفظ الرد.");
  };
  const form = edit ? (
    <div className="card">
      <div className="nk-field"><label className="nk-label" htmlFor="rp-t">السؤال</label><input id="rp-t" className="nk-input" maxLength={80} autoFocus value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></div>
      <div className="nk-field"><label className="nk-label" htmlFor="rp-x">الرد</label><textarea id="rp-x" className="nk-input" rows={7} maxLength={2000} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} />
        <div className="nk-hint">اكتب {PRICE} في مكان السعر، وبيتحدّث تلقائياً.</div></div>
      <div className="row">
        <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={busy} onClick={submit}>احفظ</button>
        <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setEdit(null)}>رجوع</button>
      </div>
    </div>
  ) : null;
  const shown = rows.map((r, i) => ({ r, i })).filter(({ r }) => !q.trim() || `${r.title} ${r.text}`.includes(q.trim()));

  return (
    <div className="stack-6">
      <div className="row">
        <input className="nk-input" type="search" placeholder="ابحث في الردود" aria-label="ابحث في الردود" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 360 }} />
        <button type="button" className="nk-btn nk-btn-secondary" onClick={() => setEdit({ i: -1, title: "", text: "" })}><Plus size={16} aria-hidden /> رد جديد</button>
      </div>
      <div aria-live="polite">{msg ? <div className={`nk-notice nk-notice-${msg.ok ? "success" : "danger"}`}><div className="nk-notice-body">{msg.text}</div></div> : null}</div>
      {edit?.i === -1 ? form : null}
      <div className="grid g2" style={{ alignItems: "start" }}>
        {shown.map(({ r, i }) => edit?.i === i ? <div key={i}>{form}</div> : (
          <section key={i} className="card">
            <h3>{r.title}</h3>
            <p style={{ whiteSpace: "pre-line" }}>{filled(r.text)}</p>
            <div className="row">
              <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" onClick={() => copy(i)}>{copied === i ? <><Check size={16} aria-hidden /> اتنسخ</> : <><Copy size={16} aria-hidden /> انسخ</>}</button>
              <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setEdit({ i, ...r })}><Pencil size={15} aria-hidden /> عدّل</button>
              <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm(`تحذف الرد «${r.title}»؟`, { danger: true, ok: "احذف" })) save(rows.filter((_, j) => j !== i), "حُذف الرد."); }}><Trash2 size={15} aria-hidden /> احذف</button>
            </div>
          </section>
        ))}
      </div>
      {!shown.length ? <div className="empty">{rows.length ? "ما في رد فيه الكلمة دي." : "ما في ردود. أضف أول رد."}</div> : null}
    </div>
  );
}
