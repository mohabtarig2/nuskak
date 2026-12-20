"use client";
import { useRef, useState, useTransition } from "react";
import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { deleteContestAction, saveContestAction } from "@/app/actions/contests";
import { DEFAULT_QUESTIONS, type Question } from "@/lib/contests";
import { askConfirm } from "./confirm-dialog";
import { Field } from "./ui";

export type ContestForm = { id: string; slug: string; title: string; prize: string; body: string; endsAt: string; ask: number; maxEntries: string; published: boolean; questions: Question[] };
const blank = (): Question => ({ id: Math.random().toString(36).slice(2, 10), q: "", options: ["", "", ""], answer: 0, cat: "" });

export function ContestEditor({ initial: c }: { initial?: ContestForm }) {
  const form = useRef<HTMLFormElement>(null);
  const [meta, setMeta] = useState({ id: c?.id ?? "", slug: c?.slug ?? "", published: c?.published ?? false });
  const [qs, setQs] = useState<Question[]>(c?.questions ?? []);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const editQ = (i: number, p: Partial<Question>) => { setQs((l) => l.map((q, k) => (k === i ? { ...q, ...p } : q))); setMsg(null); };
  const bank = qs.length || DEFAULT_QUESTIONS.length;

  const save = (published: boolean) => {
    if (!form.current!.reportValidity()) return;
    const bad = qs.findIndex((q) => !q.q.trim() || q.options.filter((o) => o.trim()).length < 2 || !q.options[q.answer]?.trim());
    if (bad >= 0) { setMsg({ ok: false, text: `السؤال ${bad + 1}: اكتب السؤال وخيارين على الأقل، واختار الإجابة الصحيحة من خيار مكتوب.` }); return; }
    const fd = new FormData(form.current!);
    fd.set("id", meta.id); fd.set("published", published ? "1" : "");
    // نشيل الخيارات الفاضية ونعدّل رقم الإجابة الصحيحة
    fd.set("questions", JSON.stringify(qs.map((q) => { const opts = q.options.map((o, k) => ({ o: o.trim(), k })).filter((x) => x.o); return { ...q, options: opts.map((x) => x.o), answer: opts.findIndex((x) => x.k === q.answer) }; })));
    start(async () => {
      const r = await saveContestAction(fd).catch(() => ({ ok: false as const, message: "ما قدرنا نحفظ. تأكد من الإنترنت وجرّب تاني." }));
      setMsg({ ok: r.ok, text: r.message });
      if (!r.ok) return;
      if (!meta.id) { location.replace(`/admin/contests/${r.id}?ok=${encodeURIComponent(r.message)}`); return; }
      setMeta({ id: r.id, slug: r.slug, published });
    });
  };

  return (
    <form ref={form} className="card stack" onSubmit={(e) => e.preventDefault()} onChange={() => setMsg(null)}>
      <div className="card-head"><h2>بيانات المسابقة</h2>
        {meta.id ? <span className="row" style={{ gap: 4 }}>
          <a className="nk-btn nk-btn-ghost nk-btn-sm" href={`/contests/${encodeURIComponent(meta.slug)}`} target="_blank"><ExternalLink size={16} aria-hidden /> افتح صفحتها</a>
          <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تحذف المسابقة وكل المشاركين فيها نهائياً؟", { danger: true, ok: "احذفها" })) start(() => deleteContestAction(meta.id)); }}><Trash2 size={16} aria-hidden /> احذف</button>
        </span> : null}
      </div>
      <div className="grid g2">
        <Field label="اسم المسابقة" name="title" required defaultValue={c?.title} hint="مثلاً: مسابقة عمرة رجب" />
        <Field label="الجائزة" name="prize" defaultValue={c?.prize} hint="مثلاً: عمرة كاملة بالتذاكر والفندق" />
        <Field label="آخر يوم للمشاركة" name="endsAt" type="date" defaultValue={c?.endsAt} hint="فاضي = مفتوحة لحدي ما تعمل القرعة." />
        <Field label="أقصى عدد مشاركين" name="maxEntries" ltr inputMode="numeric" defaultValue={c?.maxEntries} hint="فاضي = بدون حد. لما يكملوا، التسجيل بيتقفل براهو." />
        <Field label="الرابط" name="slug" ltr defaultValue={c?.slug} hint="فاضي = من الاسم." />
        <Field label="كم سؤال لكل مشارك؟" name="ask" ltr inputMode="numeric" defaultValue={String(c?.ask ?? 1)} required hint={`بتتختار عشوائي من ${bank} سؤال. واحد = سؤال واحد بس لكل زول.`} />
      </div>
      <Field label="الشروط والتفاصيل" name="body" textarea defaultValue={c?.body} hint="مثلاً: القرعة يوم كذا بين الجاوبوا صح، والفائز بنتواصل معاه في واتساب. كل سطر فقرة." />

      <div className="card-head" style={{ marginTop: 12 }}><h2>الأسئلة</h2><span>{qs.length ? `${qs.length} سؤال` : "الأسئلة الافتراضية (10 أسئلة عن العمرة)"}</span></div>
      {!qs.length ? (
        <p className="caption">ما كتبت أسئلة، فبتظهر الأسئلة الافتراضية عن الطواف والسعي والميقات. تقدر تنسخها وتعدّل فيها، أو تكتب أسئلتك من الأول.
          {" "}<button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setQs(DEFAULT_QUESTIONS.map((q) => ({ ...q, options: [...q.options] })))}>انسخ الأسئلة الافتراضية</button></p>
      ) : null}
      {qs.map((q, i) => (
        <fieldset key={q.id} className="nk-ct-q">
          <legend>السؤال {i + 1}</legend>
          <div className="grid g2">
            <div className="nk-field"><label className="nk-label" htmlFor={`q-${i}`}>السؤال</label><input id={`q-${i}`} className="nk-input" maxLength={300} value={q.q} onChange={(e) => editQ(i, { q: e.target.value })} /></div>
            <div className="nk-field"><label className="nk-label" htmlFor={`cat-${i}`}>القسم (اختياري)</label><input id={`cat-${i}`} className="nk-input" maxLength={40} placeholder="مثلاً: الطواف، السعي" value={q.cat} onChange={(e) => editQ(i, { cat: e.target.value })} /></div>
          </div>
          <div className="nk-ct-opts">
            {q.options.map((o, k) => (
              <div key={k} className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
                <input type="radio" name={`ans-${i}`} checked={q.answer === k} onChange={() => editQ(i, { answer: k })} aria-label={`الإجابة الصحيحة: الخيار ${k + 1}`} />
                <input className="nk-input" maxLength={120} value={o} placeholder={`الخيار ${k + 1}`} onChange={(e) => editQ(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} />
                {q.options.length > 2 ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" aria-label="امسح الخيار" onClick={() => editQ(i, { options: q.options.filter((_, j) => j !== k), answer: q.answer === k ? 0 : q.answer > k ? q.answer - 1 : q.answer })}><Trash2 size={15} aria-hidden /></button> : null}
              </div>
            ))}
          </div>
          <div className="row" style={{ gap: 6 }}>
            {q.options.length < 6 ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => editQ(i, { options: [...q.options, ""] })}><Plus size={15} aria-hidden /> خيار</button> : null}
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setQs((l) => l.filter((_, k) => k !== i))}><Trash2 size={15} aria-hidden /> امسح السؤال</button>
            <span className="caption">علّم الدائرة جنب الإجابة الصحيحة.</span>
          </div>
        </fieldset>
      ))}
      <div><button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" onClick={() => setQs((l) => [...l, blank()])}><Plus size={16} aria-hidden /> أضف سؤال</button></div>

      <div className="nk-le-bar">
        <button type="button" className="nk-btn nk-btn-primary nk-btn-md" disabled={busy} onClick={() => save(true)}>{busy ? "لحظة…" : meta.published ? "احفظ التعديل" : "انشر المسابقة"}</button>
        {!meta.published ? <button type="button" className="nk-btn nk-btn-secondary nk-btn-md" disabled={busy} onClick={() => save(false)}>احفظ كمسودة</button>
          : <button type="button" className="nk-btn nk-btn-ghost nk-btn-md" disabled={busy} onClick={() => save(false)}>أخفِها</button>}
        <span className="caption" role="status">{msg ? <b className={msg.ok ? "nk-ok-text" : "nk-err-text"}>{msg.text}</b> : meta.published ? "منشورة" : meta.id ? "مسودة" : ""}</span>
      </div>
    </form>
  );
}
