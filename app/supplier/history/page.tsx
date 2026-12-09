import Link from "next/link";
import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { ORDER, pageOf, SUPPLIER_FILTERS, supplierWhere, type SP } from "@/lib/request-list";
import { PageHead } from "@/components/shell";
import { SupplierTable } from "@/components/supplier";
import { DateRange, ExportBar, Pager, visaMimes, withParams } from "@/components/list-tools";

export default async function SupplierHistory({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  const where = supplierWhere(sp, u.account.id);
  const { page, skip, take } = pageOf(sp);
  const [rows, total] = await Promise.all([
    db.visaRequest.findMany({ where, orderBy: ORDER.supplier, skip, take }),
    db.visaRequest.count({ where }),
  ]);
  const mimes = await visaMimes(rows);
  const f = SUPPLIER_FILTERS.find((x) => x.key === (sp.s ?? "")) ?? SUPPLIER_FILTERS[0];
  return (
    <>
      <PageHead title="كل الطلبات" />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        {SUPPLIER_FILTERS.map((x) => <Link key={x.key} href={withParams("/supplier/history", { q: sp.q, from: sp.from, to: sp.to }, { s: x.key || undefined })} aria-current={x.key === f.key ? "page" : undefined}>{x.label}</Link>)}
      </nav>
      <form className="row" role="search">
        {f.key ? <input type="hidden" name="s" value={f.key} /> : null}
        <input className="nk-input" style={{ maxWidth: 300 }} name="q" defaultValue={sp.q} placeholder="رقم طلب، جواز، تأشيرة، أو اسم" aria-label="بحث" />
        <DateRange sp={sp} label="تاريخ التحويل" />
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>
      <section className="card">
        <ExportBar sp={sp} total={total} />
        <SupplierTable rows={rows} mimes={mimes} empty="لا توجد طلبات." />
        <Pager path="/supplier/history" sp={sp} page={page} total={total} />
      </section>
    </>
  );
}
