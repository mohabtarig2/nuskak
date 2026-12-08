import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Flash } from "@/components/ui";
import { SupplierTable } from "@/components/supplier";

export default async function SupplierHome({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  const [open, umrah] = await Promise.all([
    db.visaRequest.findMany({ where: { supplierId: u.account.id, status: "in_progress", inUmrahSystem: false }, orderBy: { forwardedAt: "asc" } }),
    db.visaRequest.findMany({ where: { supplierId: u.account.id, status: "in_progress", inUmrahSystem: true }, orderBy: { inUmrahAt: "asc" } }),
  ]);
  return (
    <>
      <PageHead title="الطلبات الواردة" sub="الأقدم أولاً. سجّل «أُدخل في نظام العمرة» لحظة إدخاله — بعدها لا يُلغى." />
      <Flash sp={sp} />
      <section className="card stack">
        <h2>جديدة — لم تُدخل في نظام العمرة ({open.length})</h2>
        <SupplierTable rows={open} empty="لا توجد طلبات جديدة." />
      </section>
      <section className="card stack">
        <h2>في نظام العمرة — بانتظار التأشيرة ({umrah.length})</h2>
        <SupplierTable rows={umrah} empty="لا يوجد." />
      </section>
    </>
  );
}
