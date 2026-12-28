"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { createPortal } from "react-dom";

/* ─────────────────────────────────────────────
 * عارض الصور: معاينة كبيرة + شاشة كاملة بتكبير وسحب وتدوير
 * ───────────────────────────────────────────── */

type View = { s: number; x: number; y: number };
const MIN = 1, MAX = 6;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function Lightbox({ src, alt, rot: rot0, onClose }: { src: string; alt: string; rot: number; onClose: (rot: number) => void }) {
  const [v, setV] = useState<View>({ s: 1, x: 0, y: 0 });
  const [rot, setRot] = useState(rot0);
  const stage = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ x: number; y: number; v: View; moved: boolean; dist?: number; mid?: { x: number; y: number } } | null>(null);

  // نقطة الشاشة → إحداثيات بالنسبة لمركز المسرح
  const rel = (cx: number, cy: number) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: cx - r.left - r.width / 2, y: cy - r.top - r.height / 2 };
  };
  // تكبير حول نقطة: النقطة تبقى تحت المؤشر
  const zoomAt = useCallback((p: { x: number; y: number }, next: number, from?: View) => {
    setV((cur) => {
      const b = from ?? cur;
      const s = clamp(next, MIN, MAX);
      if (s === 1) return { s: 1, x: 0, y: 0 };
      const k = s / b.s;
      return { s, x: p.x - (p.x - b.x) * k, y: p.y - (p.y - b.y) * k };
    });
  }, []);

  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const el = stage.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const p = rel(e.clientX, e.clientY);
      setV((cur) => {
        const s = clamp(cur.s * (e.deltaY < 0 ? 1.18 : 1 / 1.18), MIN, MAX);
        if (s === 1) return { s: 1, x: 0, y: 0 };
        const k = s / cur.s;
        return { s, x: p.x - (p.x - cur.x) * k, y: p.y - (p.y - cur.y) * k };
      });
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus();
    };
  }, []);

  const close = () => onClose(rot);

  function onKey(e: React.KeyboardEvent) {
    const step = 60;
    if (e.key === "Escape") close();
    else if (e.key === "+" || e.key === "=") zoomAt({ x: 0, y: 0 }, v.s * 1.4);
    else if (e.key === "-") zoomAt({ x: 0, y: 0 }, v.s / 1.4);
    else if (e.key === "0") setV({ s: 1, x: 0, y: 0 });
    else if (e.key.toLowerCase() === "r") setRot((r) => (r + 90) % 360);
    else if (v.s > 1 && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const dx = e.key === "ArrowLeft" ? step : e.key === "ArrowRight" ? -step : 0;
      const dy = e.key === "ArrowUp" ? step : e.key === "ArrowDown" ? -step : 0;
      setV((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
    } else if (e.key === "Tab") {
      // حصر التركيز داخل النافذة
      const f = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>("button")];
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  }

  function down(e: RPointerEvent) {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...ptrs.current.values()];
    if (pts.length === 2) {
      const [a, b] = pts;
      gesture.current = { x: 0, y: 0, v, moved: true, dist: Math.hypot(a.x - b.x, a.y - b.y), mid: rel((a.x + b.x) / 2, (a.y + b.y) / 2) };
    } else gesture.current = { x: e.clientX, y: e.clientY, v, moved: false };
  }
  function move(e: RPointerEvent) {
    if (!ptrs.current.has(e.pointerId) || !gesture.current) return;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    const pts = [...ptrs.current.values()];
    if (pts.length === 2 && g.dist && g.mid) {
      const [a, b] = pts;
      zoomAt(g.mid, g.v.s * (Math.hypot(a.x - b.x, a.y - b.y) / g.dist), g.v);
      return;
    }
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) g.moved = true;
    if (g.moved && g.v.s > 1) setV({ ...g.v, x: g.v.x + dx, y: g.v.y + dy });
  }
  function up(e: RPointerEvent) {
    const g = gesture.current;
    const single = ptrs.current.size === 1;
    ptrs.current.delete(e.pointerId);
    if (!g) return;
    if (!single) {
      // انتهى التكبير بإصبعين: يكمل السحب بالإصبع الباقي من مكانه
      const rest = [...ptrs.current.values()][0];
      gesture.current = rest ? { x: rest.x, y: rest.y, v, moved: true } : null;
      return;
    }
    gesture.current = null;
    // نقرة بدون سحب: كبّر عند النقطة، أو ارجع للحجم الطبيعي
    if (!g.moved) {
      if (v.s > 1) setV({ s: 1, x: 0, y: 0 });
      else zoomAt(rel(e.clientX, e.clientY), 2.5, { s: 1, x: 0, y: 0 });
    }
  }

  return createPortal(
    <div className="nk-lightbox" role="dialog" aria-modal="true" aria-label={alt} onKeyDown={onKey} tabIndex={-1}>
      <div className="nk-lb-bar">
        <span className="nk-lb-title">{alt}</span>
        <div className="nk-lb-tools">
          <button type="button" onClick={() => zoomAt({ x: 0, y: 0 }, v.s / 1.4)} aria-label="صغّر" disabled={v.s <= 1}>−</button>
          <span className="nk-lb-zoom" aria-live="polite">{Math.round(v.s * 100)}%</span>
          <button type="button" onClick={() => zoomAt({ x: 0, y: 0 }, v.s * 1.4)} aria-label="كبّر" disabled={v.s >= MAX}>+</button>
          <button type="button" onClick={() => setV({ s: 1, x: 0, y: 0 })} aria-label="اعرض الصورة كاملة">اعرض كاملة</button>
          <button type="button" onClick={() => setRot((r) => (r + 90) % 360)} aria-label="دوّر الصورة">↻ دوّر</button>
          <button type="button" ref={closeBtn} onClick={close} aria-label="أغلق" className="nk-lb-close">✕</button>
        </div>
      </div>
      <div ref={stage} className={`nk-lb-stage${v.s > 1 ? " is-zoomed" : ""}`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} draggable={false} className={rot % 180 ? "is-side" : undefined}
          style={{ transform: `translate(${v.x}px, ${v.y}px) scale(${v.s}) rotate(${rot}deg)` }} />
      </div>
      <div className="nk-lb-hint">انقر للتكبير · اسحب للتحريك · عجلة الماوس أو إصبعين للتكبير · Esc للإغلاق</div>
    </div>,
    document.body,
  );
}

/** معاينة كبيرة قابلة للتكبير. PDF يُعرض كرابط */
export function ImageViewer({ src, alt, mime, tall }: { src: string; alt: string; mime?: string; tall?: boolean }) {
  const [open, setOpen] = useState(false);
  const [rot, setRot] = useState(0);
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); setRot(0); }, [src]);

  if (mime === "application/pdf" || bad) {
    return (
      <div className={`nk-viewer is-file${tall ? " tall" : ""}`}>
        <div className="nk-viewer-file"><span className="pdf">PDF</span><p>الملف بصيغة PDF — افتحه في نافذة جديدة لقراءته.</p>
          <a className="nk-btn nk-btn-secondary nk-btn-sm" href={src} target="_blank" rel="noreferrer">افتح {alt}</a></div>
      </div>
    );
  }
  return (
    <div className={`nk-viewer${tall ? " tall" : ""}`}>
      <button type="button" className="nk-viewer-img" onClick={() => setOpen(true)} aria-label={`كبّر ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} onError={() => setBad(true)} className={rot % 180 ? "is-side" : undefined} style={{ transform: `rotate(${rot}deg)` }} />
        <span className="nk-viewer-zoom" aria-hidden>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4M11 8v6M8 11h6" /></svg>
          اضغط للتكبير
        </span>
      </button>
      <div className="nk-viewer-bar">
        <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setRot((r) => (r + 90) % 360)}>↻ دوّر</button>
        <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setOpen(true)}>شاشة كاملة</button>
        <a className="nk-btn nk-btn-ghost nk-btn-sm" href={src} target="_blank" rel="noreferrer">الأصل</a>
      </div>
      {open ? <Lightbox src={src} alt={alt} rot={rot} onClose={(r) => { setRot(r); setOpen(false); }} /> : null}
    </div>
  );
}

/** صورة الجواز بجانب حقول البيانات — تتحدّث فور رفع صورة جديدة */
export function PassportViewer({ initialId, bare }: { initialId?: string | null; bare?: boolean }) {
  const [file, setFile] = useState<{ src: string; mime?: string } | null>(initialId ? { src: `/api/files/${initialId}` } : null);
  useEffect(() => {
    const h = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; mime: string } | null>).detail;
      setFile(d ? { src: `/api/files/${d.id}`, mime: d.mime } : initialId ? { src: `/api/files/${initialId}` } : null);
    };
    window.addEventListener("nk:passport", h);
    return () => window.removeEventListener("nk:passport", h);
  }, [initialId]);
  // bare: داخل عمود الرفع، فلا مربع فاضي قبل الرفع
  if (bare) return file ? <ImageViewer src={file.src} mime={file.mime} alt="صورة الجواز" tall /> : null;
  return (
    <aside className="nk-passport-side" aria-label="صورة الجواز للمقارنة">
      {file ? <ImageViewer src={file.src} mime={file.mime} alt="صورة الجواز" tall /> : (
        <div className="nk-viewer is-empty tall"><p>ارفع صورة الجواز من الأعلى وتظهر هنا كبيرة، عشان تقارن البيانات وأنت بتكتب.</p></div>
      )}
    </aside>
  );
}
