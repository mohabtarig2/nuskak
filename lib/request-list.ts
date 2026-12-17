import "server-only";
import type { Account, Prisma, RequestStatus, VisaRequest } from "@prisma/client";
import { can, type SessionUser } from "./auth";
import { isoDate, reqNo } from "./format";
import { STATUS, statusLabel, type Aud } from "./status";

/**
 * فلترة جداول الطلبات — مشتركة بين الصفحة وتنزيل Excel وطباعة PDF،
 * فالملف المنزَّل فيه نفس ما يظهر في الجدول بالضبط (بدون تقسيم الصفحات).
 */

export const PAGE_SIZE = 50;
export const EXPORT_MAX = 5000;
export type SP = Record<string, string | undefined>;
export type ListRow = VisaRequest & { account: Pick<Account, "name" | "kind">; supplier: Pick<Account, "name"> | null };
export const LIST_INCLUDE = { account: { select: { name: true, kind: true, phone: true, email: true, notifyWhatsapp: true, notifyEmail: true } }, supplier: { select: { name: true } } } as const;

/** فلاتر العميل بأسماء «ما يراه العميل» */
export const CUSTOMER_FILTERS: { key: string; label: string; statuses: RequestStatus[] }[] = [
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

/** فلاتر المورّد */
export const SUPPLIER_FILTERS: { key: string; label: string; statuses: RequestStatus[] }[] = [
  { key: "", label: "الكل", statuses: [] },
  { key: "in_progress", label: "قيد الإجراء", statuses: ["in_progress"] },
  { key: "returned", label: "مُرجعة", statuses: ["supplier_returned"] },
  { key: "approved", label: "مقبولة", statuses: ["issued", "approved"] },
  { key: "rejected", label: "مرفوضة", statuses: ["rejected"] },
  { key: "cancelled", label: "ملغية", statuses: ["cancelled"] },
];

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** التواريخ بتوقيت الرياض: من بداية يوم «من» إلى نهاية يوم «إلى» */
function dateRange(sp: SP) {
  const from = DAY.test(sp.from ?? "") ? new Date(`${sp.from}T00:00:00+03:00`) : null;
  const to = DAY.test(sp.to ?? "") ? new Date(`${sp.to}T23:59:59.999+03:00`) : null;
  return from || to ? { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } : null;
}

function textSearch(q: string): Prisma.VisaRequestWhereInput[] {
  const num = Number(q.replace(/^NSK-?/i, ""));
  return [
    { passportNo: { contains: q.toUpperCase() } },
    { fullName: { contains: q, mode: "insensitive" } },
    { visaNumber: { contains: q } },
    { visaApplicationNo: { contains: q.toUpperCase() } },
    ...(Number.isInteger(num) && num > 0 ? [{ number: num }] : []),
  ];
}

export function adminWhere(sp: SP): Prisma.VisaRequestWhereInput {
  const status = sp.status && sp.status in STATUS ? (sp.status as RequestStatus) : undefined;
  const q = (sp.q ?? "").trim();
  const dates = dateRange(sp);
  return {
    ...(status ? { status } : {}),
    ...(sp.supplier ? { supplierId: sp.supplier } : {}),
    ...(sp.account ? { accountId: sp.account } : {}),
    ...(sp.service === "SD" || sp.service === "AE" ? { service: sp.service } : {}),
    ...(sp.nosupplier ? { issuedByAdmin: true, supplierId: null, supplierLater: true } : {}),
    ...(dates ? { createdAt: dates } : {}),
    ...(q ? { OR: [...textSearch(q), { clientMark: { contains: q, mode: "insensitive" } }, { account: { name: { contains: q, mode: "insensitive" } } }] } : {}),
  };
}

export function customerWhere(sp: SP, u: SessionUser & { account: Account }): Prisma.VisaRequestWhereInput {
  const f = CUSTOMER_FILTERS.find((x) => x.key === (sp.s ?? "")) ?? CUSTOMER_FILTERS[0];
  const q = (sp.q ?? "").trim();
  const dates = dateRange(sp);
  return {
    accountId: u.account.id,
    ...(can(u, "all_requests") ? {} : { createdById: u.id }),
    ...(f.statuses.length ? { status: { in: f.statuses } } : {}),
    ...(dates ? { createdAt: dates } : {}),
    ...(q ? { OR: [...textSearch(q), { clientMark: { contains: q, mode: "insensitive" } }] } : {}),
  };
}

export function supplierWhere(sp: SP, supplierId: string): Prisma.VisaRequestWhereInput {
  const f = SUPPLIER_FILTERS.find((x) => x.key === (sp.s ?? "")) ?? SUPPLIER_FILTERS[0];
  const q = (sp.q ?? "").trim();
  const dates = dateRange(sp);
  return {
    supplierId,
    ...(f.statuses.length ? { status: { in: f.statuses } } : {}),
    ...(dates ? { forwardedAt: dates } : {}),
    ...(q ? { OR: textSearch(q) } : {}),
  };
}

export const ORDER: Record<Aud, Prisma.VisaRequestOrderByWithRelationInput> = {
  admin: { updatedAt: "desc" },
  customer: { createdAt: "desc" },
  supplier: { updatedAt: "desc" },
};

export function pageOf(sp: SP) {
  const page = Math.max(1, Math.floor(Number(sp.p) || 1));
  return { page, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE };
}

/** وصف الفلتر المختار (يُكتب في رأس ملف Excel و PDF) */
export function describe(aud: Aud, sp: SP, names: { supplier?: string | null } = {}) {
  const parts: string[] = [];
  if (aud === "admin" && sp.status && sp.status in STATUS) parts.push(`الحالة: ${statusLabel(sp.status as RequestStatus, "admin")}`);
  if (aud === "customer" && sp.s) parts.push(`الحالة: ${CUSTOMER_FILTERS.find((x) => x.key === sp.s)?.label ?? sp.s}`);
  if (aud === "supplier" && sp.s) parts.push(`الحالة: ${SUPPLIER_FILTERS.find((x) => x.key === sp.s)?.label ?? sp.s}`);
  if (sp.nosupplier) parts.push("تأشيرات بدون شركة");
  if (names.supplier) parts.push(`المورّد: ${names.supplier}`);
  if (sp.q) parts.push(`بحث: ${sp.q}`);
  if (sp.from || sp.to) parts.push(`${aud === "supplier" ? "تاريخ التحويل" : "تاريخ الطلب"}: ${sp.from || "…"} — ${sp.to || "…"}`);
  return parts.length ? parts.join(" · ") : "كل الطلبات";
}

export type Column = { header: string; width: number; value: (r: ListRow) => string | number | null; money?: boolean };

const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** أعمدة التقرير لكل بوابة: المورّد لا يرى العميل ولا سعر البيع، والعميل لا يرى المورّد ولا سعر الشراء */
export function columns(aud: Aud, opts: { price?: boolean; by?: boolean } = {}): Column[] {
  const base: Column[] = [
    { header: "رقم الطلب", width: 12, value: (r) => reqNo(r.number) },
    { header: "المتقدم", width: 28, value: (r) => r.fullName },
    { header: "رقم الجواز", width: 14, value: (r) => r.passportNo },
    { header: "الجنسية", width: 9, value: (r) => r.nationality },
  ];
  const visa: Column[] = [
    { header: "رقم التأشيرة", width: 14, value: (r) => r.visaNumber },
    { header: "رقم طلب التأشيرة", width: 14, value: (r) => r.visaApplicationNo },
    { header: "انتهاء التأشيرة", width: 14, value: (r) => (r.visaExpiresAt ? isoDate(r.visaExpiresAt) : null) },
  ];
  if (aud === "admin") {
    return [
      ...base,
      { header: "العميل", width: 22, value: (r) => r.account.name },
      { header: "النوع", width: 8, value: (r) => (r.account.kind === "PILGRIM" ? "معتمر" : "وكيل") },
      { header: "الحالة", width: 22, value: (r) => statusLabel(r.status, "admin") },
      { header: "الشركة", width: 18, value: (r) => r.supplier?.name ?? (r.supplierLater ? "تُحدَّد لاحقاً" : null) },
      { header: "سعر البيع", width: 11, value: (r) => num(r.salePrice), money: true },
      { header: "السعر الأصلي", width: 11, value: (r) => num(r.originalSalePrice), money: true },
      { header: "العملة", width: 7, value: (r) => r.currency },
      { header: "سعر الشراء", width: 11, value: (r) => num(r.purchasePrice), money: true },
      { header: "الربح", width: 10, value: (r) => (r.salePrice && r.purchasePrice && r.currency === r.purchaseCurrency ? Number(r.salePrice) - Number(r.purchasePrice) : null), money: true },
      ...visa,
      { header: "تاريخ الطلب", width: 14, value: (r) => isoDate(r.createdAt) },
    ];
  }
  if (aud === "supplier") {
    return [
      ...base,
      { header: "الحالة", width: 14, value: (r) => statusLabel(r.status, "supplier") },
      { header: "سعر الشراء", width: 11, value: (r) => num(r.purchasePrice), money: true },
      { header: "العملة", width: 7, value: (r) => r.purchaseCurrency },
      ...visa,
      { header: "تاريخ التحويل", width: 14, value: (r) => (r.forwardedAt ? isoDate(r.forwardedAt) : null) },
    ];
  }
  return [
    ...base,
    { header: "الحالة", width: 18, value: (r) => statusLabel(r.status, "customer") },
    ...(opts.price ? [
      { header: "السعر", width: 11, value: (r: ListRow) => (r.giftId ? null : num(r.salePrice)), money: true },
      { header: "العملة", width: 7, value: (r: ListRow) => r.currency },
    ] : []),
    ...visa,
    ...(opts.by ? [{ header: "رفعه", width: 16, value: (r: ListRow) => r.createdByName }] : []),
    { header: "تاريخ الطلب", width: 14, value: (r) => isoDate(r.createdAt) },
  ];
}

/** الاستعلام الواحد لكل بوابة حسب المستخدم الحالي */
export function scopeFor(u: SessionUser, sp: SP): { aud: Aud; where: Prisma.VisaRequestWhereInput; cols: Column[] } | null {
  if (u.role === "ADMIN") return { aud: "admin", where: adminWhere(sp), cols: columns("admin") };
  if (!u.account) return null;
  if (u.account.kind === "SUPPLIER") return { aud: "supplier", where: supplierWhere(sp, u.account.id), cols: columns("supplier") };
  if (!can(u, "track")) return null;
  return {
    aud: "customer",
    where: customerWhere(sp, u as SessionUser & { account: Account }),
    cols: columns("customer", { price: can(u, "wallet"), by: u.account.kind === "AGENCY" && can(u, "all_requests") }),
  };
}
