import Link from "next/link";
import { SearchSelect } from "@/components/search-select";
import { SERVICE_KEYS, SERVICES } from "@/lib/services";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import type { RequestStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { sweepExpiredReturns } from "@/lib/requests";
import { adminWhere, LIST_INCLUDE, ORDER, pageOf, type SP } from "@/lib/request-list";
import { PageHead } from "@/components/shell";
import { Button, Flash, STATUS_KEYS, statusLabel } from "@/components/ui";
import { AdminRequestTable } from "@/components/admin";
import { DateRange, SearchBox, ExportBar, Pager, visaMimes, withParams } from "@/components/list-tools";

export default async function AllRequests({ searchParams }: { searchParams: Promise<SP> }) {
  const channels = activeChannels(await getIntegrations());
  const sp = await searchParams;
  await sweepExpiredReturns();
  const status = STATUS_KEYS.includes(sp.status as RequestStatus) ? (sp.status as RequestStatus) : undefined;
  const where = adminWhere(sp);
  const { page, skip, take } = pageOf(sp);
  const [rows, total, suppliers, counts, noSupplier] = await Promise.all([
    db.visaRequest.findMany({ where, orderBy: ORDER.admin, skip, take, include: LIST_INCLUDE }),
    db.visaRequest.count({ where }),
    db.account.findMany({ where: { kind: "SUPPLIER" }, select: { id: true, name: true } }),
    db.visaRequest.groupBy({ by: ["status"], _count: true, where: adminWhere({ ...sp, status: undefined }) }),
    db.visaRequest.count({ where: { issuedByAdmin: true, supplierId: null, supplierLater: true } }),
  ]);
  const mimes = await visaMimes(rows);
  const count = (s: RequestStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const tab = (patch: SP) => withParams("/admin/requests", { ...sp, p: undefined, ok: undefined, error: undefined, status: undefined, nosupplier: undefined }, patch);
  return (
    <>
      <PageHead title="كل الطلبات" sub="ابحث بالاسم أو الجواز أو رقم التأشيرة أو بالتاريخ، ونزّل النتيجة Excel أو PDF">
        <Button href="/admin/requests/new" variant="primary">قدّم طلباً باسم وكالة</Button>
      </PageHead>
      <Flash sp={sp} />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        <Link href={tab({})} aria-current={!status && !sp.nosupplier ? "page" : undefined}>الكل</Link>
        {STATUS_KEYS.map((s) => <Link key={s} href={tab({ status: s })} aria-current={status === s ? "page" : undefined}>{statusLabel(s, "admin").split(" — ")[0]} <span className="caption num">{count(s)}</span></Link>)}
        <Link href={tab({ nosupplier: "1" })} aria-current={sp.nosupplier ? "page" : undefined}>تأشيرات بدون شركة <span className="caption num">{noSupplier}</span></Link>
      </nav>
      <form className="nk-searchbar" role="search">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        {sp.nosupplier ? <input type="hidden" name="nosupplier" value="1" /> : null}
        <SearchBox q={sp.q} placeholder="رقم طلب، جواز، تأشيرة، اسم، أو عميل" />
        <SearchSelect style={{ flex: "0 1 200px" }} name="supplier" defaultValue={sp.supplier ?? ""} ariaLabel="المورّد" searchable={suppliers.length > 6} autoSubmit
          options={[{ value: "", label: "كل الموردين" }, ...suppliers.map((s) => ({ value: s.id, label: s.name }))]} />
        <SearchSelect style={{ flex: "0 1 200px" }} name="service" defaultValue={sp.service ?? ""} ariaLabel="الخدمة" searchable={false} autoSubmit
          options={[{ value: "", label: "كل الخدمات" }, ...SERVICE_KEYS.map((k) => ({ value: k, label: SERVICES[k].label }))]} />
        <DateRange sp={sp} />
        <button className="nk-btn nk-btn-primary">ابحث</button>
        {sp.q || sp.from || sp.to || sp.supplier || sp.service ? <Link className="nk-btn nk-btn-ghost" href={tab({ status, nosupplier: sp.nosupplier })}>امسح البحث</Link> : null}
      </form>
      <section className="card">
        <ExportBar sp={sp} total={total} />
        <AdminRequestTable channels={channels} rows={rows} mimes={mimes} />
        <Pager path="/admin/requests" sp={sp} page={page} total={total} />
      </section>
    </>
  );
}
