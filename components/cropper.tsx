"use client";
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";

/* ─────────────────────────────────────────────
 * قص الصورة وتدويرها قبل الرفع
 * المستطيل محفوظ كنِسب (0..1) من الصورة المعروضة، والقص يتم بالدقة الأصلية
 * ───────────────────────────────────────────── */

type R = { x: number; y: number; w: number; h: number };
export type Aspect = { label: string; value: number | null };

export const ASPECTS: Record<"passport" | "photo" | "doc", Aspect[]> = {
  passport: [{ label: "حر", value: null }, { label: "صفحة الجواز", value: 125 / 88 }],
  photo: [{ label: "حر", value: null }, { label: "صورة جواز 4.5×3.5", value: 3.5 / 4.5 }, { label: "مربع", value: 1 }],
  doc: [{ label: "حر", value: null }],
};

const MIN = 0.06;
const LIMIT = 4000; // أقصى بُعد نحتفظ به أثناء القص لتوفير الذاكرة
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function fit(a: number | null, W: number, H: number): R {
  if (!a) return { x: 0.03, y: 0.03, w: 0.94, h: 0.94 };
  let pw = W * 0.9, ph = pw / a;
  if (ph > H * 0.9) { ph = H * 0.9; pw = ph * a; }
  return { x: (1 - pw / W) / 2, y: (1 - ph / H) / 2, w: pw / W, h: ph / H };
}

/** تطبيق السحب على المستطيل. ratio = نسبة العرض/الارتفاع بوحدات النِّسب، أو null للحر */
function drag(mode: string, r: R, dx: number, dy: number, ratio: number | null): R {
  if (mode === "move") return { ...r, x: clamp(r.x + dx, 0, 1 - r.w), y: clamp(r.y + dy, 0, 1 - r.h) };
  let l = r.x, t = r.y, rt = r.x + r.w, b = r.y + r.h;
  if (mode.includes("w")) l = clamp(l + dx, 0, rt - MIN);
  if (mode.includes("e")) rt = clamp(rt + dx, l + MIN, 1);
  if (mode.includes("n")) t = clamp(t + dy, 0, b - MIN);
  if (mode.includes("s")) b = clamp(b + dy, t + MIN, 1);
  if (ratio) {
    // الزوايا فقط: العرض يحدد الارتفاع، مع التثبيت عند الزاوية المقابلة
    let w = rt - l, h = w / ratio;
    const maxH = mode.includes("s") ? 1 - t : b;
    if (h > maxH) { h = maxH; w = h * ratio; }
    if (mode.includes("w")) l = rt - w; else rt = l + w;
    if (mode.includes("s")) b = t + h; else t = b - h;
  }
  return { x: l, y: t, w: rt - l, h: b - t };
}

export function CropModal({ file, title, aspects, onApply, onCancel, hint, cancelLabel = "إلغاء" }: {
  file: File; title: string; aspects: Aspect[]; onApply: (f: File) => void; onCancel: () => void;
  /** إرشاد خاص بنوع الصورة يظهر فوق الصورة */
  hint?: string;
  /** نص زر الإلغاء — أول مرة: «ارفعها بدون قص» */
  cancelLabel?: string;
}) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const applyBtn = useRef<HTMLButtonElement>(null);
  const [url, setUrl] = useState("");
  const [dim, setDim] = useState({ W: 0, H: 0 });
  const [ai, setAi] = useState(0);
  const [r, setR] = useState<R>({ x: 0, y: 0, w: 1, h: 1 });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const g = useRef<{ mode: string; sx: number; sy: number; r: R } | null>(null);
  const a = aspects[ai]?.value ?? null;
  const ratio = a && dim.H ? (a * dim.H) / dim.W : null;

  function show(c: HTMLCanvasElement, keepAspect = a) {
    canvas.current = c;
    setDim({ W: c.width, H: c.height });
    setR(fit(keepAspect, c.width, c.height));
    c.toBlob((b) => b && setUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(b); }), "image/jpeg", 0.92);
  }

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
        const s = Math.min(1, LIMIT / Math.max(bmp.width, bmp.height));
        const c = document.createElement("canvas");
        c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(bmp, 0, 0, c.width, c.height);
        bmp.close();
        if (!dead) show(c, aspects[0]?.value ?? null);
      } catch {
        if (!dead) setErr("تعذّر فتح الصورة للقص.");
      }
    })();
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    applyBtn.current?.focus();
    return () => { dead = true; document.body.style.overflow = prevOverflow; prevFocus?.focus(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  function rotate() {
    const o = canvas.current;
    if (!o) return;
    const c = document.createElement("canvas");
    c.width = o.height; c.height = o.width;
    const ctx = c.getContext("2d")!;
    ctx.translate(c.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(o, 0, 0);
    show(c);
  }

  function pickAspect(i: number) {
    setAi(i);
    setR(fit(aspects[i].value, dim.W, dim.H));
  }

  const frac = (e: { clientX: number; clientY: number }) => {
    const b = wrap.current!.getBoundingClientRect();
    return { x: clamp((e.clientX - b.left) / b.width, 0, 1), y: clamp((e.clientY - b.top) / b.height, 0, 1), bw: b.width, bh: b.height };
  };

  function down(mode: string) {
    return (e: RPointerEvent) => {
      e.preventDefault(); e.stopPropagation();
      wrap.current?.setPointerCapture(e.pointerId);
      let start = r;
      if (mode === "new") {
        // رسم مستطيل جديد من نقطة الضغط
        const p = frac(e);
        start = { x: clamp(p.x, 0, 1 - MIN), y: clamp(p.y, 0, 1 - MIN), w: MIN, h: ratio ? MIN / ratio : MIN };
        if (start.y + start.h > 1) start.y = 1 - start.h;
        setR(start);
        mode = "se";
      }
      g.current = { mode, sx: e.clientX, sy: e.clientY, r: start };
    };
  }
  function move(e: RPointerEvent) {
    const d = g.current;
    if (!d) return;
    const b = wrap.current!.getBoundingClientRect();
    setR(drag(d.mode, d.r, (e.clientX - d.sx) / b.width, (e.clientY - d.sy) / b.height, ratio));
  }
  const up = () => { g.current = null; };

  async function apply() {
    const c = canvas.current;
    if (!c || busy) return;
    setBusy(true);
    const sx = Math.round(r.x * c.width), sy = Math.round(r.y * c.height);
    const sw = Math.max(1, Math.round(r.w * c.width)), sh = Math.max(1, Math.round(r.h * c.height));
    const out = document.createElement("canvas");
    out.width = sw; out.height = sh;
    out.getContext("2d")!.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
    const blob = await new Promise<Blob | null>((res) => out.toBlob(res, "image/jpeg", 0.95));
    setBusy(false);
    if (!blob) return setErr("تعذّر قص الصورة.");
    onApply(new File([blob], file.name.replace(/\.[^.]+$/, "") + "-قص.jpg", { type: "image/jpeg" }));
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") { e.preventDefault(); onCancel(); return; }
    if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "BUTTON") { e.preventDefault(); apply(); return; }
    if (e.key.toLowerCase() === "r" && !e.ctrlKey) { rotate(); return; }
    if (e.key.startsWith("Arrow")) {
      e.preventDefault();
      const s = e.shiftKey ? 0.05 : 0.01;
      const dx = e.key === "ArrowLeft" ? -s : e.key === "ArrowRight" ? s : 0;
      const dy = e.key === "ArrowUp" ? -s : e.key === "ArrowDown" ? s : 0;
      setR((c) => drag("move", c, dx, dy, null));
      return;
    }
    if (e.key === "Tab") {
      const f = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("button:not(:disabled)")];
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  const handles = ratio ? ["nw", "ne", "sw", "se"] : ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const pos: Record<string, [number, number]> = { nw: [0, 0], n: [50, 0], ne: [100, 0], e: [100, 50], se: [100, 100], s: [50, 100], sw: [0, 100], w: [0, 50] };

  return createPortal(
    <div className="nk-lightbox nk-crop" role="dialog" aria-modal="true" aria-label={`قص ${title}`} tabIndex={-1} onKeyDown={onKey}>
      <div className="nk-lb-bar">
        <div className="nk-lb-title">قص {title}</div>
        <div className="nk-lb-tools">
          <button type="button" onClick={rotate} disabled={!url} aria-label="دوّر الصورة">↻ دوّر</button>
          <button type="button" onClick={() => setR(ratio ? fit(a, dim.W, dim.H) : { x: 0, y: 0, w: 1, h: 1 })} disabled={!url}>الصورة كاملة</button>
          <button type="button" onClick={onCancel} aria-label="إلغاء القص">✕</button>
        </div>
      </div>

      {hint ? <div className="nk-crop-guide" role="note">{hint}</div> : null}
      <div className="nk-crop-stage">
        {err ? <div className="nk-crop-err" role="alert">{err}</div> : !url ? <span className="spin" aria-hidden /> : (
          <div ref={wrap} className="nk-crop-wrap" dir="ltr" onPointerDown={down("new")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <img src={url} alt="" draggable={false} />
            <div className="nk-crop-box" style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
              onPointerDown={down("move")}>
              {handles.map((h) => (
                <span key={h} className={`nk-crop-h h-${h}`} style={{ left: `${pos[h][0]}%`, top: `${pos[h][1]}%` }} onPointerDown={down(h)} />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="nk-lb-bar nk-crop-foot">
        <div className="nk-lb-tools" role="group" aria-label="نسبة القص">
          {aspects.length > 1 ? aspects.map((x, i) => (
            <button key={x.label} type="button" aria-pressed={i === ai} className={i === ai ? "is-on" : undefined} onClick={() => pickAspect(i)}>{x.label}</button>
          )) : null}
          {dim.W ? <span className="nk-crop-size">{Math.round(r.w * dim.W)} × {Math.round(r.h * dim.H)}</span> : null}
        </div>
        <div className="nk-lb-tools">
          <button type="button" onClick={onCancel}>{cancelLabel}</button>
          <button ref={applyBtn} type="button" className="nk-lb-close" onClick={apply} disabled={!url || busy}>{busy ? "…" : "قص واعتمد"}</button>
        </div>
      </div>
      <div className="nk-lb-hint">اسحب الإطار لتحريكه، والزوايا لتغيير حجمه، أو ارسم إطاراً جديداً على الصورة · Enter للاعتماد · Esc للإلغاء</div>
    </div>,
    document.body,
  );
}
