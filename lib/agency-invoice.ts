/**
 * فاتورة الوكيل لعملائه (المعتمرين) باسم شركته وشعاره، بدون أي ذكر لنُسُكَك.
 * السعر = سعر الطلب في نُسُكَك (تكلفة الوكيل) + هامش ثابت من إعداداته (نسبة أو مبلغ).
 */
export type MarginType = "pct" | "fixed";
export type AgencyInvoiceCfg = {
  name: string; phone: string; email: string; address: string; taxNo: string; note: string;
  marginType: MarginType; margin: number;
};

export function invoiceCfgOf(a: { name: string; phone: string | null; email: string | null; invoiceCfg: unknown }): AgencyInvoiceCfg {
  const c = (a.invoiceCfg && typeof a.invoiceCfg === "object" ? a.invoiceCfg : {}) as Partial<AgencyInvoiceCfg>;
  return {
    name: c.name || a.name,
    phone: c.phone ?? a.phone ?? "",
    email: c.email ?? a.email ?? "",
    address: c.address ?? "",
    taxNo: c.taxNo ?? "",
    note: c.note ?? "",
    marginType: c.marginType === "fixed" ? "fixed" : "pct",
    margin: Number.isFinite(Number(c.margin)) ? Math.max(0, Number(c.margin)) : 0,
  };
}

/** سعر الفاتورة بعد الهامش، مقرّب لخانتين */
export function withMargin(cost: number, c: Pick<AgencyInvoiceCfg, "marginType" | "margin">) {
  const v = c.marginType === "fixed" ? cost + c.margin : cost * (1 + c.margin / 100);
  return Math.round(v * 100) / 100;
}
