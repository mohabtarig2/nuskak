"use client";
import { useState } from "react";

/** إرسال رابط الهدية: واتساب من جوال المُهدي، نسخ، أو تنزيل البطاقة صورة */
export function GiftShare({ url, text, cardId, fileName }: { url: string; text: string; cardId: string; fileName: string }) {
  const [msg, setMsg] = useState("");
  const say = (m: string) => { setMsg(m); setTimeout(() => setMsg(""), 2500); };
  async function copy() {
    try { await navigator.clipboard.writeText(url); say("نُسخ الرابط."); } catch { say("ما قدرنا ننسخ. ظلّل الرابط وانسخه."); }
  }
  async function download() {
    const el = document.getElementById(cardId);
    if (!el) return;
    try {
      const { toPng } = await import("html-to-image");
      const a = document.createElement("a");
      a.href = await toPng(el, { pixelRatio: 2, cacheBust: true });
      a.download = `${fileName}.png`;
      a.click();
    } catch { say("ما قدرنا ننزّل الصورة. جرّب مرة أخرى."); }
  }
  return (
    <div className="stack">
      <input className="nk-input ltr" readOnly value={url} aria-label="رابط الهدية" onFocus={(e) => e.currentTarget.select()} />
      <div className="row">
        <a className="nk-btn nk-btn-primary" href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noopener noreferrer">أرسل على واتساب</a>
        <button type="button" className="nk-btn nk-btn-secondary" onClick={copy}>انسخ الرابط</button>
        <button type="button" className="nk-btn nk-btn-secondary" onClick={download}>نزّل البطاقة صورة</button>
      </div>
      <p className="caption" role="status">{msg}</p>
    </div>
  );
}
