"use client";
import { useEffect, useId, useRef, useState, type DragEvent } from "react";
import { ASPECTS, CropModal } from "./cropper";
import { PencilLine, ScanLine, TriangleAlert } from "lucide-react";

/* ─────────────────────────────────────────────
 * رفع الملفات: سحب وإفلات + ضغط الصورة في المتصفح + مؤشر تقدّم
 * القيمة المرسلة مع الفورم = معرّف الملف بعد رفعه (حقل مخفي بنفس الاسم)
 * ───────────────────────────────────────────── */

export type UploadKind = "passport" | "photo" | "visa" | "receipt" | "join" | "doc";

const PROFILE: Record<UploadKind, { maxDim: number; quality: number; pdf: boolean }> = {
  passport: { maxDim: 2000, quality: 0.86, pdf: true }, // دقة كافية لقراءة سطري MRZ
  photo: { maxDim: 900, quality: 0.85, pdf: false },
  visa: { maxDim: 2000, quality: 0.85, pdf: true },
  receipt: { maxDim: 1600, quality: 0.8, pdf: true },
  join: { maxDim: 1800, quality: 0.82, pdf: true },
  doc: { maxDim: 1800, quality: 0.82, pdf: true },
};

const MAX = 8 * 1024 * 1024;

export const fmtSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} ميجا` : `${Math.max(1, Math.round(n / 1024))} كيلو`);

/** تصغير الأبعاد وضغط JPEG. لا يكبّر الملف أبداً */
async function compress(file: File, maxDim: number, quality: number): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

function send(file: File, kind: UploadKind, onProgress: (p: number) => void) {
  return new Promise<{ id: string; mime: string; size: number }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/upload?kind=${kind}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      let body: { id?: string; mime?: string; size?: number; error?: string } = {};
      try { body = JSON.parse(xhr.responseText); } catch { /* */ }
      if (xhr.status >= 200 && xhr.status < 300 && body.id) resolve({ id: body.id, mime: body.mime!, size: body.size! });
      else reject(new Error(body.error || "تعذّر الرفع. حاول مرة أخرى."));
    };
    xhr.onerror = () => reject(new Error("انقطع الاتصال أثناء الرفع. حاول مرة أخرى."));
    const fd = new FormData();
    fd.append("file", file);
    xhr.send(fd);
  });
}

type State =
  | { s: "idle" }
  | { s: "prep"; name: string }
  | { s: "up"; name: string; pct: number; preview?: string }
  | { s: "done"; name: string; preview?: string; pdf: boolean; from: number; to: number; cropped: boolean; auto?: boolean }
  | { s: "error"; msg: string };

export type FileDropProps = {
  name: string;
  label: string;
  hint?: string;
  kind: UploadKind;
  required?: boolean;
  disabled?: boolean;
  flag?: boolean;
  existing?: { id: string; mime?: string } | null;
  compact?: boolean;
  /** tall: مربع طويل مكان عارض الجواز · portrait: بمقاس صورة الجواز */
  variant?: "tall" | "portrait";
  onUploaded?: (f: { id: string; mime: string }) => void;
  onCleared?: () => void;
};

export function FileDrop(p: FileDropProps) {
  const uid = useId();
  const prof = PROFILE[p.kind];
  const [st, setSt] = useState<State>({ s: "idle" });
  const [id, setId] = useState("");
  const [over, setOver] = useState(false);
  const [badThumb, setBadThumb] = useState(false);
  const [cropping, setCropping] = useState<false | "first" | "again">(false);
  const cam = useRef<HTMLInputElement>(null);
  // الجواز والصورة الشخصية: نافذة القص تفتح أول ما يختار الصورة، قبل الرفع والقراءة
  const autoCrop = p.kind === "passport" || p.kind === "photo";
  const orig = useRef<File | null>(null); // الملف الأصلي: القص دائماً منه، فيقدر يعيد القص بحرية
  const proxy = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const accept = prof.pdf ? "image/jpeg,image/png,image/webp,image/*,application/pdf" : "image/jpeg,image/png,image/webp,image/*";
  const needs = p.required && !p.existing;

  // التحقق قبل الإرسال: لا يمر الفورم أثناء الرفع أو بدون ملف إلزامي
  useEffect(() => {
    const msg = st.s === "prep" || st.s === "up" ? `انتظر حتى يكتمل رفع «${p.label}».` : needs && !id ? `ارفع ${p.label}.` : "";
    proxy.current?.setCustomValidity(msg);
  }, [st.s, id, needs, p.label]);

  // الصورة الشخصية: لو ما رفعها، نعبّيها بالوجه المقصوص من صورة الجواز (يقدر يستبدلها)
  const auto = useRef(false);
  const idNow = useRef(""), busyNow = useRef(false);
  idNow.current = id;
  busyNow.current = st.s === "prep" || st.s === "up";
  const hasExisting = !!p.existing;
  useEffect(() => {
    if (p.kind !== "photo" || p.disabled) return;
    const on = (e: Event) => {
      const f = (e as CustomEvent<{ id: string } | null>).detail;
      if (busyNow.current || ((idNow.current || hasExisting) && !auto.current)) return; // اختار صورته بنفسه
      if (!f) {
        if (auto.current) { auto.current = false; setId(""); setSt({ s: "idle" }); }
        return;
      }
      auto.current = true;
      orig.current = null;
      setId(f.id);
      setSt({ s: "done", name: "من صورة الجواز", preview: `/api/files/${f.id}`, pdf: false, from: 0, to: 0, cropped: false, auto: true });
    };
    window.addEventListener("nk:passport-photo", on);
    return () => window.removeEventListener("nk:passport-photo", on);
  }, [p.kind, p.disabled, hasExisting]);

  const lastPreview = useRef<string | undefined>(undefined);
  useEffect(() => () => { if (lastPreview.current) URL.revokeObjectURL(lastPreview.current); }, []);

  /** stage: new = ملف اختاره للتو، cropped = بعد القص، asis = رفض القص فنرفع الأصل */
  async function handle(file?: File | null, stage: "new" | "cropped" | "asis" = "new") {
    if (!file || p.disabled) return;
    const cropped = stage === "cropped";
    auto.current = false;
    if (stage === "new") {
      orig.current = file.type.startsWith("image/") ? file : null;
      if (orig.current && autoCrop) { setCropping("first"); return; }
    }
    const shown = orig.current?.name ?? file.name;
    const fromSize = orig.current?.size ?? file.size;
    const okType = file.type.startsWith("image/") || (prof.pdf && file.type === "application/pdf");
    if (!okType) return setSt({ s: "error", msg: prof.pdf ? "الصيغ المسموحة: صورة (JPG / PNG) أو PDF." : "الصيغ المسموحة: صورة JPG أو PNG." });
    setId("");
    setSt({ s: "prep", name: shown });
    const small = await compress(file, prof.maxDim, prof.quality);
    if (small.size > MAX) return setSt({ s: "error", msg: `الملف ${fmtSize(small.size)} — الحد الأقصى 8 ميجا.` });
    if (lastPreview.current) URL.revokeObjectURL(lastPreview.current);
    const preview = small.type.startsWith("image/") ? URL.createObjectURL(small) : undefined;
    lastPreview.current = preview;
    setSt({ s: "up", name: shown, pct: 0, preview });
    try {
      const r = await send(small, p.kind, (pct) => setSt((o) => (o.s === "up" ? { ...o, pct } : o)));
      setId(r.id);
      setSt({ s: "done", name: shown, preview, pdf: r.mime === "application/pdf", from: fromSize, to: small.size, cropped });
      p.onUploaded?.({ id: r.id, mime: r.mime });
    } catch (e) {
      setSt({ s: "error", msg: (e as Error).message });
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    handle(e.dataTransfer.files?.[0]);
  }

  function reset() {
    p.onCleared?.();
    auto.current = false;
    setId("");
    setSt({ s: "idle" });
    orig.current = null;
    if (input.current) input.current.value = "";
  }

  const busy = st.s === "prep" || st.s === "up";
  const existingUrl = p.existing ? `/api/files/${p.existing.id}` : null;

  return (
    <div className={`nk-field nk-drop-field${p.compact ? " compact" : ""}${p.variant ? ` is-${p.variant}` : ""}`}>
      <div className="nk-label" id={`${uid}-l`}>
        <span className={p.flag ? "field-flag" : undefined}>{p.label}</span>
        {p.required ? <span className="nk-req" aria-hidden> *</span> : null}
      </div>
      <input type="hidden" name={p.name} value={id} />

      {st.s === "done" ? (
        <div className="nk-drop is-done" role="status">
          <div className="nk-drop-thumb">{st.pdf ? <span className="pdf">PDF</span> : st.preview ? <img src={st.preview} alt="" /> : null}</div>
          <div className="nk-drop-info">
            <div className="nk-drop-ok"><CheckIcon /> {st.auto ? "من صورة الجواز" : st.cropped ? "تم القص والرفع" : "تم الرفع"}</div>
            {st.auto ? null : <div className="nk-drop-name" dir="auto">{st.name}</div>}
            <div className="caption">{st.auto ? "قصصناها تلقائياً. عندك أوضح؟ استبدلها." : st.to < st.from ? <>ضُغطت من {fmtSize(st.from)} إلى <strong>{fmtSize(st.to)}</strong></> : fmtSize(st.to)}</div>
          </div>
          <div className="nk-drop-actions">
            {orig.current && !st.pdf ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm nk-crop-btn" onClick={() => setCropping("again")}><CropIcon /> قص</button> : null}
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => input.current?.click()}>استبدل</button>
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={reset} aria-label={`احذف ${p.label}`}>احذف</button>
          </div>
        </div>
      ) : busy ? (
        <div className="nk-drop is-busy" role="status" aria-live="polite">
          <div className="nk-drop-thumb">{st.s === "up" && st.preview ? <img src={st.preview} alt="" /> : <span className="spin" aria-hidden />}</div>
          <div className="nk-drop-info">
            <div className="nk-drop-name" dir="auto">{st.name}</div>
            <div className="caption">{st.s === "prep" ? "نجهّز الصورة ونقلّل حجمها…" : `جارٍ الرفع… ${st.pct}%`}</div>
            <div className="nk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={st.s === "up" ? st.pct : 0} aria-labelledby={`${uid}-l`}>
              <span style={{ width: `${st.s === "up" ? Math.max(4, st.pct) : 4}%` }} className={st.s === "prep" ? "indeterminate" : undefined} />
            </div>
          </div>
        </div>
      ) : (
        <label htmlFor={`${uid}-f`}
          className={`nk-drop${over ? " is-over" : ""}${p.disabled ? " is-disabled" : ""}${st.s === "error" ? " is-error" : ""}`}
          onDragOver={(e) => { e.preventDefault(); if (!p.disabled) setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          {existingUrl ? (
            <a className="nk-drop-thumb" href={existingUrl} target="_blank" rel="noreferrer" title="افتح الملف الحالي" onClick={(e) => e.stopPropagation()}>
              {p.existing?.mime === "application/pdf" || badThumb ? <span className="pdf">ملف</span> : <img src={existingUrl} alt="" onError={() => setBadThumb(true)} />}
            </a>
          ) : <UploadIcon />}
          <div className="nk-drop-info">
            {p.disabled ? (
              <div className="caption">{existingUrl ? "الملف الحالي — غير مطلوب تعديله." : "غير متاح."}</div>
            ) : (
              <>
                <div className="nk-drop-cta"><span className="nk-drop-drag">{existingUrl ? "مرفوع. اسحب ملفاً جديداً هنا لاستبداله، أو:" : "اسحب الصورة هنا، أو:"}</span><span className="nk-drop-tap">{existingUrl ? "مرفوع. لاستبداله:" : "ارفع الصورة:"}</span></div>
                <div className="nk-drop-btns">
                  <span className="nk-btn nk-btn-primary nk-btn-sm"><FolderIcon /> اختر من جهازك</span>
                  <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm nk-drop-cam" onClick={(e) => { e.preventDefault(); e.stopPropagation(); cam.current?.click(); }}><CameraIcon /> صوّر الآن</button>
                </div>
                {p.variant === "portrait" ? null : <div className="caption">{p.hint ?? (prof.pdf ? "صورة أو PDF — حتى 8 ميجا. الصور تُضغط تلقائياً." : "صورة JPG أو PNG — تُضغط تلقائياً.")}</div>}
              </>
            )}
            {st.s === "error" ? <div className="nk-error" role="alert">{st.msg}</div> : null}
          </div>
        </label>
      )}

      <input ref={input} id={`${uid}-f`} type="file" accept={accept} className="nk-drop-input" disabled={p.disabled}
        aria-labelledby={`${uid}-l`} tabIndex={st.s === "done" || busy ? -1 : 0}
        onChange={(e) => handle(e.target.files?.[0])}
        onClick={(e) => { (e.target as HTMLInputElement).value = ""; }} />
      {/* الكاميرا مباشرة (في الجوال) */}
      <input ref={cam} type="file" accept="image/*" capture="environment" className="nk-drop-input" tabIndex={-1} aria-hidden disabled={p.disabled}
        onChange={(e) => handle(e.target.files?.[0])}
        onClick={(e) => { (e.target as HTMLInputElement).value = ""; }} />
      <input ref={proxy} className="nk-drop-proxy" tabIndex={-1} aria-hidden value={id} onChange={() => {}} />
      {cropping && orig.current ? (
        <CropModal file={orig.current} title={p.label} aspects={ASPECTS[p.kind === "passport" ? "passport" : p.kind === "photo" ? "photo" : "doc"]}
          hint={p.kind === "passport" ? "حدّد صفحة البيانات كاملة مع السطرين السفليين (<<<)، ودوّرها لو مقلوبة — القراءة تكون أدق." : p.kind === "photo" ? "حدّد الوجه والكتفين. «صورة جواز 4.5×3.5» تعطيك المقاس المعتاد." : undefined}
          cancelLabel={cropping === "first" ? "ارفعها بدون قص" : "إلغاء"}
          onCancel={() => { const first = cropping === "first"; setCropping(false); if (first) handle(orig.current, "asis"); }}
          onApply={(f) => { setCropping(false); handle(f, "cropped"); }} />
      ) : null}
    </div>
  );
}

/* ─────────────────────────────────────────────
 * جواز السفر: بعد الرفع تُقرأ البيانات تلقائياً وتُعبّأ الحقول للمراجعة
 * ───────────────────────────────────────────── */

const LABELS: Record<string, string> = {
  fullName: "الاسم الكامل", passportNo: "رقم الجواز", nationality: "الجنسية", birthDate: "تاريخ الميلاد",
  gender: "الجنس", passportExpiry: "تاريخ انتهاء الجواز", issuer: "جهة الإصدار",
  birthPlace: "مكان الميلاد", passportIssuedAt: "تاريخ إصدار الجواز",
};
// حقول الجواز اللي ممكن ما تتقري، فنطلب إكمالها يدوياً
const MANUAL = ["birthPlace", "passportIssuedAt", "issuer"];

type Read = { status: "idle" } | { status: "reading" } | { status: "ok"; filled: string[]; unsure: string[]; skipped: string[] } | { status: "fail"; msg: string };

export function PassportDrop(p: Omit<FileDropProps, "kind" | "onUploaded">) {
  const box = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<Read>({ status: "idle" });

  /** نقص الوجه من الجواز بالتوازي مع قراءة البيانات؛ حقل الصورة يقرر هل يأخذها */
  async function fillPhoto(fileId: string) {
    try {
      const res = await fetch("/api/passport/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId }) });
      const r = await res.json();
      if (r.status === "ok") window.dispatchEvent(new CustomEvent("nk:passport-photo", { detail: { id: r.id } }));
    } catch { /* الصورة اختيارية هنا: يرفعها بنفسه */ }
  }

  // تاريخ عدّله المستخدم بعد القراءة ← ما عاد «مقروءاً آلياً»
  useEffect(() => {
    const on = (e: Event) => {
      const k = (e as CustomEvent<string>).detail;
      setRead((r) => (r.status === "ok" ? { ...r, filled: r.filled.filter((x) => x !== k) } : r));
    };
    window.addEventListener("nk:field-manual", on);
    return () => window.removeEventListener("nk:field-manual", on);
  }, []);

  // باقي الصفحة (الشارات فوق، تبويب المراجعة، مربع التأكيد) يسمع حالة القراءة
  useEffect(() => {
    const form = box.current?.closest("form");
    form?.querySelectorAll(".nk-field.is-todo").forEach((el) => el.classList.remove("is-todo"));
    if (read.status !== "ok") { window.dispatchEvent(new CustomEvent("nk:read-state", { detail: null })); return; }
    const todo = MANUAL.filter((k) => !read.filled.includes(k) && !(form?.elements.namedItem(k) as HTMLInputElement | null)?.value);
    for (const k of todo) (form?.elements.namedItem(k) as HTMLElement | null)?.closest(".nk-field")?.classList.add("is-todo");
    window.dispatchEvent(new CustomEvent("nk:read-state", { detail: { filled: read.filled, unsure: read.unsure, todo } }));
    // لما يكتب في حقل ناقص: تختفي علامته
    const onInput = (e: Event) => {
      const el = e.target as HTMLInputElement;
      const w = el.closest?.(".nk-field.is-todo");
      if (w && el.value) { w.classList.remove("is-todo"); window.dispatchEvent(new CustomEvent("nk:read-todo", { detail: el.name })); }
    };
    form?.addEventListener("input", onInput);
    form?.addEventListener("change", onInput);
    return () => { form?.removeEventListener("input", onInput); form?.removeEventListener("change", onInput); };
  }, [read]);

  async function onUploaded(f: { id: string; mime: string }) {
    window.dispatchEvent(new CustomEvent("nk:passport", { detail: f }));
    if (f.mime !== "application/pdf") fillPhoto(f.id);
    if (f.mime === "application/pdf") return setRead({ status: "fail", msg: "القراءة التلقائية تعمل مع صور الجواز فقط. أدخل البيانات يدوياً، أو ارفع صورة بدل PDF." });
    setRead({ status: "reading" });
    try {
      const res = await fetch("/api/passport/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId: f.id }) });
      const r = await res.json();
      if (r.status !== "ok") {
        return setRead({ status: "fail", msg: r.status === "offline" ? "خدمة القراءة التلقائية غير متاحة الآن. أدخل البيانات يدوياً." : "ما قدرنا نقرأ سطري الجواز السفليين. تأكد أن الصورة واضحة وكاملة، أو أدخل البيانات يدوياً." });
      }
      const form = box.current?.closest("form");
      if (!form) return;
      const filled: string[] = [], skipped: string[] = [];
      form.querySelectorAll(".nk-field.is-ocr").forEach((el) => el.classList.remove("is-ocr", "is-unsure"));
      for (const [k, v] of Object.entries(r.fields as Record<string, string>)) {
        const el = form.elements.namedItem(k);
        if (!(el instanceof HTMLInputElement || el instanceof HTMLSelectElement) || el.disabled) continue;
        el.value = v;
        el.dispatchEvent(new Event("nk:set"));
        if (el.value !== v) { skipped.push(k); continue; }
        const wrap = el.closest(".nk-field");
        wrap?.classList.add("is-ocr");
        if ((r.unsure as string[]).includes(k)) wrap?.classList.add("is-unsure");
        filled.push(k);
      }
      // بطاقات التواريخ تحتاج المصدر (MRZ أو نص الصفحة) وما لم يتطابق رقم تحققه
      window.dispatchEvent(new CustomEvent("nk:passport-read", { detail: { fields: r.fields, unsure: r.unsure } }));
      setRead({ status: "ok", filled, unsure: (r.unsure as string[]).filter((k) => filled.includes(k)), skipped });
    } catch {
      setRead({ status: "fail", msg: "تعذّرت القراءة التلقائية. أدخل البيانات يدوياً." });
    }
  }

  return (
    <div ref={box} className="stack-6">
      <FileDrop {...p} kind="passport" onUploaded={onUploaded}
        onCleared={() => { setRead({ status: "idle" }); window.dispatchEvent(new CustomEvent("nk:passport", { detail: null })); window.dispatchEvent(new CustomEvent("nk:passport-photo", { detail: null })); }}
        hint={p.hint ?? "صورة واضحة لصفحة البيانات كاملة، والسطرين السفليين ظاهرين. نقرأ البيانات تلقائياً."} />
      {read.status === "reading" ? <div className="nk-notice nk-notice-info" role="status"><div className="nk-notice-title"><span className="spin" aria-hidden /> نقرأ بيانات الجواز…</div></div> : null}
      {read.status === "fail" ? <div className="nk-notice nk-notice-warning" role="status"><div className="nk-notice-body">{read.msg}</div></div> : null}
      {read.status === "ok" ? (
        <article className="nk-ocr-card" role="status">
          <header><ScanLine size={20} aria-hidden /><h3>ملخص القراءة التلقائية</h3><span className="nk-ocr-n">{read.filled.length} حقول</span></header>
          <div className="nk-ocr-chips">{read.filled.map((k) => <span key={k} className={read.unsure.includes(k) ? "is-warn" : undefined}>{LABELS[k] ?? k}</span>)}</div>
          <div className="nk-ocr-notes">
            {read.unsure.length ? <p><TriangleAlert size={18} aria-hidden className="is-warn" /><span><b>تحقق بعناية من {read.unsure.map((k) => LABELS[k] ?? k).join("، ")}:</b> قُرئ من نص الصفحة أو ما تطابقت أرقام التحقق في سطر MRZ، فقارنه بالصورة.</span></p> : null}
            {read.skipped.includes("nationality") ? <p><TriangleAlert size={18} aria-hidden className="is-warn" /><span>الجنسية المقروءة غير متاحة للتقديم حالياً.</span></p> : null}
            <p><PencilLine size={18} aria-hidden /><span><b>أكمل يدوياً:</b> {[...MANUAL.filter((k) => !read.filled.includes(k)).map((k) => LABELS[k]), "البيانات الإضافية"].join("، ")}.</span></p>
          </div>
          <input type="hidden" name="ocrFields" value={read.filled.join(",")} />
        </article>
      ) : null}
    </div>
  );
}

const VISA_LABELS: Record<string, string> = { visaNumber: "رقم التأشيرة", visaApplicationNo: "رقم طلب التأشيرة", visaIssuedAt: "تاريخ الإصدار", visaExpiresAt: "تاريخ الانتهاء" };

/**
 * رفع ملف التأشيرة + قراءة رقمها وتاريخيها آلياً لتعبئة الحقول (تبقى قابلة للتعديل).
 * القيم المقروءة تُرسل في visaOcr حتى يعرف السجل ما عُدّل يدوياً.
 */
export function VisaDrop(p: Omit<FileDropProps, "kind" | "onUploaded">) {
  const box = useRef<HTMLDivElement>(null);
  const [read, setRead] = useState<Read>({ status: "idle" });
  const [ocr, setOcr] = useState("");

  async function onUploaded(f: { id: string; mime: string }) {
    setRead({ status: "reading" });
    setOcr("");
    try {
      const res = await fetch("/api/visa/read", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileId: f.id }) });
      const r = await res.json();
      if (r.status !== "ok") {
        return setRead({ status: "fail", msg: r.status === "offline" ? "خدمة القراءة التلقائية غير متاحة الآن. أدخل الرقم والتواريخ يدوياً." : "ما قدرنا نقرأ رقم التأشيرة وتواريخها من الملف. أدخلها يدوياً." });
      }
      const form = box.current?.closest("form");
      if (!form) return;
      const filled: string[] = [];
      for (const [k, v] of Object.entries(r.fields as Record<string, string>)) {
        const el = form.elements.namedItem(k);
        if (!(el instanceof HTMLInputElement) || el.disabled) continue;
        el.value = v;
        el.dispatchEvent(new Event("nk:set"));
        el.closest(".nk-field")?.classList.add("is-ocr");
        filled.push(k);
      }
      setOcr(JSON.stringify(r.fields));
      setRead({ status: "ok", filled, unsure: [], skipped: [] });
    } catch {
      setRead({ status: "fail", msg: "تعذّرت القراءة التلقائية. أدخل الرقم والتواريخ يدوياً." });
    }
  }

  return (
    <div ref={box} className="stack-6">
      <FileDrop {...p} kind="visa" onUploaded={onUploaded} onCleared={() => { setRead({ status: "idle" }); setOcr(""); }} />
      <input type="hidden" name="visaOcr" value={ocr} />
      {read.status === "reading" ? <div className="nk-notice nk-notice-info" role="status"><div className="nk-notice-title"><span className="spin" aria-hidden /> نقرأ بيانات التأشيرة…</div></div> : null}
      {read.status === "fail" ? <div className="nk-notice nk-notice-warning" role="status"><div className="nk-notice-body">{read.msg}</div></div> : null}
      {read.status === "ok" ? (
        <div className="nk-notice nk-notice-success" role="status">
          <div className="nk-notice-title">قرأنا من التأشيرة: {read.filled.map((k) => VISA_LABELS[k] ?? k).join("، ")}</div>
          <div className="nk-notice-body">قارنها بالملف قبل الإرسال. لو في قيمة غلط عدّلها في الحقل، والتعديل يتسجّل في سجل التأشيرة.</div>
        </div>
      ) : null}
    </div>
  );
}

function UploadIcon() {
  return (
    <svg className="nk-drop-icon" viewBox="0 0 24 24" width="32" height="32" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V4m0 0L8 8m4-4 4 4" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </svg>
  );
}
function CropIcon() {
  return <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14" /><path d="M18 22V8a2 2 0 0 0-2-2H2" /></svg>;
}
function FolderIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>;
}
function CameraIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" /><circle cx="12" cy="13" r="3.5" /></svg>;
}
function CheckIcon() {
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="m8 12 3 3 5-6" /></svg>;
}
