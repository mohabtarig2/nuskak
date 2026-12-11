/**
 * فاتورة الوكيل لعملائه (المعتمرين) باسم شركته وشعاره، بدون أي ذكر لنُسُكَك.
 * السعر = سعر الطلب في نُسُكَك (تكلفة الوكيل) + هامش ثابت من إعداداته (نسبة أو مبلغ).
 */
export type MarginType = "pct" | "fixed";
export type AgencyInvoiceCfg = {
  name: string; phone: string; email: string; address: string; taxNo: string; note: string;
  marginType: MarginType; margin: number;
  /** لون الفاتورة (#RRGGBB): رأس الجدول والخطوط */
  color: string;
};

/** ألوان جاهزة للفاتورة */
export const INVOICE_COLORS = [
  { hex: "#1F3A5F", label: "كحلي" }, { hex: "#0E7490", label: "تركوازي" }, { hex: "#14532D", label: "أخضر" },
  { hex: "#7F1D1D", label: "عنابي" }, { hex: "#9A6A1F", label: "ذهبي" }, { hex: "#5B21B6", label: "بنفسجي" },
  { hex: "#C2410C", label: "برتقالي" }, { hex: "#1F2937", label: "رمادي داكن" },
];
const HEX = /^#[0-9a-fA-F]{6}$/;
export const cleanColor = (v: unknown) => (typeof v === "string" && HEX.test(v) ? v.toUpperCase() : INVOICE_COLORS[0].hex);

/** لون نص مقروء فوق اللون (أبيض أو داكن) */
export function inkOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#14231C" : "#FFFFFF";
}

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
    color: cleanColor(c.color),
  };
}

/** سعر الفاتورة بعد الهامش، مقرّب لخانتين */
export function withMargin(cost: number, c: Pick<AgencyInvoiceCfg, "marginType" | "margin">) {
  const v = c.marginType === "fixed" ? cost + c.margin : cost * (1 + c.margin / 100);
  return Math.round(v * 100) / 100;
}
