import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { dateOnly, isoDate, money } from "@/lib/format";
import { priceSourceLabel } from "@/lib/pricing";
import { PageHead } from "@/components/shell";
import { Empty, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { supplierPriceAction } from "@/app/actions/supplier";

export const metadata = { title: "أسعاري" };

function Source({ s }: { s: string }) {
  return <span className={`nk-src nk-src-${s === "supplier" ? "sup" : "adm"}`}>{priceSourceLabel(s)}</span>;
}

export default async function SupplierPrices({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  const [nats, rows] = await Promise.all([
    db.nationality.findMany({ orderBy: [{ enabled: "desc" }, { nameAr: "asc" }] }),
    db.purchasePrice.findMany({ where: { supplierId: u.account.id }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }], take: 300 }),
  ]);
  const name = (c: string) => nats.find((n) => n.code === c)?.nameAr ?? c;
  const now = new Date();
  // السعر الساري لكل جنسية + سعر قادم إن وُجد
  const current = new Map<string, (typeof rows)[number]>();
  const upcoming = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (!r.active) continue;
    if (r.effectiveFrom <= now) { if (!current.has(r.nationality)) current.set(r.nationality, r); }
    else upcoming.set(r.nationality, r);
  }
  const codes = [...new Set([...current.keys(), ...upcoming.keys()])].sort((a, b) => name(a).localeCompare(name(b), "ar"));

  return (
    <>
      <PageHead title="أسعاري" sub="سعرك لكل جنسية. يُطبَّق على الطلبات التي تُسند لكم من تاريخ السريان، والطلبات القائمة تبقى بسعرها." />
      <Flash sp={sp} />

      <section className="card stack">
        <h2>أضف أو عدّل سعراً</h2>
        <form action={supplierPriceAction} className="grid g3" style={{ alignItems: "end" }}>
          <Field label="الجنسية" name="nationality" search required options={nats.map((n) => ({ value: n.code, label: `${n.nameAr} (${n.code})` }))} />
          <Field label="السعر (SAR)" name="amount" type="number" step="0.01" min="0.01" required />
          <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(now)} min={isoDate(now)} />
          <div><Submit confirm="تحفظ السعر؟ يُطبَّق على الطلبات الجديدة من تاريخ السريان.">احفظ السعر</Submit></div>
        </form>
      </section>

      <section className="card stack">
        <h2>الأسعار السارية</h2>
        {codes.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الجنسية</th><th>السعر الحالي</th><th>المصدر</th><th>يسري من</th><th>سعر قادم</th></tr></thead>
            <tbody>{codes.map((c) => {
              const cur = current.get(c), next = upcoming.get(c);
              return (
                <tr key={c}>
                  <td>{name(c)} <span className="caption">({c})</span></td>
                  <td className="num">{cur ? money(cur.amount, cur.currency) : "—"}</td>
                  <td>{cur ? <Source s={cur.source} /> : "—"}</td>
                  <td className="caption">{cur ? dateOnly(cur.effectiveFrom) : "—"}</td>
                  <td className="caption">{next ? <>{money(next.amount, next.currency)} من {dateOnly(next.effectiveFrom)} · <Source s={next.source} /></> : "—"}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في أسعار بعد. أضف سعرك لكل جنسية تتعامل معها.</Empty>}
      </section>

      {rows.length ? (
        <details className="box">
          <summary>سجل التغييرات ({rows.length})</summary>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الجنسية</th><th>السعر</th><th>يسري من</th><th>المصدر</th><th>بواسطة</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td>{name(r.nationality)}</td><td className="num">{money(r.amount, r.currency)}</td><td className="caption">{dateOnly(r.effectiveFrom)}</td><td><Source s={r.source} /></td><td className="caption">{r.source === "supplier" ? r.createdBy : "إدارة نُسُكَك"}</td></tr>
            ))}</tbody>
          </table></div>
        </details>
      ) : null}
    </>
  );
}
