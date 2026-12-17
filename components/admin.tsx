import Link from "next/link";
import type { Account, VisaRequest } from "@prisma/client";
import { dateTime, money, reqNo } from "@/lib/format";
import { Empty, StatusBadge } from "./ui";
import { PriceTag } from "./price";
import { PrintMenu } from "./print";
import { SendMenu } from "./send-menu";

type Row = VisaRequest & { account: Pick<Account, "name" | "kind" | "phone" | "email" | "notifyWhatsapp" | "notifyEmail">; supplier: Pick<Account, "name"> | null };

/** جدول الطلبات للإدارة: يظهر الوكيل والمورّد والسعر */
export function AdminRequestTable({ rows, empty = "لا توجد طلبات هنا.", mimes = {}, channels = [] }: { rows: Row[]; empty?: string; mimes?: Record<string, string>; channels?: string[] }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>العميل</th><th>الحالة</th><th>السعر</th><th>آخر تحديث</th><th className="no-print">طباعة وإرسال</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}>
          <td><Link className="rowlink num" href={`/admin/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
          <td><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo} · {r.nationality} {r.service === "AE" ? <span className="nk-svc-tag" title="عمرة لمقيمي الإمارات">الإمارات</span> : null}</div>{r.clientMark ? <span className="nk-mark" title="علامة العميل">{r.clientMark}</span> : null}</td>
          <td><div>{r.account.name}</div><div className="caption">{r.account.kind === "PILGRIM" ? "معتمر" : "وكيل"} · {r.createdByName}</div></td>
          <td><StatusBadge audience="admin" status={r.status} supplierName={r.supplier?.name} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded} /></td>
          <td className="n"><PriceTag price={r.salePrice} original={r.originalSalePrice} currency={r.currency} />{r.giftId ? <div className="caption">إهداء</div> : null}</td>
          <td className="caption">{dateTime(r.updatedAt)}</td>
          <td className="no-print"><span className="nk-print-menu">
            {r.salePrice ? <PrintMenu id={r.id} admin supplier={!!r.supplierId} visaFileId={r.visaFileId} visaMime={r.visaFileId ? mimes[r.visaFileId] : null} small /> : null}
            {r.status !== "draft" ? <SendMenu id={r.id} channels={channels} phone={r.account.phone || r.phone} email={r.account.notifyEmail || r.account.email || r.email} visa={r.status === "approved" && !!r.visaFileId} small /> : null}
          </span></td>
        </tr>))}
      </tbody></table></div>
  );
}

export const REQ_INCLUDE = { account: { select: { name: true, kind: true, phone: true, email: true, notifyWhatsapp: true, notifyEmail: true } }, supplier: { select: { name: true } } } as const;
