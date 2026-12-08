import Link from "next/link";
import type { Account, VisaRequest } from "@prisma/client";
import { dateTime, money, reqNo } from "@/lib/format";
import { Empty, StatusBadge } from "./ui";

type Row = VisaRequest & { account: Pick<Account, "name" | "kind">; supplier: Pick<Account, "name"> | null };

/** جدول الطلبات للإدارة: يظهر الوكيل والمورّد والسعر */
export function AdminRequestTable({ rows, empty = "لا توجد طلبات هنا." }: { rows: Row[]; empty?: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>العميل</th><th>الحالة</th><th>السعر</th><th>آخر تحديث</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link className="rowlink num" href={`/admin/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
          <td><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo} · {r.nationality}</div></td>
          <td><div>{r.account.name}</div><div className="caption">{r.account.kind === "PILGRIM" ? "معتمر" : "وكيل"} · {r.createdByName}</div></td>
          <td><StatusBadge audience="admin" status={r.status} supplierName={r.supplier?.name} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded} /></td>
          <td className="n num">{r.salePrice ? money(r.salePrice, r.currency) : "—"}</td>
          <td className="caption">{dateTime(r.updatedAt)}</td>
        </tr>))}
      </tbody></table></div>
  );
}

export const REQ_INCLUDE = { account: { select: { name: true, kind: true } }, supplier: { select: { name: true } } } as const;
