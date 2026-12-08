import Link from "next/link";
import { db } from "@/lib/db";
import { isoDate, money, parseDate } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Empty, Flash } from "@/components/ui";
import { PrintButton } from "@/components/client";

/** كشف الأرباح: الإيراد (سعر البيع المثبّت) ناقص التكلفة (سعر الشراء) للطلبات المدفوعة غير المسترجعة */
export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const now = new Date();
  const from = parseDate(sp.from) ?? new Date(now.getFullYear(), now.getMonth(), 1);
  const to = parseDate(sp.to) ?? now;
  const toEnd = new Date(to.getTime() + 864e5 - 1);
  const rows = await db.visaRequest.findMany({
    where: { charged: true, submittedAt: { gte: from, lte: toEnd } },
    select: { status: true, refunded: true, currency: true, salePrice: true, purchasePrice: true, purchaseCurrency: true, supplierId: true, accountId: true, account: { select: { name: true } }, supplier: { select: { name: true } } },
  });
  type Agg = { n: number; sale: number; cost: number };
  const byCur: Record<string, Agg> = {};
  const byAccount = new Map<string, Agg & { name: string; cur: string }>();
  const bySupplier = new Map<string, { name: string; n: number; cost: number }>();
  let refunded = 0;
  for (const r of rows) {
    if (r.refunded) { refunded++; continue; }
    const cur = r.currency ?? "SAR";
    const sale = Number(r.salePrice ?? 0);
    const cost = r.supplierId && r.purchaseCurrency === cur ? Number(r.purchasePrice ?? 0) : 0;
    const c = (byCur[cur] ??= { n: 0, sale: 0, cost: 0 });
    c.n++; c.sale += sale; c.cost += cost;
    const k = `${r.accountId}|${cur}`;
    const a = byAccount.get(k) ?? { name: r.account.name, cur, n: 0, sale: 0, cost: 0 };
    a.n++; a.sale += sale; a.cost += cost; byAccount.set(k, a);
    if (r.supplierId) {
      const s = bySupplier.get(r.supplierId) ?? { name: r.supplier?.name ?? "", n: 0, cost: 0 };
      s.n++; s.cost += Number(r.purchasePrice ?? 0); bySupplier.set(r.supplierId, s);
    }
  }
  const [topups, comps] = await Promise.all([
    db.ledgerEntry.groupBy({ by: ["currency"], where: { type: "TOPUP", createdAt: { gte: from, lte: toEnd } }, _sum: { amount: true } }),
    db.ledgerEntry.groupBy({ by: ["currency"], where: { type: "COMPENSATION", createdAt: { gte: from, lte: toEnd } }, _sum: { amount: true } }),
  ]);
  const accounts = [...byAccount.values()].sort((a, b) => b.sale - b.cost - (a.sale - a.cost));

  return (
    <>
      <PageHead title="كشوف الحساب والأرباح" sub="الإيراد = أسعار البيع المخصومة، التكلفة = أسعار الشراء، بدون الطلبات المسترجعة."><PrintButton /></PageHead>
      <Flash sp={sp} />
      <form className="row" style={{ alignItems: "end" }}>
        <label className="stack-6"><span className="caption">من</span><input className="nk-input" type="date" name="from" defaultValue={isoDate(from)} /></label>
        <label className="stack-6"><span className="caption">إلى</span><input className="nk-input" type="date" name="to" defaultValue={isoDate(to)} /></label>
        <button className="nk-btn nk-btn-secondary">اعرض</button>
      </form>

      <section className="card stack">
        <h2>الملخص</h2>
        {Object.keys(byCur).length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>العملة</th><th>طلبات</th><th>الإيراد</th><th>التكلفة</th><th>الربح</th><th>شحن معتمد</th><th>تعويضات</th></tr></thead>
            <tbody>{Object.entries(byCur).map(([c, v]) => (
              <tr key={c}><td>{c}</td><td className="num">{v.n}</td><td className="num">{money(v.sale, c)}</td><td className="num">{money(v.cost, c)}</td><td className="num" style={{ fontWeight: 700 }}>{money(v.sale - v.cost, c)}</td>
                <td className="num">{money(topups.find((t) => t.currency === c)?._sum.amount ?? 0, c)}</td><td className="num">{money(comps.find((t) => t.currency === c)?._sum.amount ?? 0, c)}</td></tr>
            ))}</tbody></table></div>
        ) : <Empty>لا توجد طلبات مدفوعة في هذه الفترة.</Empty>}
        {refunded ? <p className="caption">{refunded} طلب مسترجع لم يُحتسب.</p> : null}
        <p className="caption">التكلفة بالريال تُحتسب على طلبات الريال فقط. طلبات الدرهم تظهر بإيرادها، وتكلفتها في كشف المورّدين.</p>
      </section>

      <div className="grid g2">
        <section className="card stack">
          <h2>حسب العميل</h2>
          {accounts.length ? (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>العميل</th><th>طلبات</th><th>الإيراد</th><th>الربح</th></tr></thead>
              <tbody>{accounts.map((a) => <tr key={a.name + a.cur}><td>{a.name}</td><td className="num">{a.n}</td><td className="num">{money(a.sale, a.cur)}</td><td className="num">{money(a.sale - a.cost, a.cur)}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty>لا يوجد.</Empty>}
        </section>
        <section className="card stack">
          <h2>حسب المورّد</h2>
          {bySupplier.size ? (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>المورّد</th><th>طلبات</th><th>التكلفة</th></tr></thead>
              <tbody>{[...bySupplier.entries()].map(([id, s]) => <tr key={id}><td><Link href={`/admin/suppliers/${id}`}>{s.name}</Link></td><td className="num">{s.n}</td><td className="num">{money(s.cost, "SAR")}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty>لا يوجد.</Empty>}
        </section>
      </div>
    </>
  );
}
