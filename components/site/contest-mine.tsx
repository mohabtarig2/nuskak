"use client";
import { useState } from "react";
import { Check, Copy, Send, Users } from "lucide-react";
import { arDigits } from "@/lib/articles";
import { waShare } from "./copy";

/** بعد المشاركة: نتيجته، ورابطه الخاص، ولستة الناس الدخلوا من رابطه */
export function ContestMine({ name, title, prize, link, score, total, invited }: {
  name: string; title: string; prize: string; link: string; score: number; total: number; invited: { name: string; at: string }[];
}) {
  const [copied, setCopied] = useState(false);
  const text = `يا جماعة، دخلت مسابقة «${title}» في زائرون${prize ? `، والجائزة ${prize}` : ""} 🤍\nالمشاركة مجانية، سجّل من رابطي:\n${link}`;
  return (
    <div className="zs-ct-box">
      <div className="zs-ct-me">
        <b>انت مشارك يا {name} ✓</b>
        <span>{score === total ? "جاوبت كل الأسئلة صح، واسمك في القرعة." : `جاوبت ${arDigits(score)} من ${arDigits(total)} صح.`}</span>
      </div>
      <div className="zs-ct-link">
        <h2>رابطك الخاص</h2>
        <p>أرسله لأهلك وأقاربك في واتساب. أي زول يسجّل منه، اسمه بيظهر ليك هنا.</p>
        <code dir="ltr">{link}</code>
        <div className="zs-dua-acts">
          <a className="zs-btn gold" href={waShare(text)} target="_blank" rel="noopener"><Send size={17} aria-hidden /> أرسله في واتساب</a>
          <button type="button" className="zs-mini" onClick={async () => { setCopied(await navigator.clipboard.writeText(link).then(() => true, () => false)); setTimeout(() => setCopied(false), 2000); }}>{copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {copied ? "اتنسخ" : "انسخ الرابط"}</button>
        </div>
      </div>
      <div className="zs-ct-invited">
        <h2><Users size={20} aria-hidden /> الدخلوا من رابطك ({arDigits(invited.length)})</h2>
        {invited.length ? <ol>{invited.map((x, k) => <li key={k}><b>{x.name}</b><span>{x.at}</span></li>)}</ol>
          : <p className="zs-tool-hint">لسه ما في زول. أرسل رابطك لأهلك، وأول ما يسجّلوا بتلقى أساميهم هنا.</p>}
      </div>
    </div>
  );
}
