"use client";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { SearchSelect } from "./search-select";
import { Bold, ExternalLink, Heading2, ImagePlus, Link2, List, ListOrdered, MessageSquareWarning, Trash2, type LucideIcon } from "lucide-react";
import { deleteArticleAction, saveArticleAction } from "@/app/actions/articles";
import { ARTICLE_LIMITS, CATEGORIES, IMAGE_LIMITS, imagesIn, slugify, type ArticleInput } from "@/lib/articles";
import { NO_PRICE, PRICE } from "@/lib/landing";
import { ArticleBody } from "./article-body";
import { askConfirm } from "./confirm-dialog";
import { ImagePicker, type Picked } from "./image-picker";

const EMPTY: ArticleInput = { id: null, slug: "", title: "", excerpt: "", category: "general", body: "", cover: "", coverAlt: "", published: false };

const TOOLS: { label: string; icon: LucideIcon; pre?: string; wrap?: [string, string]; sample: string }[] = [
  { label: "عنوان", icon: Heading2, pre: "## ", sample: "عنوان الفقرة" },
  { label: "عريض", icon: Bold, wrap: ["**", "**"], sample: "كلمة" },
  { label: "قائمة", icon: List, pre: "- ", sample: "بند" },
  { label: "قائمة مرقّمة", icon: ListOrdered, pre: "1. ", sample: "خطوة" },
  { label: "تنبيه", icon: MessageSquareWarning, pre: "> ", sample: "انتبه لكذا" },
  { label: "رابط", icon: Link2, wrap: ["[", "](https://)"], sample: "نص الرابط" },
];

export function ArticleEditor({ initial, price }: { initial?: ArticleInput; price: string | null }) {
  const [a, setA] = useState<ArticleInput>(initial ?? EMPTY);
  const [saved, setSaved] = useState(() => JSON.stringify(initial ?? EMPTY));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const [picking, setPicking] = useState<{ to: "body" | "cover"; file?: File } | null>(null);
  const caret = useRef(0); // مكان المؤشر لما فتح نافذة الصورة
  const area = useRef<HTMLTextAreaElement>(null);
  const uid = useId();
  const dirty = JSON.stringify(a) !== saved;
  const edit = (p: Partial<ArticleInput>) => { setA((x) => ({ ...x, ...p })); setMsg(null); };

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = (published: boolean) => start(async () => {
    const next = { ...a, published };
    const r = await saveArticleAction(next).catch(() => ({ ok: false as const, message: "ما قدرنا نحفظ. تأكد من الإنترنت وجرّب مرة أخرى، وكلامك لسه موجود هنا." }));
    setMsg({ ok: r.ok, text: r.message });
    if (!r.ok) return;
    const done = { ...next, id: r.id, slug: r.slug };
    setA(done);
    setSaved(JSON.stringify(done));
    if (!a.id) history.replaceState(null, "", `/admin/articles/${r.id}`);
  });

  const insert = (t: (typeof TOOLS)[number]) => {
    const el = area.current!;
    const { selectionStart: s, selectionEnd: e } = el;
    const picked = a.body.slice(s, e);
    let text: string, from: number, len: number;
    if (t.wrap) { const v = picked || t.sample; text = t.wrap[0] + v + t.wrap[1]; from = s + t.wrap[0].length; len = v.length; }
    else {
      const lead = s && a.body[s - 1] !== "\n" ? "\n\n" : "";
      const v = (picked || t.sample).split("\n").map((l) => t.pre + l).join("\n");
      text = lead + v; from = s + lead.length + t.pre!.length; len = v.length - t.pre!.length;
    }
    edit({ body: a.body.slice(0, s) + text + a.body.slice(e) });
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(from, from + len); });
  };

  const pick = (file?: File) => { caret.current = area.current?.selectionStart ?? a.body.length; setPicking({ to: "body", file }); };
  // to ثابت مع كل نافذة: لو فتح نافذة تانية أثناء الرفع، كل صورة تنزل مكانها
  const placed = (to: "body" | "cover") => (p: Picked) => {
    setPicking((x) => (x?.to === to ? null : x));
    if (to === "cover") edit({ cover: p.url, coverAlt: p.alt });
    else setA((x) => {
      const clean = (s: string) => s.replace(/[[\]"\n]/g, " ").trim();
      const before = x.body.slice(0, caret.current).replace(/\s+$/, ""), after = x.body.slice(caret.current).replace(/^\s+/, "");
      return { ...x, body: [before, `![${clean(p.alt)}](${p.url}${p.caption ? ` "${clean(p.caption)}"` : ""})`, after].filter(Boolean).join("\n\n") };
    });
  };
  const noAlt = imagesIn(a.body).filter((i) => !i.alt).length;
  const fill = (s: string) => s.split(PRICE).join(price || NO_PRICE);
  return (
    <>
      <div className="nk-le-bar">
        <button type="button" className="nk-btn nk-btn-primary nk-btn-md" disabled={busy || (a.published && !dirty)} onClick={() => save(true)}>{busy ? <><span className="spin" aria-hidden /> لحظة…</> : a.published ? "احفظ التعديل" : "انشر المقال"}</button>
        {!a.published ? <button type="button" className="nk-btn nk-btn-secondary nk-btn-md" disabled={busy || !dirty} onClick={() => save(false)}>احفظ كمسودة</button> : null}
        <span className="caption" role="status">{msg ? <b className={msg.ok ? "nk-ok-text" : "nk-err-text"}>{msg.text}</b> : dirty ? "عندك تعديلات ما اتحفظت" : a.published ? "منشور" : a.id ? "مسودة" : ""}</span>
        <span className="row" style={{ marginInlineStart: "auto", gap: 4 }}>
          {a.id && !dirty ? <a className="nk-btn nk-btn-ghost nk-btn-sm" href={`/blog/${encodeURIComponent(a.slug)}`} target="_blank"><ExternalLink size={16} aria-hidden /> افتح المقال</a> : null}
          {a.published ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تخفي المقال من الموقع؟ بيفضل محفوظ عندك كمسودة.")) save(false); }}>أخفِ المقال</button> : null}
          {a.id ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تحذف المقال نهائياً؟ لو احتمال تحتاجه، أخفه بدل الحذف.", { danger: true, ok: "احذفه" })) start(() => deleteArticleAction(a.id!)); }}><Trash2 size={16} aria-hidden /> احذف</button> : null}
        </span>
      </div>
      <div className="nk-le">
        <section className="card">
          <div className="nk-field"><label className="nk-label" htmlFor={`${uid}t`}>عنوان المقال</label><input id={`${uid}t`} className="nk-input" maxLength={ARTICLE_LIMITS.title} value={a.title} placeholder="مثال: كم تاخد التأشيرة في رمضان؟" onChange={(e) => edit({ title: e.target.value })} /></div>
          <div className="nk-field"><label className="nk-label" htmlFor={`${uid}c`}>القسم</label><SearchSelect id={`${uid}c`} searchable={false} value={a.category} onChange={(v) => edit({ category: v })} options={CATEGORIES.map((c) => ({ value: c.key, label: c.label }))} /></div>
          <div className="nk-field">
            <span className="nk-label">صورة الغلاف (اختيارية)</span>
            {picking?.to === "cover" ? <ImagePicker onDone={placed("cover")} onCancel={() => setPicking(null)} /> : a.cover ? (
              <div className="nk-le-item nk-img-pick">
                <img src={`${a.cover}?w=800`} alt={a.coverAlt} />
                <div className="nk-field"><label className="nk-label" htmlFor={`${uid}k`}>وصف الصورة لقوقل</label><input id={`${uid}k`} className="nk-input" maxLength={IMAGE_LIMITS.alt} value={a.coverAlt} onChange={(e) => edit({ coverAlt: e.target.value })} /></div>
                <div className="row"><button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" onClick={() => setPicking({ to: "cover" })}>بدّل الصورة</button><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => edit({ cover: "", coverAlt: "" })}>شيلها</button></div>
              </div>
            ) : <div><button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" onClick={() => setPicking({ to: "cover" })}><ImagePlus size={16} aria-hidden /> أضف غلاف</button></div>}
            <div className="nk-hint">بتظهر في قائمة المقالات ولما ترسل الرابط في واتساب. بدونها بتظهر رسمة القسم.</div>
          </div>
          <div className="nk-field"><label className="nk-label" htmlFor={`${uid}e`}>الملخص</label><textarea id={`${uid}e`} className="nk-input" rows={2} maxLength={ARTICLE_LIMITS.excerpt} value={a.excerpt} onChange={(e) => edit({ excerpt: e.target.value })} /><div className="nk-hint">جملة أو جملتين تظهر في القائمة وفي قوقل.</div></div>
          <div className="nk-field">
            <label className="nk-label" htmlFor={`${uid}b`}>المقال</label>
            <div className="nk-ae-tools" role="toolbar" aria-label="تنسيق النص">{TOOLS.map((t) => <button key={t.label} type="button" onClick={() => insert(t)}><t.icon size={17} aria-hidden /> {t.label}</button>)}<button type="button" onClick={() => pick()}><ImagePlus size={17} aria-hidden /> صورة</button></div>
            {picking?.to === "body" ? <ImagePicker key={picking.file?.name} file={picking.file} caption onDone={placed("body")} onCancel={() => setPicking(null)} /> : null}
            <textarea ref={area} id={`${uid}b`} className="nk-input nk-ae-body" rows={20} maxLength={ARTICLE_LIMITS.body} value={a.body} onChange={(e) => edit({ body: e.target.value })}
              onPaste={(e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/")); if (f) { e.preventDefault(); pick(f); } }} />
            {noAlt ? <div className="nk-error" role="alert">في {noAlt === 1 ? "صورة" : `${noAlt} صور`} بدون وصف. اكتب الوصف بين القوسين [ ] عشان تقدر تنشر.</div> : null}
            <div className="nk-hint">سطر فاضي = فقرة جديدة. الصورة بتنزل مكان المؤشر، وتقدر تلصقها من الحافظة طوالي. اكتب <b>{PRICE}</b> ويظهر مكانها سعر المعتمر الحالي.</div>
          </div>
          <div className="nk-field"><label className="nk-label" htmlFor={`${uid}s`}>رابط المقال (اختياري)</label><input id={`${uid}s`} className="nk-input ltr" dir="ltr" maxLength={200} value={a.slug} placeholder={slugify(a.title) || "umrah-ramadan"} onChange={(e) => edit({ slug: e.target.value })} onBlur={(e) => e.target.value && edit({ slug: slugify(e.target.value) })} /><div className="nk-hint">{initial?.published ? "لو غيّرته، الروابط القديمة ما بتفتح." : "بالإنجليزي أحسن، لأنه بيظهر قصير في واتساب. لو خليته فاضي بناخده من العنوان."}</div></div>
        </section>
        <div className="nk-le-preview">
          <b>معاينة</b>
          <div className="nk-ae-view">{a.cover ? <img src={`${a.cover}?w=800`} alt={a.coverAlt} /> : null}<h1>{fill(a.title) || "عنوان المقال"}</h1>{a.excerpt ? <p className="muted">{fill(a.excerpt)}</p> : null}<ArticleBody text={fill(a.body)} /></div>
        </div>
      </div>
    </>
  );
}
