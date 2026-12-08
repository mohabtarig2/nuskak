import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { LedgerTable } from "@/components/ledger";
import { PrintButton } from "@/components/client";

export default async function SupplierStatement() {
  const u = await requireSupplier();
  const [rows, sum] = await Promise.all([
    db.ledgerEntry.findMany({ where: { accountId: u.account.id }, orderBy: { createdAt: "desc" }, take: 500 }),
    db.ledgerEntry.aggregate({ where: { accountId: u.account.id, currency: "SAR" }, _sum: { amount: true } }),
  ]);
  const owed = -Number(sum._sum.amount ?? 0);
  return (
    <>
      <PageHead title="كشف الحساب" sub="سعر شراء كل طلب يُحسب لك عند تحويله، والدفعات تُخصم منه."><PrintButton /></PageHead>
      <div className="grid g3">
        <div className="stat dark"><div className="k">المستحق لك من نُسُكَك</div><div className="v num">{money(owed, "SAR")}</div></div>
      </div>
      <section className="card"><LedgerTable rows={rows} showActor={false} /></section>
    </>
  );
}
