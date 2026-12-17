"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Pause, Play } from "lucide-react";
import { UMRAH_STEPS } from "@/lib/umrah";
import { duaById, duaShare } from "@/lib/duas";
import { arDigits } from "@/lib/articles";
import { Scene } from "./scenes";
import { CopyButton } from "./copy";

const RM = "(prefers-reduced-motion: reduce)";
const useReduced = () => useSyncExternalStore((cb) => { const m = matchMedia(RM); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }, () => matchMedia(RM).matches, () => false);

export function UmrahGuide() {
  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReduced();
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // الخطوة النشطة: العابرة لخط القراءة (في الجوال الرسم يغطي أعلى الشاشة، فالخط أنزل)
    const els = [...list.current!.querySelectorAll<HTMLElement>("[data-step]")];
    const pick = () => {
      const line = innerHeight * (innerWidth < 900 ? 0.66 : 0.45);
      let cur = 0;
      els.forEach((el, i) => { if (el.getBoundingClientRect().top <= line) cur = i; });
      setAt(cur);
    };
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(pick); };
    pick();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => { cancelAnimationFrame(raf); removeEventListener("scroll", on); removeEventListener("resize", on); };
  }, []);

  return (
    <div className="zs-guide">
      <div className="zs-stage">
        <Scene at={at} paused={paused} fixed={reduced} />
        <div className="zs-rail">
          <ol>{UMRAH_STEPS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} aria-current={i === at ? "step" : undefined} className={i < at ? "is-past" : undefined}><span>{arDigits(i + 1)}</span><b>{s.name}</b></a></li>)}</ol>
          {!reduced ? <button type="button" className="zs-pause" onClick={() => setPaused(!paused)} aria-label={paused ? "شغّل الحركة" : "أوقف الحركة"}>{paused ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}</button> : null}
        </div>
      </div>
      <div ref={list} className="zs-steps">
        {UMRAH_STEPS.map((s, i) => (
          <section key={s.id} id={s.id} data-step className="zs-step">
            <div className="zs-step-n">{arDigits(i + 1)}</div>
            <h2>{s.title}</h2>
            <ul className="zs-do">{s.do.map((x) => <li key={x}>{x}</li>)}</ul>
            {s.say.map(duaById).map((x) => (
              <figure key={x.id} className="zs-say-box">
                <figcaption>{x.title}</figcaption>
                <blockquote className="zs-naskh">{x.quran ? `﴿${x.text}﴾` : x.text}</blockquote>
                {x.note ? <p>{x.note}</p> : null}
                <div className="zs-say-foot"><cite>{x.source}</cite><CopyButton text={duaShare(x)} /></div>
              </figure>
            ))}
            {s.id === "tawaf" || s.id === "sai" ? <p><Link className="zs-btn line sm" href={`/counter#${s.id}`}>عدّ الأشواط</Link></p> : null}
            {s.women ? <p className="zs-aside"><b>للمرأة:</b> {s.women}</p> : null}
            {s.note ? <p className="zs-aside gold"><b>انتبه:</b> {s.note}</p> : null}
          </section>
        ))}
        <section data-step id="done" className="zs-step zs-end">
          <h2>كده كملت عمرتك</h2>
          <p>نسأل الله يتقبل منك. قبل ما تسافر، شيل معاك الأدعية وجهّز ورقك.</p>
        </section>
      </div>
    </div>
  );
}
