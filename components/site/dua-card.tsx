"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { DUA_MSGS, cardPath, cleanName } from "@/lib/dua-card";
import { hit } from "@/lib/hits";
import { waShare } from "./copy";

/** الكعبة مرسومة ببساطة: نفس الشكل في المعاينة وفي الصورة */
function Kaaba({ size = 64 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M10 18l22-8 22 8v32l-22 8-22-8z" fill="#0B0F0D" />
      <path d="M32 10v48" stroke="#2A302C" strokeWidth="1.2" />
      <path d="M10 25l22 8 22-8v5l-22 8-22-8z" fill="#D9A852" />
      <path d="M27 44h5v12l-5-1.8z" fill="#D9A852" opacity=".9" />
    </svg>
  );
}

/** يكسر النص لسطور حسب العرض (الكلمات بترتيبها، والمتصفح بيعرضها من اليمين) */
function lines(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let cur = "";
  for (const w of text.split(" ")) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}

async function drawCard(name: string, msg: string, font: string): Promise<Blob> {
  await document.fonts.ready;
  const W = 1080, H = 1350, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(W / 2, H * 0.38, 60, W / 2, H * 0.45, H * 0.8);
  g.addColorStop(0, "#2A4636"); g.addColorStop(1, "#14231C");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // إطار ذهبي
  x.strokeStyle = "#D9A852"; x.lineWidth = 4;
  x.beginPath(); x.roundRect(48, 48, W - 96, H - 96, 36); x.stroke();
  x.globalAlpha = 0.35; x.lineWidth = 2;
  x.beginPath(); x.roundRect(70, 70, W - 140, H - 140, 26); x.stroke();
  x.globalAlpha = 1;
  // الكعبة
  const k = new Image();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M10 18l22-8 22 8v32l-22 8-22-8z" fill="#0B0F0D"/><path d="M32 10v48" stroke="#2A302C" stroke-width="1.2"/><path d="M10 25l22 8 22-8v5l-22 8-22-8z" fill="#D9A852"/><path d="M27 44h5v12l-5-1.8z" fill="#D9A852" opacity=".9"/></svg>`;
  await new Promise<void>((ok) => { k.onload = () => ok(); k.onerror = () => ok(); k.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
  x.drawImage(k, W / 2 - 110, 190, 220, 220);
  x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#D9C9A8"; x.font = `600 40px ${font}`;
  x.fillText("لو ماشي عمرة…", W / 2, 520);
  x.fillStyle = "#D9A852"; x.font = `800 78px ${font}`;
  const ls = lines(x, `«${msg}»`, W - 260);
  const top = 680 - ((ls.length - 1) * 120) / 2;
  ls.forEach((l, i) => x.fillText(l, W / 2, top + i * 120));
  x.fillStyle = "#F3EBDD"; x.font = `700 56px ${font}`;
  x.fillText(name, W / 2, top + ls.length * 120 + 70);
  x.fillStyle = "#D9C9A8"; x.globalAlpha = 0.75; x.font = `600 34px ${font}`;
  x.fillText("اعمل كرتك من zairoon.com", W / 2, H - 150);
  x.globalAlpha = 1;
  return new Promise((ok) => c.toBlob((b) => ok(b!), "image/png"));
}

export function DuaCard({ base, received }: { base: string; received?: { name: string; m: number } | null }) {
  const [name, setName] = useState("");
  const [m, setM] = useState(0);
  const [msgState, setMsgState] = useState<string | null>(null);
  const [copied, setCopied] = useState<"" | "msg" | "link">("");
  const msgRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (received) hit("#card-in"); }, [received]);
  const n = cleanName(name), url = base + cardPath(n || "اسمك", m);
  const text = `أنا ${n} 🤍\nلو ماشي عمرة: «${DUA_MSGS[m]}»\n${url}`;
  const ready = () => { if (!n) { setMsgState("اكتب اسمك أول."); document.getElementById("dua-name")?.focus(); return false; } setMsgState(null); hit("#card"); return true; };

  const share = async () => {
    if (!ready()) return;
    const font = msgRef.current ? getComputedStyle(msgRef.current).fontFamily : "sans-serif";
    const blob = await drawCard(n, DUA_MSGS[m], font);
    const file = new File([blob], "ad3oli-zairoon.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setMsgState("الكرت اتنزّل في جهازك. أرسله في واتساب أو حطه في الحالة.");
  };
  const copy = async (what: "msg" | "link") => {
    if (!ready()) return;
    if (await navigator.clipboard.writeText(what === "msg" ? text : url).then(() => true, () => false)) setCopied(what);
    setTimeout(() => setCopied(""), 2000);
  };

  return (
    <div className="zs-dua-wrap">
      {received ? (
        <section className="zs-dua-in">
          <h1><span>{received.name}</span> طالب دعواتك</h1>
          <div className="zs-dua"><Kaaba size={72} /><p className="zs-dua-pre">لو ماشي عمرة…</p><p className="zs-dua-msg">«{DUA_MSGS[received.m]}»</p><p className="zs-dua-name">{received.name}</p></div>
          <p>لو ماشي عمرة أو قاعد في الحرم، ما تنساه من دعواتك. وانت كمان اعمل كرتك وأرسله لأهلك وأصحابك المسافرين.</p>
          <div className="zs-dua-acts"><a className="zs-btn gold" href="#make">اعمل كرتك</a><a className="zs-btn line" href="/counter">عدّاد الأشواط</a><a className="zs-btn line" href="/duas">الأدعية</a></div>
        </section>
      ) : null}
      <section id="make" className="zs-dua-make">
        {received ? <h2>اعمل كرتك انت</h2> : <><h1>كرت «أدعو لي»</h1><p className="zs-dua-lead">عندك زول ماشي عمرة؟ اكتب اسمك، واختار دعوتك، وأرسل ليه الكرت عشان ما ينساك عند الكعبة.</p></>}
        <div className="zs-dua-grid">
          <div className="zs-dua-form">
            <label className="nk-label" htmlFor="dua-name">اسمك</label>
            <input id="dua-name" className="nk-input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} placeholder="مثلاً: أم أحمد" autoComplete="given-name" />
            <span className="nk-label" id="dua-pick">الدعوة</span>
            <div className="zs-dua-msgs" role="radiogroup" aria-labelledby="dua-pick">
              {DUA_MSGS.map((t, i) => <button key={t} type="button" role="radio" aria-checked={m === i} onClick={() => setM(i)}>{t}</button>)}
            </div>
            <div className="zs-dua-acts">
              <button type="button" className="zs-btn gold" onClick={share}><Share2 size={19} aria-hidden /> شارك الكرت</button>
              <a className="zs-btn line dark" href={n ? waShare(text) : undefined} target="_blank" rel="noopener" onClick={(e) => { if (!ready()) e.preventDefault(); }}>أرسل الرابط في واتساب</a>
              <button type="button" className="zs-mini" onClick={() => copy("link")}>{copied === "link" ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />} {copied === "link" ? "اتنسخ الرابط" : "انسخ الرابط"}</button>
              <button type="button" className="zs-mini" onClick={() => copy("msg")}>{copied === "msg" ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />} {copied === "msg" ? "اتنسخت" : "انسخ الرسالة"}</button>
            </div>
            <p className="zs-dua-note" role="status">{msgState ?? <><Download size={15} aria-hidden /> «شارك الكرت» بيرسل صورة الكرت. ولو جهازك ما بيدعم المشاركة، بتتنزل الصورة عندك.</>}</p>
          </div>
          <div className="zs-dua" aria-label="معاينة الكرت"><Kaaba size={72} /><p className="zs-dua-pre">لو ماشي عمرة…</p><p className="zs-dua-msg" ref={msgRef}>«{DUA_MSGS[m]}»</p><p className="zs-dua-name">{n || "اسمك"}</p><p className="zs-dua-foot">zairoon.com</p></div>
        </div>
      </section>
    </div>
  );
}
