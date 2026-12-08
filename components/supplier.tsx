import Link from "next/link";
import type { VisaRequest } from "@prisma/client";
import { dateTime, money, reqNo } from "@/lib/format";
import { Empty, StatusBadge } from "./ui";

/** المورّد يرى بيانات المتقدم وسعر الشراء فقط — بدون اسم العميل أو سعر البيع */
export function SupplierTable({ rows, empty }: { rows: VisaRequest[]; empty: string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>الحالة</th><th>سعر الشراء</th><th>حُوّل</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link className="rowlink num" href={`/supplier/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
          <td><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo} · {r.nationality}</div></td>
          <td><StatusBadge audience="supplier" status={r.status} inUmrahSystem={r.inUmrahSystem} /></td>
          <td className="num">{r.purchasePrice ? money(r.purchasePrice, r.purchaseCurrency) : "—"}</td>
          <td className="caption">{dateTime(r.forwardedAt)}</td>
        </tr>))}
      </tbody></table></div>
  );
}

