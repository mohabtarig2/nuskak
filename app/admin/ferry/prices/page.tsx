import { requireAdmin } from "@/lib/auth";
import { SearchSelect } from "@/components/search-select";
import { db } from "@/lib/db";
import { CATEGORIES, CUR_LABEL, CURS, fmt, stamp } from "@/lib/ferry";
import { currentRates, ferryCfg } from "@/lib/ferry-store";
import { deleteFareAction, saveFareAction, saveFerryCfgAction, saveShipAction } from "@/app/actions/ferry";
import { FerryRateCard } from "@/components/ferry/rate-card";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "أسعار البواخر" };
const n = (d: unknown) => (d === null || d === undefined ? null : Number(d));

export default async function FerryPrices({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [ships, rates, cfg, history] = await Promise.all([
    db.ferryShip.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }], include: { fares: { orderBy: [{ klass: "asc" }, { category: "asc" }] } } }),
    currentRates(), ferryCfg(),
    db.ferryRate.findMany({ orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }], take: 30 }),
  ]);
  const fares = ships.flatMap((s) => s.fares.filter((f) => f.active).map((f) => ({ id: f.id, ship: s.name, klass: f.klass, category: f.category, sdg: Number(f.sdg), publicSdg: n(f.publicSdg), manualSar: n(f.manualSar), manualAed: n(f.manualAed) })));
  const now = Date.now();
  return (
    <>
      <PageHead title="أسعار البواخر" sub="سعر التذكرة بالجنيه هو الأساس، والريال والدرهم بيتحسبوا تلقائياً من سعر الجنيه اليوم.">
        <Button href="/ferry">صفحة التذاكر</Button>
      </PageHead>
      <Flash sp={sp} />
      <FerryRateCard current={rates} fares={fares} />

      <section className="card stack">
        <h2>العبّارات وأسعارها</h2>
        <p className="caption">سعر الوكيل بيظهر لحسابات الوكلاء. سعر المعتمر لو فاضي، الفئة دي ما بتظهر للمعتمرين. السعر اليدوي بالريال أو الدرهم استثناء، ما بيتغير مع سعر الجنيه.</p>
        {ships.length ? ships.map((s) => (
          <details key={s.id} className="fr-ship" open={ships.length < 3}>
            <summary><b>{s.name}</b> {s.operator ? <span className="caption">· {s.operator}</span> : null} {!s.active ? <span className="nk-badge nk-badge-neutral">موقوفة</span> : null} <span className="caption">· {s.fares.length} سعر</span></summary>
            <form action={saveShipAction} className="grid g3 fr-inline">
              <input type="hidden" name="id" value={s.id} />
              <div className="nk-field"><label className="nk-label">الاسم</label><input className="nk-input" name="name" defaultValue={s.name} required /></div>
              <div className="nk-field"><label className="nk-label">الشركة</label><input className="nk-input" name="operator" defaultValue={s.operator} /></div>
              <div className="nk-field"><label className="nk-label">ملاحظة تظهر للناس</label><input className="nk-input" name="note" defaultValue={s.note} /></div>
              <div className="nk-field"><label className="nk-label">الترتيب</label><input className="nk-input" name="sort" type="number" defaultValue={s.sort} /></div>
              <div className="nk-field"><label className="nk-label">الحالة</label><SearchSelect name="active" ariaLabel="الحالة" searchable={false} defaultValue={s.active ? "1" : "0"} options={[{ value: "1", label: "شغّالة" }, { value: "0", label: "موقوفة" }]} /></div>
              <div className="nk-field" style={{ alignSelf: "end" }}><button className="nk-btn nk-btn-secondary">احفظ العبّارة</button></div>
            </form>
            <div className="tbl-wrap"><table className="tbl fr-fares">
              <thead><tr><th>الدرجة</th><th>الفئة</th><th>سعر الوكيل (جنيه)</th><th>سعر المعتمر (جنيه)</th><th>يدوي ريال</th><th>يدوي درهم</th><th>بالريال الآن</th><th /></tr></thead>
              <tbody>
                {s.fares.map((f) => (
                  <tr key={f.id} className={f.active ? undefined : "is-off"}>
                    <td colSpan={8}>
                      <form action={saveFareAction} className="fr-fare-row">
                        <input type="hidden" name="id" value={f.id} /><input type="hidden" name="shipId" value={s.id} />
                        <input className="nk-input" name="klass" defaultValue={f.klass} required aria-label="الدرجة" />
                        <SearchSelect name="category" ariaLabel="الفئة" searchable={false} defaultValue={f.category} options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} />
                        <input className="nk-input" name="sdg" dir="ltr" defaultValue={fmt(Number(f.sdg))} required aria-label="سعر الوكيل" />
                        <input className="nk-input" name="publicSdg" dir="ltr" defaultValue={f.publicSdg ? fmt(Number(f.publicSdg)) : ""} placeholder="ما معروض" aria-label="سعر المعتمر" />
                        <input className="nk-input" name="manualSar" dir="ltr" defaultValue={n(f.manualSar) ?? ""} placeholder="تلقائي" aria-label="يدوي ريال" />
                        <input className="nk-input" name="manualAed" dir="ltr" defaultValue={n(f.manualAed) ?? ""} placeholder="تلقائي" aria-label="يدوي درهم" />
                        <span className="fr-auto">{f.manualSar ? `${fmt(Number(f.manualSar))} يدوي` : rates.SAR ? fmt(Math.round(Number(f.sdg) / rates.SAR.rate)) : "—"}</span>
                        <SearchSelect name="active" ariaLabel="الحالة" searchable={false} defaultValue={f.active ? "1" : "0"} options={[{ value: "1", label: "ظاهر" }, { value: "0", label: "مخفي" }]} />
                        <button className="nk-btn nk-btn-secondary nk-btn-sm">احفظ</button>
                        <button className="nk-btn nk-btn-ghost nk-btn-sm" formAction={deleteFareAction}>امسح</button>
                      </form>
                    </td>
                  </tr>
                ))}
                <tr><td colSpan={8}>
                  <form action={saveFareAction} className="fr-fare-row is-new">
                    <input type="hidden" name="shipId" value={s.id} />
                    <input className="nk-input" name="klass" placeholder="الدرجة: بولمان، درجة أولى…" required aria-label="الدرجة" />
                    <SearchSelect name="category" ariaLabel="الفئة" searchable={false} defaultValue="ADULT" options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))} />
                    <input className="nk-input" name="sdg" dir="ltr" placeholder="2,280,000" required aria-label="سعر الوكيل" />
                    <input className="nk-input" name="publicSdg" dir="ltr" placeholder="سعر المعتمر" aria-label="سعر المعتمر" />
                    <input className="nk-input" name="manualSar" dir="ltr" placeholder="تلقائي" aria-label="يدوي ريال" />
                    <input className="nk-input" name="manualAed" dir="ltr" placeholder="تلقائي" aria-label="يدوي درهم" />
                    <span />
                    <input type="hidden" name="active" value="1" />
                    <button className="nk-btn nk-btn-primary nk-btn-sm">+ أضف سعر</button>
                  </form>
                </td></tr>
              </tbody>
            </table></div>
          </details>
        )) : <Empty>ما في عبّارات لسه. أضف أول عبّارة تحت.</Empty>}
        <form action={saveShipAction} className="grid g3 fr-inline">
          <div className="nk-field"><label className="nk-label">عبّارة جديدة</label><input className="nk-input" name="name" placeholder="اسم العبّارة" required /></div>
          <div className="nk-field"><label className="nk-label">الشركة</label><input className="nk-input" name="operator" /></div>
          <div className="nk-field" style={{ alignSelf: "end" }}><button className="nk-btn nk-btn-primary">أضف العبّارة</button></div>
        </form>
      </section>

      <section className="card stack">
        <h2>إعدادات الحجز والدفع</h2>
        <form action={saveFerryCfgAction} className="grid g3">
          <div className="nk-field"><label className="nk-label" htmlFor="hold">تثبيت سعر الجنيه (ساعات)</label><input id="hold" className="nk-input" name="holdHours" type="number" min={1} max={72} defaultValue={cfg.holdHours} /><div className="caption">المدة البيحوّل فيها العميل ويرفع الإشعار بالسعر المثبّت.</div></div>
          <div className="nk-field"><label className="nk-label" htmlFor="cutoff">قفل الحجز قبل يوم السفر (ساعات)</label><input id="cutoff" className="nk-input" name="cutoffHours" type="number" min={0} max={72} defaultValue={cfg.cutoffHours} /><div className="caption">12 = الحجز بيتقفل نص نهار اليوم القبل السفر. 0 = لحدي نهاية اليوم القبلو.</div></div>
          <div className="nk-field"><div className="nk-label">العملات المفعّلة</div>
            {CURS.map((c) => <label key={c} className="nk-check"><input type="checkbox" name={`cur_${c}`} value="1" defaultChecked={cfg.currencies.includes(c)} disabled={c === "SDG"} /> {CUR_LABEL[c]}{c === "SDG" ? " (دايماً)" : ""}</label>)}
          </div>
          <div className="nk-field" style={{ alignSelf: "end" }}><button className="nk-btn nk-btn-secondary">احفظ</button></div>
        </form>
      </section>

      <section className="card stack">
        <h2>سجل سعر الجنيه</h2>
        {history.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>العملة</th><th>السعر</th><th>يسري من</th><th>بواسطة</th><th>الحالة</th></tr></thead>
            <tbody>{history.map((h) => {
              const isNow = rates[h.base as "SAR" | "AED"]?.from === h.effectiveFrom.toISOString() && rates[h.base as "SAR" | "AED"]?.rate === Number(h.rate);
              return <tr key={h.id}><td>1 {CUR_LABEL[h.base as "SAR"]}</td><td>{fmt(Number(h.rate))} جنيه</td><td>{stamp(h.effectiveFrom)}</td><td>{h.createdBy}</td><td>{h.effectiveFrom.getTime() > now ? <span className="nk-badge nk-badge-warning">مجدول</span> : isNow ? <span className="nk-badge nk-badge-success">الساري</span> : <span className="caption">قديم</span>}</td></tr>;
            })}</tbody>
          </table></div>
        ) : <Empty>ما في سعر لسه. طالما ما في سعر، الأسعار بتظهر بالجنيه بس.</Empty>}
      </section>
    </>
  );
}

