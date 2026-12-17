"use client";
import { useEffect, useId, useState, useTransition } from "react";
import { ImagePlus } from "lucide-react";
import { uploadImageAction } from "@/app/actions/images";
import { IMAGE_LIMITS, slugify } from "@/lib/articles";

export type Picked = { url: string; alt: string; caption: string };

/** رفع صورة مع بيانات قوقل: الوصف واسم الملف */
export function ImagePicker({ file: first, caption: withCaption, onDone, onCancel }: { file?: File | null; caption?: boolean; onDone: (p: Picked) => void; onCancel: () => void }) {
  const uid = useId();
  const [file, setFile] = useState<File | null>(first ?? null);
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [name, setName] = useState("");
  const [caption, setCaption] = useState("");
  const [err, setErr] = useState("");
  const [busy, start] = useTransition();
  useEffect(() => {
    if (!file) return setUrl("");
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  const add = () => {
    if (!file) return setErr("اختر صورة.");
    if (!alt.trim()) return setErr("اكتب وصف الصورة. قوقل بيقراه عشان يفهم الصورة.");
    setErr("");
    const fd = new FormData();
    fd.set("file", file);
    fd.set("name", name || alt);
    start(async () => {
      const r = await uploadImageAction(fd).catch(() => ({ ok: false as const, message: "ما قدرنا نرفع الصورة. تأكد من الإنترنت وجرّب مرة أخرى." }));
      if (r.ok) onDone({ url: r.url, alt: alt.trim(), caption: caption.trim() });
      else setErr(r.message);
    });
  };
  return (
    <div className="nk-le-item nk-img-pick">
      {url ? <img src={url} alt="" /> : null}
      <div className="nk-field"><label className="nk-label" htmlFor={`${uid}f`}>{file ? "بدّل الصورة" : "الصورة"}</label><input id={`${uid}f`} type="file" accept="image/jpeg,image/png,image/webp" className="nk-input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><div className="nk-hint">JPG أو PNG أو WebP، لحد 10 ميجابايت. بنصغّرها براها عشان الصفحة تفتح سريع.</div></div>
      <div className="nk-field"><label className="nk-label" htmlFor={`${uid}a`}>وصف الصورة لقوقل</label><input id={`${uid}a`} className="nk-input" maxLength={IMAGE_LIMITS.alt} value={alt} placeholder="مثال: معتمرون يطوفون حول الكعبة ليلاً" onChange={(e) => setAlt(e.target.value)} /><div className="nk-hint">وصف الظاهر في الصورة في جملة. بيفيد قوقل، والناس المكفوفين كمان.</div></div>
      {withCaption ? <div className="nk-field"><label className="nk-label" htmlFor={`${uid}c`}>تعليق تحت الصورة (اختياري)</label><input id={`${uid}c`} className="nk-input" maxLength={IMAGE_LIMITS.caption} value={caption} onChange={(e) => setCaption(e.target.value)} /></div> : null}
      <div className="nk-field"><label className="nk-label" htmlFor={`${uid}n`}>اسم الملف (اختياري)</label><input id={`${uid}n`} className="nk-input ltr" dir="ltr" maxLength={60} value={name} placeholder={slugify(alt).slice(0, 60) || "tawaf-kaaba-night"} onChange={(e) => setName(e.target.value)} onBlur={() => setName(slugify(name))} /><div className="nk-hint">بيظهر في رابط الصورة. لو خليته فاضي بناخده من الوصف.</div></div>
      {err ? <div className="nk-error" role="alert">{err}</div> : null}
      <div className="row"><button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={busy} onClick={add}>{busy ? <><span className="spin" aria-hidden /> بنرفعها…</> : <><ImagePlus size={16} aria-hidden /> أضف الصورة</>}</button><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={onCancel}>إلغاء</button></div>
    </div>
  );
}
