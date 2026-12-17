"use client";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { DUA_CATS, DUAS, duaShare } from "@/lib/duas";
import { arDigits } from "@/lib/articles";
import { CopyButton, ShareWa } from "./copy";

const plain = (s: string) => s.replace(/[ً-ٰٕـۖ-ۭ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const INDEX = DUAS.map((d) => ({ d, hay: plain(`${d.title} ${d.text} ${DUA_CATS.find((c) => c.key === d.cat)?.label} ${d.source}`) }));

export function DuaList() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [big, setBig] = useState(false);
  const hits = useMemo(() => {
    const words = plain(q).split(" ").filter(Boolean);
    return INDEX.filter(({ d, hay }) => (!cat || d.cat === cat) && words.every((w) => hay.includes(w))).map((x) => x.d);
  }, [q, cat]);
  return (
    <div className={big ? "zs-duas is-big" : "zs-duas"}>
      <div className="zs-tools">
        <label className="zs-search"><Search size={19} aria-hidden /><span className="sr">ابحث في الأدعية</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث: الوالدين، الدَّين، الطواف…" /></label>
        <button type="button" className="zs-mini" aria-pressed={big} onClick={() => setBig(!big)}>{big ? "خط عادي" : "كبّر الخط"}</button>
      </div>
      <div className="zs-chips" role="group" aria-label="أقسام الأدعية">
        <button type="button" aria-pressed={!cat} onClick={() => setCat("")}>الكل</button>
        {DUA_CATS.map((c) => <button key={c.key} type="button" aria-pressed={cat === c.key} onClick={() => setCat(cat === c.key ? "" : c.key)}>{c.label}</button>)}
      </div>
      <p className="sr" role="status">{hits.length} دعاء</p>
      {DUA_CATS.map((c) => {
        const list = hits.filter((d) => d.cat === c.key);
        return list.length ? (
          <section key={c.key} className="zs-dua-sec">
            <h2>{c.label} <small>{arDigits(list.length)}</small></h2>
            <div className="zs-dua-grid">
              {list.map((d) => (
                <article key={d.id} id={d.id} className={`zs-dua${d.text.length > 260 ? " is-long" : ""}`}>
                  <h3>{d.title}</h3>
                  <p className="zs-naskh">{d.quran ? `﴿${d.text}﴾` : d.text}</p>
                  {d.note ? <p className="zs-dua-note">{d.note}</p> : null}
                  <footer><cite>{d.source}</cite><span><CopyButton text={duaShare(d)} /><ShareWa text={`${duaShare(d)}\n\nhttps://zairoon.com/duas#${d.id}`} /></span></footer>
                </article>
              ))}
            </div>
          </section>
        ) : null;
      })}
      {!hits.length ? <p className="zs-none">ما لقينا دعاء بالكلمة دي. جرّب كلمة أقصر، أو <button type="button" onClick={() => { setQ(""); setCat(""); }}>اعرض الكل</button>.</p> : null}
    </div>
  );
}
