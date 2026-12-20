"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Copy, PartyPopper, RotateCcw, Share2 } from "lucide-react";
import { arDigits } from "@/lib/articles";
import { cleanName } from "@/lib/dua-card";
import { hit } from "@/lib/hits";
import { readWasaya } from "@/lib/wasaya";
import { drawCard, shareImage } from "./card-canvas";
import { waShare } from "./copy";

const STEPS = [
  { k: "ihram", t: "الإحرام والنية من الميقات", d: "«لَبَّيْكَ اللَّهُمَّ عُمْرَةً»، وبعدها التلبية.", link: ["/miqat", "ميقاتك وين؟"] },
  { k: "tawaf", t: "الطواف سبعة أشواط", d: "من الحجر الأسود وإليه، والكعبة على يسارك.", count: "tawaf" },
  { k: "rakaat", t: "ركعتين خلف مقام إبراهيم", d: "أو في أي مكان في الحرم لو زحمة." },
  { k: "zamzam", t: "اشرب من زمزم", d: "وادعُ بالتريده، وما تنسى دفتر الوصايا.", link: ["/wasaya", "دفتر الوصايا"] },
  { k: "sai", t: "السعي سبعة أشواط", d: "من الصفا للمروة شوط، والرجعة شوط.", count: "sai" },
  { k: "halq", t: "الحلق أو التقصير", d: "وبكدا تمّت عمرتك وتتحلل.", link: ["/blog/halq-taqsir", "الحلق والتقصير"] },
] as const;
const KEY = "zr-trip";

/** رحلتي في العمرة: خطوات العمرة بالترتيب، يعلّم عليها، وفي الآخر كرت «تقبّل الله» لأهله */
export function MyUmrah({ base }: { base: string }) {
  const [done, setDone] = useState<string[]>([]);
  const [rounds, setRounds] = useState({ tawaf: 0, sai: 0 });
  const [wasaya, setWasaya] = useState({ all: 0, left: 0 });
  const [name, setName] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const ref = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    let d: string[] = [];
    try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null"); if (Array.isArray(v?.done)) d = v.done.filter((x: unknown) => typeof x === "string"); if (typeof v?.name === "string") setName(v.name); } catch {}
    try {
      const r = JSON.parse(localStorage.getItem("zr-rounds") ?? "null");
      const t = Number(r?.tawaf) || 0, s = Number(r?.sai) || 0;
      setRounds({ tawaf: t, sai: s });
      // العداد كمّل السبعة؟ نعلّم الخطوة براها
      if (t === 7 && !d.includes("tawaf")) d = [...d, "tawaf"];
      if (s === 7 && !d.includes("sai")) d = [...d, "sai"];
    } catch {}
    setDone(d);
    const w = readWasaya(); setWasaya({ all: w.length, left: w.filter((x) => !x.done).length });
  }, []);
  const save = (d: string[], n = name) => { setDone(d); try { localStorage.setItem(KEY, JSON.stringify({ done: d, name: n })); } catch {} };
  const toggle = (k: string) => save(done.includes(k) ? done.filter((x) => x !== k) : [...done, k]);
  const all = STEPS.every((s) => done.includes(s.k));
  useEffect(() => { if (all) hit("#umrah-done"); }, [all]);
  const reset = () => { save([]); try { localStorage.setItem("zr-rounds", JSON.stringify({ tawaf: 0, sai: 0, kind: "tawaf" })); } catch {} setRounds({ tawaf: 0, sai: 0 }); };

  const n = cleanName(name), url = `${base}/mabrook?n=${encodeURIComponent(n)}&src=card`;
  const text = `الحمد لله، كمّلت عمرتي 🤍\nما نسيتكم من الدعاء.\n${url}`;
  const ready = () => { if (!n) { setNote("اكتب اسمك أول."); document.getElementById("mu-name")?.focus(); return false; } setNote(null); try { localStorage.setItem(KEY, JSON.stringify({ done, name: n })); } catch {} return true; };
  const share = async () => {
    if (!ready()) return;
    const font = ref.current ? getComputedStyle(ref.current).fontFamily : "sans-serif";
    const blob = await drawCard({ pre: "الحمد لله على التمام", big: "تقبّل الله عمرتي، وما نسيتكم من الدعاء", name: n, foot: "zairoon.com", font });
    if (await shareImage(blob, "mabrook-zairoon.png", text)) setNote("الكرت اتنزّل في جهازك. أرسله لأهلك أو حطه في الحالة.");
  };
  const copy = async () => { if (!ready()) return; setCopied(await navigator.clipboard.writeText(url).then(() => true, () => false)); setTimeout(() => setCopied(false), 2000); };
  const count = done.filter((k) => STEPS.some((s) => s.k === k)).length;

  return (
    <>
      <div className="zs-was-sum"><b>{all ? "تمّت عمرتك، تقبّل الله 🤍" : `${arDigits(count)} من ${arDigits(STEPS.length)} خطوات`}</b><div className="src-bar" aria-hidden><span style={{ width: `${(count / STEPS.length) * 100}%` }} /></div></div>
      <ol className="zs-trip">
        {STEPS.map((s, i) => {
          const on = done.includes(s.k), c = "count" in s ? rounds[s.count] : null;
          return (
            <li key={s.k} className={on ? "done" : undefined}>
              <button type="button" className="zs-was-check" aria-pressed={on} onClick={() => toggle(s.k)} aria-label={on ? `شيل علامة: ${s.t}` : `خلّصت: ${s.t}`}>{on ? <Check size={20} aria-hidden /> : <span>{arDigits(i + 1)}</span>}</button>
              <div className="zs-was-txt">
                <b>{s.t}</b><span>{s.d}</span>
                {c !== null && !on ? <Link className="zs-trip-count" href={`/counter#${"count" in s ? s.count : ""}`}>افتح العدّاد{c ? ` (${arDigits(c)} من ٧)` : ""}</Link> : null}
                {"link" in s && s.link ? <Link className="zs-trip-link" href={s.link[0]}>{s.link[1]}{s.k === "zamzam" && wasaya.all ? ` (${arDigits(wasaya.left)} باقين)` : ""}</Link> : null}
              </div>
            </li>
          );
        })}
      </ol>

      {all ? (
        <div className="zs-miqat-res zs-trip-done">
          <span className="zs-miqat-k"><PartyPopper size={18} aria-hidden /> مبروك</span>
          <h2>تقبّل الله عمرتك</h2>
          <p>بشّر أهلك إنك كمّلت، وإنك ما نسيتهم من الدعاء.</p>
          <label className="nk-label" htmlFor="mu-name" style={{ color: "#D9C9A8", marginTop: 12 }}>اسمك</label>
          <input id="mu-name" className="nk-input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: أبو محمد" />
          <p ref={ref} className="zs-dua-msg" style={{ display: "none" }}>.</p>
          <div className="zs-dua-acts">
            <button type="button" className="zs-btn gold sm" onClick={share}><Share2 size={17} aria-hidden /> شارك كرت التهنئة</button>
            <a className="zs-btn line sm" href={n ? waShare(text) : undefined} target="_blank" rel="noopener" onClick={(e) => { if (!ready()) e.preventDefault(); }}>أرسل في واتساب</a>
            <button type="button" className="zs-mini" onClick={copy}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? "اتنسخ الرابط" : "انسخ الرابط"}</button>
          </div>
          {note ? <p className="zs-tool-hint" role="status">{note}</p> : null}
        </div>
      ) : null}
      <div className="zs-dua-acts"><button type="button" className="zs-mini" onClick={reset}><RotateCcw size={16} aria-hidden /> عمرة جديدة</button></div>
    </>
  );
}
