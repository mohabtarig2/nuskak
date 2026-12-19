"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { LINK_SOURCES, SOURCES } from "@/lib/sources";
import { SourceIcon } from "./source-icon";

function CopyLink({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState<boolean | null>(null);
  const copy = async () => {
    setDone(await navigator.clipboard.writeText(text).then(() => true, () => false));
    setTimeout(() => setDone(null), 2000);
  };
  return (
    <button type="button" className="nk-btn nk-btn-sm nk-btn-secondary" onClick={copy} aria-live="polite" title={text}>
      {done ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />} {done === null ? label : done ? "اتنسخ" : "ما اتنسخ"}
    </button>
  );
}

/** رابط جاهز لكل منصة: الزيارة الجاية منه بتتحسب للمنصة دي */
export function SourceLinks({ base }: { base: string }) {
  return (
    <div className="src-links">
      {LINK_SOURCES.map((k) => (
        <div key={k} className="src-link">
          <span className="src-cell"><SourceIcon k={k} />{SOURCES[k].name}</span>
          <code>{base.replace(/^https?:\/\//, "")}/gift?src={k}</code>
          <span className="row" style={{ gap: 8 }}>
            <CopyLink text={`${base}/gift?src=${k}`} label="رابط الإهداء" />
            <CopyLink text={`${base}/?src=${k}`} label="الصفحة الرئيسية" />
          </span>
        </div>
      ))}
    </div>
  );
}
