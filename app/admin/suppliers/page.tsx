import Link from "next/link";
import { db } from "@/lib/db";
import { money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Empty, Flash } from "@/components/ui";
import { ActionDialog } from "@/components/action-dialog";
import { Plus } from "lucide-react";
import { AccountCreateForm } from "@/components/account-form";

const LINKS = { PORTAL: "البوابة", NUSKAK_API: "API نُسُكَك", CUSTOM_API: "API مخصّص" };

export default async function Suppliers({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const rows = await db.account.findMany({ where: { kind: "SUPPLIER" }, orderBy: { name: "asc" } });
  const ids = rows.map((r) => r.id);
  const [owed, open] = await Promise.all([
    db.ledgerEntry.groupBy({ by: ["accountId"], where: { accountId: { in: ids }, currency: "SAR" }, _sum: { amount: true } }),
    db.visaRequest.groupBy({ by: ["supplierId"], where: { supplierId: { in: ids }, status: { in: ["in_progress", "supplier_returned"] } }, _count: true }),
  ]);
  return (
    <>
      <PageHead title="الموردون" sub="العميل لا يرى المورّد أبداً. المستحق = أسعار الشراء ناقص الدفعات." />
      <Flash sp={sp} />
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>المورّد</th><th>الربط</th><th>طلبات مفتوحة</th><th>المستحق له</th><th>الحالة</th></tr></thead>
            <tbody>{rows.map((s) => (
              <tr key={s.id}>
                <td><Link className="rowlink" href={`/admin/suppliers/${s.id}`}>{s.name}</Link><div className="caption ltr">{s.email}{s.phone ? <> · <a href={`https://wa.me/${s.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">واتساب {s.phone}</a></> : null}</div></td>
                <td className="caption">{LINKS[s.supplierLink]}</td>
                <td className="num">{open.find((o) => o.supplierId === s.id)?._count ?? 0}</td>
                <td className="num">{money(-Number(owed.find((o) => o.accountId === s.id)?._sum.amount ?? 0), "SAR")}</td>
                <td>{s.active ? "مفعّل" : "معطّل"}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا يوجد موردون بعد.</Empty>}
      </section>
      <div><ActionDialog label="أضف مورّداً" icon={<Plus size={16} aria-hidden />} wide>
        <AccountCreateForm kind="SUPPLIER" />
      </ActionDialog></div>
    </>
  );
}
