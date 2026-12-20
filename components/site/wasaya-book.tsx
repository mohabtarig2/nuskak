"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Link2, Plus, Send, Trash2 } from "lucide-react";
import { hit } from "@/lib/hits";
import { readWasaya, saveWasaya } from "@/lib/wasaya";
import { addWasiyaAction, deleteWasiyaAction, importWasayaAction, toggleWasiyaAction } from "@/app/actions/wasaya";
import type { WasayaRow } from "@/lib/wasaya-store";
import { CopyButton, waShare } from "./copy";

type Mine = { link: string; name: string; items: WasayaRow[] };
const GOOGLE_SVG = <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;

/** قبل الدخول: الدفتر بيتحفظ في الحساب بس */
function Gate({ google }: { google: boolean }) {
  const [local, setLocal] = useState(0);
  useEffect(() => { setLocal(readWasaya().length); }, []);
  return (
    <div className="zs-tool-box zs-was-gate">
      <h2>ادخل عشان تفتح دفترك</h2>
      <p>دفترك بيتحفظ في حسابك، وبتاخد رابط خاص ترسله لأهلك في الواتساب. أي زول يفتحه يكتب اسمه ووصيته، وتلقاها هنا قدامك في الحرم.</p>
      {local ? <p className="zs-ct-inv">عندك {local} {local === 1 ? "وصية" : "وصايا"} محفوظة في الجوال، بتنتقل لدفترك أول ما تدخل.</p> : null}
      {google ? <a className="zs-ct-google" href="/api/auth/google?next=%2Fwasaya">{GOOGLE_SVG} ادخل بحساب Gmail</a> : null}
      <p className="zs-tool-hint">أو <Link href="/login?next=%2Fwasaya">ادخل بإيميلك</Link>، وما عندك حساب؟ <Link href="/register?next=%2Fwasaya">سجّل في دقيقة</Link>.</p>
    </div>
  );
}

/** دفتر الوصايا: قائمة الناس الطلبوا الدعاء، يعلّم عليهم قدام الكعبة ويرسل ليهم «دعيت ليك» */
export function WasayaBook({ mine, google }: { mine: Mine | null; google: boolean }) {
  const [list, setList] = useState<WasayaRow[]>(mine?.items ?? []);
  const [name, setName] = useState("");
  const [dua, setDua] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // الوصايا القديمة المحفوظة في الجوال تنتقل للحساب مرة واحدة
  useEffect(() => {
    if (!mine) return;
    const local = readWasaya();
    if (!local.length) return;
    importWasayaAction(local.map((x) => ({ name: x.name, dua: x.dua, done: x.done }))).then((r) => { if (r.ok) { setList(r.data); saveWasaya([]); } });
  }, [mine]);

  if (!mine) return <Gate google={google} />;

  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true); setErr("");
    const r = await addWasiyaAction({ name, dua });
    setBusy(false);
    if (!r.ok) return setErr(r.message);
    setList((l) => [r.data, ...l]); setName(""); setDua("");
  };
  const toggle = async (id: string) => {
    const x = list.find((y) => y.id === id);
    if (!x) return;
    if (!x.done) hit("#wasaya");
    setList((l) => l.map((y) => (y.id === id ? { ...y, done: !y.done } : y)));
    const r = await toggleWasiyaAction(id);
    if (!r.ok) { setErr(r.message); setList((l) => l.map((y) => (y.id === id ? { ...y, done: x.done } : y))); }
  };
  const del = async (id: string) => {
    const before = list;
    setList((l) => l.filter((y) => y.id !== id));
    const r = await deleteWasiyaAction(id);
    if (!r.ok) { setErr(r.message); setList(before); }
  };

  const done = list.filter((x) => x.done).length;
  const sorted = [...list].sort((a, b) => Number(a.done) - Number(b.done) || b.at - a.at);
  const invite = `ماشي عمرة إن شاء الله 🤍\nاكتب اسمك ووصيتك هنا، عشان ما أنساك من الدعاء قدام الكعبة:\n${mine.link}`;

  return (
    <>
      <div className="zs-was-share">
        <h2><Link2 size={20} aria-hidden /> رابط دفترك</h2>
        <p>أرسله لأهلك وصحابك. أي زول يفتحه يكتب اسمه ووصيته، وتنزل هنا براها.</p>
        <code dir="ltr">{mine.link}</code>
        <div className="zs-was-share-acts">
          <a className="zs-btn gold sm" href={waShare(invite)} target="_blank" rel="noopener"><Send size={16} aria-hidden /> أرسله في الواتساب</a>
          <CopyButton text={mine.link} label="انسخ الرابط" />
        </div>
      </div>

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
                <div className="zs-was-txt"><b>{x.name}{x.fromLink ? <small> كتبها من رابطك</small> : null}</b><span>«{x.dua}»</span></div>
                <div className="zs-was-acts">
                  {x.done ? <a className="zs-mini" href={waShare(`دعيت ليك يا ${x.name} قدام الكعبة 🤍\n«${x.dua}»\nربنا يتقبّل.\n\nاعمل دفترك من زائرون: https://zairoon.com/wasaya?src=card`)} target="_blank" rel="noopener"><Send size={16} aria-hidden /> قول ليه دعيت ليك</a> : null}
                  <button type="button" className="zs-mini" onClick={() => del(x.id)} aria-label={`امسح ${x.name}`}><Trash2 size={16} aria-hidden /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="zs-was-empty">
            <p><b>الدفتر فاضي لسه.</b></p>
            <p>أرسل رابط دفترك لأهلك، وأول ما يكتبوا بتلقى وصاياهم هنا. وتقدر تضيف بيدك أي زول وصّاك.</p>
          </div>
        )}
        <div className="zs-was-add">
          <b>أضف وصية بيدك</b>
          <input className="nk-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="الاسم، مثلاً: خالتي آمنة" aria-label="الاسم" />
          <input className="nk-input" value={dua} onChange={(e) => setDua(e.target.value)} maxLength={160} placeholder="الدعوة (اختياري)، مثلاً: بالشفاء" aria-label="الدعوة" onKeyDown={(e) => { if (e.key === "Enter") add(); }} />
          <button type="button" className="zs-btn gold sm" onClick={add} disabled={!name.trim() || busy}><Plus size={17} aria-hidden /> أضف</button>
        </div>
        {err ? <p className="nk-error" role="alert">{err}</p> : null}
      </div>
      <p className="zs-tool-hint">دفترك محفوظ في حسابك ({mine.name})، وبتلقاه من أي جوال تدخل منه.</p>
    </>
  );
}
