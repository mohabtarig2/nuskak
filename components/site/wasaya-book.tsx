"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Plus, Send, Trash2 } from "lucide-react";
import { hit } from "@/lib/hits";
import { readWasaya, saveWasaya, type Wasiya } from "@/lib/wasaya";
import { waShare } from "./copy";

/** دفتر الوصايا: قائمة الناس الطلبوا الدعاء، يعلّم عليهم قدام الكعبة ويرسل ليهم «دعيت ليك» */
export function WasayaBook() {
  const [list, setList] = useState<Wasiya[] | null>(null);
  const [name, setName] = useState("");
  const [dua, setDua] = useState("");
  useEffect(() => { setList(readWasaya()); }, []);
  const put = (next: Wasiya[]) => { setList(next); saveWasaya(next); };
  const add = () => {
    const n = name.trim().slice(0, 40);
    if (!n || !list) return;
    put([{ id: Math.random().toString(36).slice(2, 10), name: n, dua: dua.trim().slice(0, 160) || "دعوة بالخير", done: false, at: Date.now() }, ...list]);
    setName(""); setDua("");
  };
  const toggle = (id: string) => put(list!.map((x) => { if (x.id !== id) return x; if (!x.done) hit("#wasaya"); return { ...x, done: !x.done }; }));
  const del = (id: string) => put(list!.filter((x) => x.id !== id));
  if (!list) return <div className="zs-tool-box" aria-busy="true" />;
  const done = list.filter((x) => x.done).length;
  const sorted = [...list].sort((a, b) => Number(a.done) - Number(b.done) || b.at - a.at);

  return (
    <>
      {list.length ? (
        <div className="zs-was-sum">
          <b>دعيت لـ {done} من {list.length}</b>
          <div className="src-bar" aria-hidden><span style={{ width: `${(done / list.length) * 100}%` }} /></div>
        </div>
      ) : null}
      <div className="zs-tool-box">
        {sorted.length ? (
          <ul className="zs-was-list">
            {sorted.map((x) => (
              <li key={x.id} className={x.done ? "done" : undefined}>
                <button type="button" className="zs-was-check" aria-pressed={x.done} onClick={() => toggle(x.id)} aria-label={x.done ? `شيل علامة ${x.name}` : `دعيت لـ${x.name}`}><Check size={20} aria-hidden /></button>
                <div className="zs-was-txt"><b>{x.name}</b><span>«{x.dua}»</span></div>
                <div className="zs-was-acts">
                  {x.done ? <a className="zs-mini" href={waShare(`دعيت ليك يا ${x.name} قدام الكعبة 🤍\n«${x.dua}»\nربنا يتقبّل.\n\nاعمل كرتك من زائرون: https://zairoon.com/dua-card?src=card`)} target="_blank" rel="noopener"><Send size={16} aria-hidden /> قول ليه دعيت ليك</a> : null}
                  <button type="button" className="zs-mini" onClick={() => del(x.id)} aria-label={`امسح ${x.name}`}><Trash2 size={16} aria-hidden /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="zs-was-empty">
            <p><b>الدفتر فاضي لسه.</b></p>
            <p>أي كرت «أدعو لي» بيوصلك وتفتحه، بيتحفظ هنا براه. وتقدر تضيف بيدك أي زول وصّاك بالدعاء.</p>
            <p><Link href="/dua-card">أرسل كرت «أدعو لي» لأهلك</Link> وقول ليهم يرسلوا ليك كروتهم.</p>
          </div>
        )}
        <div className="zs-was-add">
          <b>أضف وصية</b>
          <input className="nk-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="الاسم، مثلاً: خالتي آمنة" aria-label="الاسم" />
          <input className="nk-input" value={dua} onChange={(e) => setDua(e.target.value)} maxLength={160} placeholder="الدعوة (اختياري)، مثلاً: بالشفاء" aria-label="الدعوة" onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <button type="button" className="zs-btn gold sm" onClick={add} disabled={!name.trim()}><Plus size={17} aria-hidden /> أضف</button>
        </div>
      </div>
      <p className="zs-tool-hint">الدفتر محفوظ في جوالك بس، ما بيتسجّل عندنا. لو مسحت بيانات المتصفح بيتمسح.</p>
    </>
  );
}
