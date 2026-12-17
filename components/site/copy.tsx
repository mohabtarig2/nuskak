"use client";
import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyButton({ text, label = "انسخ" }: { text: string; label?: string }) {
  const [done, setDone] = useState<boolean | null>(null);
  const copy = async () => {
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    setDone(ok);
    setTimeout(() => setDone(null), 2000);
  };
  return (
    <button type="button" className="zs-mini" onClick={copy} aria-live="polite">
      {done ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />} {done === null ? label : done ? "اتنسخ" : "ما اتنسخ، حدّد النص"}
    </button>
  );
}

export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;

export function ShareWa({ text, label = "أرسله" }: { text: string; label?: string }) {
  return (
    <a className="zs-mini" href={waShare(text)} target="_blank" rel="noopener">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-1 .8c-.8-.4-1.4-1-1.8-1.8l.8-1-1-2z" /></svg> {label}
    </a>
  );
}
