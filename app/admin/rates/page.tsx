import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { currentRate } from "@/lib/rates";
import { PageHead } from "@/components/shell";
import { Empty, Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { setRateAction, unlockSdgAction } from "@/app/actions/admin";

export default async function Rates({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const [sar, aed, history, pending] = await Promise.all([
    currentRate("SAR", s),
    currentRate("AED", s),
    db.exchangeRate.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    db.topUp.count({ where: { status: "PENDING", payCurrency: "SDG" } }),
  ]);
  return (
    <>
      <PageHead title="سعر الجنيه السوداني" sub="السعر المعتمد = سعر المرجع × (1 + هامش الأمان). كل شحنات الجنيه تُحسب منه." />
      <Flash sp={sp} />
      {!sar.usable ? <Notice tone="danger" title="الشحن بالجنيه متوقف">{sar.row ? `آخر تحديث ${dateTime(sar.row.createdAt)} — أقدم من ${s.sdgStaleHours} ساعة.` : "لم يُحدَّد سعر بعد."} حدّث السعر ليعود الشحن بالجنيه.</Notice> : null}

      <div className="grid g2">
        <section className="card stack">
          <h2>حدّث السعر</h2>
          <form action={setRateAction} className="stack">
            <Field label="سعر المرجع: 1 ريال سعودي بالجنيه" name="marketRate" type="number" step="0.01" min="0" required defaultValue={sar.row ? Number(sar.row.marketRate) : undefined} />
            <Field label="سعر المرجع: 1 درهم إماراتي بالجنيه (اختياري)" name="marketRateAED" type="number" step="0.01" min="0" defaultValue={aed.row ? Number(aed.row.marketRate) : undefined} />
            <Field label="هامش الأمان %" name="marginPct" type="number" step="0.1" min="0" defaultValue={s.sdgMarginPct} hint="يغطي تحرك السعر خلال مدة التثبيت." />
            <div><Submit>احفظ السعر</Submit></div>
          </form>
          <p className="caption">التثبيت للعميل {s.sdgLockHours} ساعات من فتح شاشة الشحن. يتوقف الشحن بالجنيه لو مرّ {s.sdgStaleHours} ساعة بدون تحديث. (تُعدَّل من الإعدادات)</p>
        </section>

        <section className="card stack">
          <h2>السعر الحالي</h2>
          <dl className="dl">
            <dt>1 SAR</dt><dd className="num" style={{ fontSize: 22, fontWeight: 700 }}>{sar.rate ?? "—"} SDG</dd>
            <dt>1 AED</dt><dd className="num">{aed.rate ?? "—"} SDG</dd>
          </dl>
          <Notice tone="warning" title="السوق قفز فجأة؟">
            ألغِ تثبيت السعر لكل الشحنات المعلّقة ({pending}). يصل تنبيه لكل العملاء ويُعاد الحساب بالسعر الجديد.
          </Notice>
          <form action={unlockSdgAction}><Submit variant="danger" confirm="تلغي تثبيت السعر لكل الشحنات المعلّقة؟">ألغِ تثبيت كل الأسعار</Submit></form>
        </section>
      </div>

      <section className="card stack">
        <h2>السجل</h2>
        {history.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>التاريخ</th><th>العملة</th><th>المرجع</th><th>الهامش</th><th>المعتمد</th><th>بواسطة</th></tr></thead>
            <tbody>{history.map((h) => (
              <tr key={h.id}><td className="caption">{dateTime(h.createdAt)}</td><td>{h.base}</td><td className="num">{Number(h.marketRate)}</td><td className="num">{Number(h.marginPct)}%</td><td className="num" style={{ fontWeight: 700 }}>{Number(h.rate)}</td><td className="caption">{h.createdBy}</td></tr>
            ))}</tbody></table></div>
        ) : <Empty>لا يوجد.</Empty>}
      </section>
    </>
  );
}
