import type { RequestStatus } from "@prisma/client";

/** أسماء الحالات: تختلف حسب البوابة (العميل لا يرى تفاصيل المورّد) */
export type Aud = "customer" | "admin" | "supplier";
export const STATUS: Record<RequestStatus, { tone: string; customer: string; admin: string; supplier: string | null; en?: string }> = {
  draft: { tone: "neutral", customer: "مسودة", admin: "مسودة", supplier: null },
  awaiting_balance: { tone: "warning", customer: "بانتظار شحن الرصيد", admin: "بانتظار الرصيد", supplier: null },
  under_review: { tone: "info", customer: "قيد المراجعة", admin: "قيد المراجعة — لم يُحوَّل", supplier: null },
  returned: { tone: "warning", customer: "مُرجعة للتعديل", admin: "مُرجعة للوكيل", supplier: null },
  in_progress: { tone: "info", customer: "قيد الإجراء", admin: "قيد الإجراء — عند المورّد", supplier: "قيد الإجراء" },
  supplier_returned: { tone: "warning", customer: "قيد الإجراء", admin: "مُرجعة من المورّد", supplier: "مُرجعة" },
  issued: { tone: "success", customer: "قيد الإجراء", admin: "صادرة — بانتظار التسليم", supplier: "مقبولة" },
  approved: { tone: "success", customer: "مقبولة", admin: "مقبولة — مُسلّمة", supplier: "مقبولة", en: "APPROVED" },
  rejected: { tone: "danger", customer: "مرفوضة", admin: "مرفوضة", supplier: "مرفوضة", en: "REJECTED" },
  cancelled: { tone: "neutral", customer: "ملغية", admin: "ملغية", supplier: "ملغية", en: "CANCELLED" },
};
export const CUSTOMER_TONE: Partial<Record<RequestStatus, string>> = { supplier_returned: "info", issued: "info" };
export const statusLabel = (s: RequestStatus, a: Aud) => STATUS[s][a] ?? STATUS[s].admin;
export const STATUS_KEYS = Object.keys(STATUS) as RequestStatus[];
