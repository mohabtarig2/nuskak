import Link from "next/link";
import type { VisaRequest } from "@prisma/client";
import { dateTime, money, reqNo } from "@/lib/format";
import { Empty, StatusBadge } from "./ui";
import { PrintMenu } from "./print";

/** المورّد يرى بيانات المتقدم وسعر الشراء فقط — بدون اسم العميل أو سعر البيع */
export function SupplierTable({ rows, empty, mimes = {} }: { rows: VisaRequest[]; empty: string; mimes?: Record<string, string> }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>المتقدم</th><th>رقم الطلب</th><th>الحالة</th><th>سعر الشراء</th><th>حُوّل</th><th className="no-print">طباعة</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link className="rowlink" href={`/supplier/requests/${r.id}`}><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div></Link><div className="num caption">{r.passportNo} · {r.nationality} {r.service === "AE" ? <span className="nk-svc-tag" title="عمرة لمقيمي الإمارات">الإمارات</span> : null}</div></td>
          <td className="num caption">{reqNo(r.number)}</td>
          <td><StatusBadge audience="supplier" status={r.status} inUmrahSystem={r.inUmrahSystem} /></td>
          <td className="num">{r.purchasePrice ? money(r.purchasePrice, r.purchaseCurrency) : "—"}</td>
          <td className="caption">{dateTime(r.forwardedAt)}</td>
          <td className="no-print">{r.purchasePrice ? <PrintMenu id={r.id} party="supplier" visaFileId={r.status === "issued" || r.status === "approved" ? r.visaFileId : null} visaMime={r.visaFileId ? mimes[r.visaFileId] : null} small /> : null}</td>
        </tr>))}
      </tbody></table></div>
  );
}

