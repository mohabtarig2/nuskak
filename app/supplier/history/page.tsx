import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { SupplierTable } from "@/components/supplier";

export default async function SupplierHistory({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  const q = (sp.q ?? "").trim();
  const num = Number(q.replace(/^NSK-?/i, ""));
  const rows = await db.visaRequest.findMany({
    where: {
      supplierId: u.account.id,
      ...(q ? { OR: [{ passportNo: { contains: q.toUpperCase() } }, { fullName: { contains: q, mode: "insensitive" } }, ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : [])] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 300,
  });
  return (
    <>
      <PageHead title="كل الطلبات" />
      <form className="row" role="search">
        <input className="nk-input" style={{ maxWidth: 320 }} name="q" defaultValue={q} placeholder="رقم طلب، جواز، أو اسم" aria-label="بحث" />
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>
      <section className="card"><SupplierTable rows={rows} empty="لا توجد طلبات." /></section>
    </>
  );
}
