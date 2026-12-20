"use client";
import { useState } from "react";
import Link from "next/link";
import { HandHeart } from "lucide-react";
import { hit } from "@/lib/hits";
import { writeWasiyaAction } from "@/app/actions/wasaya";

const IDEAS = ["بالشفاء", "بالتوفيق في الدراسة", "بالزواج", "بالرزق والبركة", "بالهداية", "بالمغفرة لأبوي وأمي"];

/** فورم الوصية: الاسم والدعوة، ورسالة شكر بعد الإرسال */
export function WasiyaForm({ code, who }: { code: string; who: string }) {
  const [name, setName] = useState("");
  const [dua, setDua] = useState("");
  const [hp, setHp] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    const r = await writeWasiyaAction({ code, name, dua, hp });
    setBusy(false);
    if (!r.ok) return setErr(r.message);
    hit("#wasaya-write");
    setSent(true);
  };

  if (sent) return (
    <div className="zs-tool-box zs-ct-done">
      <HandHeart size={40} aria-hidden style={{ color: "#B8893B" }} />
      <h2>وصيتك وصلت لـ{who}</h2>
      <p>بيلقاها في دفتره، وإن شاء الله يدعو ليك باسمك قدام الكعبة. ربنا يتقبّل منه ومنك.</p>
      <div className="zs-ct-empty-acts">
        <Link href="/wasaya" className="zs-btn gold">ماشي عمرة؟ اعمل دفترك</Link>
        <button type="button" className="zs-btn ghost" onClick={() => { setSent(false); setDua(""); }}>اكتب وصية تانية</button>
      </div>
    </div>
  );

  return (
    <form className="zs-tool-box zs-wf" onSubmit={send}>
      <label className="nk-field"><span className="nk-label">اسمك</span>
        <input className="nk-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required placeholder="مثلاً: خالتك آمنة" autoComplete="name" />
      </label>
      <label className="nk-field"><span className="nk-label">وصيتك</span>
        <textarea className="nk-input" value={dua} onChange={(e) => setDua(e.target.value)} maxLength={160} required rows={3} placeholder="مثلاً: ادعُ لي بالشفاء" />
      </label>
      <div className="zs-wf-ideas" aria-label="أفكار سريعة">
        {IDEAS.map((i) => <button key={i} type="button" className="zs-wf-chip" onClick={() => setDua(`ادعُ لي ${i}`)}>{i}</button>)}
      </div>
      {/* حقل مخفي للروبوتات */}
      <input className="zs-hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} aria-hidden />
      {err ? <p className="nk-error" role="alert">{err}</p> : null}
      <button className="zs-btn gold" disabled={busy || !name.trim() || dua.trim().length < 2}>{busy ? "بنرسل…" : `أرسل وصيتك لـ${who}`}</button>
      <p className="zs-tool-hint">اسمك ووصيتك بيشوفهم {who} بس.</p>
    </form>
  );
}
