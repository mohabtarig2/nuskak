import { db } from "@/lib/db";
import { SERVICE_KEYS, SERVICES } from "@/lib/services";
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
  const mine = SERVICE_KEYS.filter((k) => u.account.services.includes(k));
  const both = mine.length > 1;
  const key = (r: { service: string; nationality: string }) => `${r.service}:${r.nationality}`;
  const now = new Date();
  // السعر الساري لكل جنسية + سعر قادم إن وُجد
  const current = new Map<string, (typeof rows)[number]>();
  const upcoming = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    if (!r.active) continue;
    if (r.effectiveFrom <= now) { if (!current.has(key(r))) current.set(key(r), r); }
    else upcoming.set(key(r), r);
  }
  const codes = [...new Set([...current.keys(), ...upcoming.keys()])].sort((a, b) => a.slice(0, 2).localeCompare(b.slice(0, 2)) || name(a.slice(3)).localeCompare(name(b.slice(3)), "ar"));

  return (
    <>
      <PageHead title="أسعاري" sub="سعرك لكل جنسية. يُطبَّق على الطلبات التي تُسند لكم من تاريخ السريان، والطلبات القائمة تبقى بسعرها." />
      <Flash sp={sp} />

      <section className="card stack">
        <h2>أضف أو عدّل سعراً</h2>
        {!mine.length ? <p className="caption">ما في خدمة مفعّلة لحسابك حالياً. تواصل مع زائرون.</p> : (
        <form action={supplierPriceAction} className="grid g3" style={{ alignItems: "end" }}>
          {both ? <Field label="الخدمة" name="service" required options={mine.map((k) => ({ value: k, label: SERVICES[k].label }))} /> : <input type="hidden" name="service" value={mine[0]} />}
          <Field label="الجنسية" name="nationality" search required options={nats.map((n) => ({ value: n.code, label: `${n.nameAr} (${n.code})`, flag: n.code.toLowerCase() }))} />
          <Field label="السعر (SAR)" name="amount" type="number" step="0.01" min="0.01" required />
          <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(now)} min={isoDate(now)} />
          <div><Submit confirm="تحفظ السعر؟ يُطبَّق على الطلبات الجديدة من تاريخ السريان.">احفظ السعر</Submit></div>
        </form>
        )}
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
                  <td>{both ? <span className="nk-svc-tag">{SERVICES[c.slice(0, 2) as "SD" | "AE"].short}</span> : null} {name(c.slice(3))} <span className="caption">({c.slice(3)})</span></td>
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
              <tr key={r.id}><td>{both ? <span className="nk-svc-tag">{SERVICES[r.service].short}</span> : null} {name(r.nationality)}</td><td className="num">{money(r.amount, r.currency)}</td><td className="caption">{dateOnly(r.effectiveFrom)}</td><td><Source s={r.source} /></td><td className="caption">{r.source === "supplier" ? r.createdBy : "إدارة زائرون"}</td></tr>
            ))}</tbody>
          </table></div>
        </details>
      ) : null}
    </>
  );
}
