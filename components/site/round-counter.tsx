"use client";
import { useEffect, useState } from "react";
import { RotateCcw, Undo2 } from "lucide-react";
import { arDigits } from "@/lib/articles";
import { hit } from "@/lib/hits";

type Kind = "tawaf" | "sai";
const KEY = "zr-rounds";
const ARC = 2 * Math.PI * 100;

/** عدّاد أشواط يُستعمل داخل الحرم: زر واحد كبير، والعدد محفوظ في الجهاز ولو قفلت الصفحة */
export function RoundCounter() {
  const [kind, setKind] = useState<Kind>("tawaf");
  const [n, setN] = useState<Record<Kind, number>>({ tawaf: 0, sai: 0 });
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
      const ok = (x: unknown) => (Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 7 ? (x as number) : 0);
      if (v) { setN({ tawaf: ok(v.tawaf), sai: ok(v.sai) }); if (v.kind === "sai") setKind("sai"); }
    } catch {}
    if (location.hash === "#tawaf" || location.hash === "#sai") setKind(location.hash.slice(1) as Kind);
  }, []);
  // الشاشة تفضل مضاءة أثناء العد، وترجع لما يفتح الصفحة تاني
  const going = n[kind] > 0 && n[kind] < 7;
  useEffect(() => {
    if (!going || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null, off = false;
    const on = async () => {
      if (document.visibilityState !== "visible") return;
      try { const l = await navigator.wakeLock.request("screen"); if (off) l.release(); else lock = l; } catch {}
    };
    on();
    document.addEventListener("visibilitychange", on);
    return () => { off = true; document.removeEventListener("visibilitychange", on); lock?.release(); };
  }, [going]);
  const save = (k: Kind, next: Record<Kind, number>) => {
    setKind(k); setN(next);
    try { localStorage.setItem(KEY, JSON.stringify({ ...next, kind: k })); } catch {}
  };
  const c = n[kind];
  const set = (v: number) => { if (v > c) hit(v === 7 ? `#${kind}` : "#tap"); save(kind, { ...n, [kind]: v }); try { navigator.vibrate?.(v === 7 ? [80, 60, 80] : 40); } catch {} };
  const hint = kind === "tawaf"
    ? c === 0 ? "اضغط لما ترجع للحجر الأسود وتكمل الشوط الأول" : c === 7 ? "كملت الطواف. صلّ ركعتين خلف المقام" : `باقي ${arDigits(7 - c)}. اضغط كل ما تصل الحجر الأسود`
    : c === 0 ? "ابدأ من الصفا، واضغط لما تصل المروة" : c === 7 ? "كملت السعي على المروة. باقي الحلق أو التقصير" : c % 2 ? "أنت على المروة. اضغط لما تصل الصفا" : "أنت على الصفا. اضغط لما تصل المروة";
  return (
    <div className="zs-counter">
      <div className="zs-seg" role="group" aria-label="نوع العدّاد">
        {([["tawaf", "الطواف"], ["sai", "السعي"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => save(k, n)}>{l}</button>)}
      </div>
      <button type="button" className="zs-tap" disabled={c === 7} onClick={() => set(c + 1)} aria-label={`أكملت شوطاً. العدد الآن ${c} من 7`}>
        <svg viewBox="0 0 220 220" aria-hidden><g transform="rotate(-90 110 110)">
          {Array.from({ length: 7 }, (_, i) => <circle key={i} cx="110" cy="110" r="100" fill="none" strokeWidth="12" strokeLinecap="round" stroke={i < c ? "#D9A852" : "#F3EBDD"} strokeOpacity={i < c ? 1 : 0.16} strokeDasharray={`${ARC / 7 - 20} ${ARC}`} strokeDashoffset={-(ARC / 7) * i - 10} />)}
        </g></svg>
        <span key={c}>{arDigits(c)}</span><small>من ٧</small>
      </button>
      <p role="status">{hint}</p>
      {c === 7 ? <p className="zs-count-done">{kind === "sai" ? "مشيت حوالي ٣ كيلو بين الصفا والمروة، على خُطى أمنا هاجر عليها السلام. " : "تقبّل الله طوافك. "}<a href="/my-umrah">كمّل رحلتك في العمرة</a></p> : null}
      <div className="zs-row">
        <button type="button" className="zs-mini on-dark" disabled={!c} onClick={() => set(c - 1)}><Undo2 size={17} aria-hidden /> نقّص واحد</button>
        <button type="button" className="zs-mini on-dark" disabled={!c} onClick={() => set(0)}><RotateCcw size={17} aria-hidden /> ابدأ من جديد</button>
      </div>
    </div>
  );
}
