"use client";
import { useMemo, useState } from "react";
import { saveRateAction } from "@/app/actions/ferry";
import { DatePicker } from "../date-picker";
import { BIG_CHANGE, catLabel, changeRatio, fmt, stamp } from "@/lib/ferry";

export type RateFare = { id: string; ship: string; klass: string; category: string; sdg: number; publicSdg: number | null; manualSar: number | null; manualAed: number | null };
const num = (s: string) => { const n = Number(s.replace(/[\s,٬]/g, "").replace("٫", ".").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))); return Number.isFinite(n) && n > 0 ? n : null; };
const conv = (sdg: number, rate: number | null) => (rate ? Math.round(sdg / rate) : null);

/**
 * «سعر الجنيه اليوم»: خانتين وزر «حدّث». قبل الحفظ معاينة لكل باخرة ودرجة وفئة (القديم والجديد بالريال والدرهم)،
 * والسعر اليدوي ظاهر «يدوي، لن يتغير». التغيير فوق 10% محتاج تأكيد إضافي.
 */
export function FerryRateCard({ current, fares }: { current: { SAR?: { rate: number; from: string }; AED?: { rate: number; from: string } }; fares: RateFare[] }) {
  const [sar, setSar] = useState(""), [aed, setAed] = useState(""), [when, setWhen] = useState("");
  const [preview, setPreview] = useState(false), [sure, setSure] = useState(false);
  const nSar = num(sar), nAed = num(aed);
  const oSar = current.SAR?.rate ?? null, oAed = current.AED?.rate ?? null;
  const big = [nSar && oSar && changeRatio(oSar, nSar) > BIG_CHANGE ? `الريال ${Math.round(changeRatio(oSar, nSar) * 100)}%` : "", nAed && oAed && changeRatio(oAed, nAed) > BIG_CHANGE ? `الدرهم ${Math.round(changeRatio(oAed, nAed) * 100)}%` : ""].filter(Boolean);
  const rows = useMemo(() => fares, [fares]);
  const cell = (manual: number | null, sdg: number, oldR: number | null, newR: number | null) => {
    if (manual !== null) return <td colSpan={2}><span className="nk-badge nk-badge-neutral">يدوي، لن يتغير: {fmt(manual)}</span></td>;
    const o = conv(sdg, oldR), n = conv(sdg, newR ?? oldR);
    return <><td>{o === null ? "—" : fmt(o)}</td><td className={newR && o !== n ? "fr-new" : undefined}>{n === null ? "—" : fmt(n)}</td></>;
  };

  return (
    <section className="card stack fr-rate">
      <div>
        <h2>سعر الجنيه اليوم</h2>
        <p className="caption">
          {oSar ? `الساري: 1 ريال = ${fmt(oSar)} جنيه (من ${stamp(current.SAR!.from)})` : "ما في سعر ريال ساري، فالريال ما بيظهر للعملاء."}
          {" · "}
          {oAed ? `1 درهم = ${fmt(oAed)} جنيه (من ${stamp(current.AED!.from)})` : "ما في سعر درهم ساري."}
        </p>
      </div>
      <form action={saveRateAction} className="stack-6" onSubmit={(e) => { if (!preview) { e.preventDefault(); setPreview(true); } }}>
        <div className="grid g3">
          <div className="nk-field"><label className="nk-label" htmlFor="r-sar">1 ريال = كم جنيه</label><input id="r-sar" className="nk-input" name="sar" dir="ltr" inputMode="decimal" placeholder={oSar ? String(oSar) : "3200"} value={sar} onChange={(e) => { setSar(e.target.value); setPreview(false); setSure(false); }} /></div>
          <div className="nk-field"><label className="nk-label" htmlFor="r-aed">1 درهم = كم جنيه</label><input id="r-aed" className="nk-input" name="aed" dir="ltr" inputMode="decimal" placeholder={oAed ? String(oAed) : "870"} value={aed} onChange={(e) => { setAed(e.target.value); setPreview(false); setSure(false); }} /></div>
          <div className="nk-field"><label className="nk-label" htmlFor="r-when">يسري من (فاضي = فوراً)</label><DatePicker id="r-when" name="effectiveFrom" time clearable value={when} onChange={setWhen} min={new Date().toISOString().slice(0, 10)} placeholder="فوراً" /><div className="caption">بتوقيت مكة</div></div>
        </div>
        {preview ? (
          <div className="stack-6">
            <h3>معاينة قبل الحفظ</h3>
            <p className="caption">سعر التذكرة بالجنيه ما بيتغير، لأنه الأساس. الحجوزات المرسلة ما بتتأثر.</p>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>الباخرة</th><th>الدرجة</th><th>الفئة</th><th>بالجنيه</th><th>ريال قديم</th><th>ريال جديد</th><th>درهم قديم</th><th>درهم جديد</th></tr></thead>
              <tbody>{rows.map((f) => (
                <tr key={f.id}><td>{f.ship}</td><td>{f.klass}</td><td>{catLabel(f.category)}</td><td>{fmt(f.sdg)}</td>{cell(f.manualSar, f.sdg, oSar, nSar)}{cell(f.manualAed, f.sdg, oAed, nAed)}</tr>
              ))}</tbody>
            </table></div>
            {big.length ? (
              <label className="nk-notice nk-notice-warning nk-check" style={{ display: "flex" }}>
                <input type="checkbox" name="confirmBig" value="1" checked={sure} onChange={(e) => setSure(e.target.checked)} required />
                <span>التغيير كبير ({big.join("، ")}) أكتر من 10%. راجعت الرقم وهو صاح.</span>
              </label>
            ) : null}
            <div className="row"><button type="submit" className="nk-btn nk-btn-primary" disabled={!!big.length && !sure}>احفظ السعر الجديد</button><button type="button" className="nk-btn nk-btn-ghost" onClick={() => setPreview(false)}>رجوع للتعديل</button></div>
          </div>
        ) : <div><button type="submit" className="nk-btn nk-btn-primary" disabled={!nSar && !nAed}>حدّث</button></div>}
      </form>
    </section>
  );
}
