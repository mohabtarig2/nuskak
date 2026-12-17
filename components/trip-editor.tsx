"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { deleteTripAction, saveTripAction } from "@/app/actions/trips";
import { AUDIENCES, TRANSPORTS } from "@/lib/trips";
import { askConfirm } from "./confirm-dialog";
import { Field } from "./ui";

export type TripForm = Record<"id" | "slug" | "title" | "excerpt" | "audience" | "departAt" | "returnAt" | "closeAt" | "fromCity" | "transport" | "hotels" | "includes" | "excludes" | "body" | "currency" | "price" | "oldPrice" | "agencyPrice" | "deposit" | "cancelPolicy" | "capacity" | "minSize" | "holdHours", string> & { featured: boolean; published: boolean };

export function TripEditor({ initial: t }: { initial?: TripForm }) {
  const form = useRef<HTMLFormElement>(null);
  const leaving = useRef(false); // انتقال بعد الحفظ، بدون سؤال «تغادر الصفحة؟»
  const [meta, setMeta] = useState({ id: t?.id ?? "", slug: t?.slug ?? "", published: t?.published ?? false });
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { if (!leaving.current) e.preventDefault(); };
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const save = (published: boolean) => {
    if (!form.current!.reportValidity()) return;
    const fd = new FormData(form.current!);
    fd.set("id", meta.id);
    fd.set("published", published ? "1" : "");
    start(async () => {
      const r = await saveTripAction(fd).catch(() => ({ ok: false as const, message: "ما قدرنا نحفظ. تأكد من الإنترنت وجرّب مرة أخرى، وكلامك لسه موجود هنا." }));
      setMsg({ ok: r.ok, text: r.message });
      if (!r.ok) return;
      setDirty(false);
      // فوج جديد: ننتقل لصفحته عشان يظهر قسم الحجوزات
      if (!meta.id) { leaving.current = true; location.replace(`/admin/trips/${r.id}?ok=${encodeURIComponent(r.message)}`); }
      setMeta({ id: r.id, slug: r.slug, published });
    });
  };
  const remove = async () => {
    if (!(await askConfirm("تحذف الفوج نهائياً؟", { danger: true, ok: "احذفه" }))) return;
    start(async () => { const r = await deleteTripAction(meta.id); if (r && !r.ok) setMsg({ ok: false, text: r.message }); });
  };
  const touch = () => { setDirty(true); setMsg(null); };

  return (
    <>
      <div className="nk-le-bar">
        <button type="button" className="nk-btn nk-btn-primary nk-btn-md" disabled={busy} onClick={() => save(true)}>{busy ? <><span className="spin" aria-hidden /> لحظة…</> : meta.published ? "احفظ التعديل" : "انشر"}</button>
        {!meta.published ? <button type="button" className="nk-btn nk-btn-secondary nk-btn-md" disabled={busy} onClick={() => save(false)}>احفظ كمسودة</button> : null}
        <span className="caption" role="status">{msg ? <b className={msg.ok ? "nk-ok-text" : "nk-err-text"}>{msg.text}</b> : dirty ? "عندك تعديلات ما اتحفظت" : meta.published ? "منشور" : meta.id ? "مسودة" : ""}</span>
        {meta.id ? (
          <span className="row" style={{ marginInlineStart: "auto", gap: 4 }}>
            <a className="nk-btn nk-btn-ghost nk-btn-sm" href={`/offers/${encodeURIComponent(meta.slug)}`} target="_blank"><ExternalLink size={16} aria-hidden /> افتح صفحته</a>
            {meta.published ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تخفيه من الموقع؟ الحجوزات المسجّلة بتفضل زي ما هي.")) save(false); }}>أخفِه</button> : null}
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={remove}><Trash2 size={16} aria-hidden /> احذف</button>
          </span>
        ) : null}
      </div>
      <form ref={form} className="stack-6" onInput={touch} onChange={touch} onSubmit={(e) => { e.preventDefault(); save(meta.published); }}>
        <section className="card">
          <h2>التعريف</h2>
          <Field label="اسم الفوج أو العرض" name="title" defaultValue={t?.title} placeholder="مثال: فوج رجب من بورتسودان" required />
          <Field label="وصف قصير" name="excerpt" defaultValue={t?.excerpt} hint="جملة واحدة تظهر في البطاقة وفي واتساب." />
          <div className="grid g2">
            <Field label="لمنو؟" name="audience" options={AUDIENCES} defaultValue={t?.audience ?? "ALL"} hint="«الوكالات فقط» ما بيظهر إلا لوكالة داخلة بحسابها." />
            <Field label="رابط الصفحة (اختياري)" name="slug" ltr defaultValue={t?.slug} placeholder="rajab-group" hint="بالإنجليزي أحسن لواتساب. فاضي = من الاسم." />
          </div>
          <label className="nk-check"><input type="checkbox" name="featured" defaultChecked={t?.featured} /> <span>عرض مميز: يظهر في الأول وفي الصفحة التعريفية</span></label>
        </section>
        <section className="card">
          <h2>المواعيد والعدد</h2>
          <p className="caption">عرض بدون موعد؟ خلّي التواريخ فاضية. بدون عدد محدد؟ خلّي المقاعد فاضية.</p>
          <div className="grid g3">
            <Field label="تاريخ السفر" name="departAt" type="date" defaultValue={t?.departAt} />
            <Field label="تاريخ الرجوع" name="returnAt" type="date" defaultValue={t?.returnAt} />
            <Field label="آخر يوم للحجز" name="closeAt" type="date" defaultValue={t?.closeAt} />
            <Field label="عدد المقاعد" name="capacity" ltr inputMode="numeric" defaultValue={t?.capacity} />
            <Field label="أقل عدد عشان يطلع الفوج" name="minSize" ltr inputMode="numeric" defaultValue={t?.minSize} />
            <Field label="الحجز المؤقت (ساعات)" name="holdHours" ltr inputMode="numeric" defaultValue={t?.holdHours ?? "24"} hint="بعدها المقعد برجع للبيع لو ما اتأكد." />
          </div>
        </section>
        <section className="card">
          <h2>السعر والعربون</h2>
          <div className="grid g3">
            <Field label="السعر للشخص" name="price" ltr inputMode="decimal" defaultValue={t?.price} required />
            <Field label="العملة" name="currency" options={[{ value: "SAR", label: "ريال سعودي" }, { value: "AED", label: "درهم إماراتي" }]} defaultValue={t?.currency ?? "SAR"} />
            <Field label="السعر قبل الخصم" name="oldPrice" ltr inputMode="decimal" defaultValue={t?.oldPrice} hint="اكتبه بس لو فعلاً كنت بتبيع بيه." />
            <Field label="سعر الوكالات للمقعد" name="agencyPrice" ltr inputMode="decimal" defaultValue={t?.agencyPrice} hint="يظهر للوكالة بعد الدخول بحسابها فقط." />
            <Field label="العربون للشخص" name="deposit" ltr inputMode="decimal" defaultValue={t?.deposit} hint="فاضي = المبلغ كامل." />
          </div>
          <Field label="شروط الإلغاء والاسترجاع" name="cancelPolicy" textarea defaultValue={t?.cancelPolicy} hint="للفوج ده بس. بتظهر للعميل قبل الحجز." />
        </section>
        <section className="card">
          <h2>البيشملو</h2>
          <div className="grid g2">
            <Field label="السفر من" name="fromCity" defaultValue={t?.fromCity} placeholder="بورتسودان" />
            <Field label="وسيلة السفر" name="transport" options={TRANSPORTS} defaultValue={t?.transport} placeholder="ما محددة" />
            <Field label="شامل (كل بند في سطر)" name="includes" textarea defaultValue={t?.includes} placeholder={"التأشيرة\nالسكن في مكة 5 ليالي"} />
            <Field label="غير شامل (كل بند في سطر)" name="excludes" textarea defaultValue={t?.excludes} placeholder="الوجبات" />
          </div>
          <Field label="السكن" name="hotels" textarea defaultValue={t?.hotels} placeholder="اسم الفندق، وبُعده عن الحرم" />
          <Field label="برنامج الرحلة وتفاصيل زيادة (اختياري)" name="body" textarea defaultValue={t?.body} hint="سطر فاضي = فقرة جديدة. ابدأ السطر بـ ## للعنوان، وبـ - للقائمة." />
        </section>
      </form>
    </>
  );
}
