import Link from "next/link";
import type { Prisma, RequestStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { sweepExpiredReturns } from "@/lib/requests";
import { PageHead } from "@/components/shell";
import { Flash, STATUS_KEYS, statusLabel } from "@/components/ui";
import { AdminRequestTable, REQ_INCLUDE } from "@/components/admin";

export default async function AllRequests({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await sweepExpiredReturns();
  const status = STATUS_KEYS.includes(sp.status as RequestStatus) ? (sp.status as RequestStatus) : undefined;
  const q = (sp.q ?? "").trim();
  const num = Number(q.replace(/^NSK-?/i, ""));
  const where: Prisma.VisaRequestWhereInput = {
    ...(status ? { status } : {}),
    ...(sp.supplier ? { supplierId: sp.supplier } : {}),
    ...(sp.account ? { accountId: sp.account } : {}),
    ...(q ? { OR: [
      { passportNo: { contains: q.toUpperCase() } },
      { fullName: { contains: q, mode: "insensitive" } },
      { account: { name: { contains: q, mode: "insensitive" } } },
      ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
    ] } : {}),
  };
  const [rows, suppliers, counts] = await Promise.all([
    db.visaRequest.findMany({ where, orderBy: { updatedAt: "desc" }, take: 200, include: REQ_INCLUDE }),
    db.account.findMany({ where: { kind: "SUPPLIER" }, select: { id: true, name: true } }),
    db.visaRequest.groupBy({ by: ["status"], _count: true }),
  ]);
  const count = (s: RequestStatus) => counts.find((c) => c.status === s)?._count ?? 0;
  const link = (s?: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    if (sp.supplier) p.set("supplier", sp.supplier);
    const qs = p.toString();
    return `/admin/requests${qs ? `?${qs}` : ""}`;
  };
  return (
    <>
      <PageHead title="كل الطلبات" sub="آخر 200 طلب حسب الفلتر" />
      <Flash sp={sp} />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        <Link href={link()} aria-current={!status ? "page" : undefined}>الكل</Link>
        {STATUS_KEYS.map((s) => <Link key={s} href={link(s)} aria-current={status === s ? "page" : undefined}>{statusLabel(s, "admin").split(" — ")[0]} <span className="caption num">{count(s)}</span></Link>)}
      </nav>
      <form className="row" role="search">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input className="nk-input" style={{ maxWidth: 320 }} name="q" defaultValue={q} placeholder="رقم طلب، جواز، اسم، أو عميل" aria-label="بحث" />
        <select className="nk-input" style={{ maxWidth: 200 }} name="supplier" defaultValue={sp.supplier ?? ""} aria-label="المورّد">
          <option value="">كل الموردين</option>
          {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>
      <section className="card"><AdminRequestTable rows={rows} /></section>
    </>
  );
}
