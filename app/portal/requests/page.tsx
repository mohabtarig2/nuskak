import Link from "next/link";
import type { Prisma, RequestStatus } from "@prisma/client";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, money, reqNo } from "@/lib/format";
import { sweepExpiredReturns } from "@/lib/requests";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, StatusBadge } from "@/components/ui";

export const metadata = { title: "الطلبات" };

// فلاتر العميل بأسماء «ما يراه العميل»
const FILTERS: { key: string; label: string; statuses: RequestStatus[] }[] = [
  { key: "", label: "الكل", statuses: [] },
  { key: "draft", label: "مسودات", statuses: ["draft"] },
  { key: "awaiting_balance", label: "بانتظار الرصيد", statuses: ["awaiting_balance"] },
  { key: "under_review", label: "قيد المراجعة", statuses: ["under_review"] },
  { key: "returned", label: "مُرجعة للتعديل", statuses: ["returned"] },
  { key: "in_progress", label: "قيد الإجراء", statuses: ["in_progress", "supplier_returned", "issued"] },
  { key: "approved", label: "مقبولة", statuses: ["approved"] },
  { key: "rejected", label: "مرفوضة", statuses: ["rejected"] },
  { key: "cancelled", label: "ملغية", statuses: ["cancelled"] },
];

export default async function Requests({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer("track");
  await sweepExpiredReturns();
  const f = FILTERS.find((x) => x.key === (sp.s ?? "")) ?? FILTERS[0];
  const q = (sp.q ?? "").trim().toUpperCase();
  const where: Prisma.VisaRequestWhereInput = {
    accountId: u.account.id,
    ...(can(u, "all_requests") ? {} : { createdById: u.id }),
    ...(f.statuses.length ? { status: { in: f.statuses } } : {}),
    ...(q ? { OR: [{ fullName: { contains: q } }, { passportNo: { contains: q } }, ...(/^(NSK-)?\d+$/.test(q) ? [{ number: Number(q.replace("NSK-", "")) }] : [])] } : {}),
  };
  const rows = await db.visaRequest.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  const showPrice = can(u, "wallet");
  const showBy = u.account.kind === "AGENCY" && can(u, "all_requests");
  return (
    <>
      <PageHead title={u.account.kind === "PILGRIM" ? "طلباتي" : "الطلبات"}>
        {can(u, "submit") ? <Button variant="primary" href="/portal/new">قدّم طلب جديد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        {FILTERS.map((x) => <Link key={x.key} href={`/portal/requests${x.key ? `?s=${x.key}` : ""}`} aria-current={x.key === f.key ? "page" : undefined}>{x.label}</Link>)}
      </nav>
      <form className="row" role="search">
        {f.key ? <input type="hidden" name="s" value={f.key} /> : null}
        <input className="nk-input" style={{ maxWidth: 340 }} name="q" defaultValue={sp.q} placeholder="رقم طلب، جواز، أو اسم" aria-label="بحث" />
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>الحالة</th>{showPrice ? <th>السعر</th> : null}{showBy ? <th>رفعه</th> : null}<th>التاريخ</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Link className="rowlink num" href={`/portal/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
                <td><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo}</div></td>
                <td><StatusBadge status={r.status} reason={["returned", "rejected", "cancelled"].includes(r.status) ? r.reason : null} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded} /></td>
                {showPrice ? <td className="n num">{r.salePrice ? money(r.salePrice, r.currency) : "—"}</td> : null}
                {showBy ? <td className="caption">{r.createdByName}</td> : null}
                <td className="caption">{dateTime(r.createdAt)}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا توجد طلبات هنا.</Empty>}
      </section>
    </>
  );
}
