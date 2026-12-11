import type { VisaService } from "@prisma/client";

/**
 * الخدمتان: عمرة من السودان (بالجواز والجنسية + ضامن لسند نفاذ)،
 * وعمرة لمقيمي الإمارات — تأشيرة إلكترونية بالهوية الإماراتية (الهوية = الإقامة).
 */
export type Service = VisaService;
export const SERVICE_KEYS: Service[] = ["SD", "AE"];
/**
 * سجل الخدمات — خدمة جديدة مستقبلاً تُضاف هنا (وفي enum VisaService) فتظهر لها تلقائياً
 * مفاتيح التفعيل في الإعدادات، وفي صفحة كل وكيل ومورّد، وفي الأسعار والجنسيات.
 * defaultOn: حالتها للمنصة قبل ما يغيّرها الأدمن · pilgrims: متاحة للمعتمرين الأفراد
 */
export const SERVICES: Record<Service, { label: string; short: string; hint: string; defaultOn: boolean; pilgrims: boolean }> = {
  SD: { label: "عمرة من السودان", short: "السودان", hint: "بالجواز — مع بيانات الضامن (سند نفاذ)", defaultOn: true, pilgrims: true },
  AE: { label: "عمرة لمقيمي الإمارات", short: "الإمارات", hint: "تأشيرة إلكترونية بالهوية الإماراتية", defaultOn: false, pilgrims: false },
};
export const isService = (v: unknown): v is Service => v === "SD" || v === "AE";
export const serviceOf = (v: unknown): Service => (isService(v) ? v : "SD");

/** ملفات خدمة الإمارات: الهوية إلزامية (وجه وظهر)، والباقي اختياري */
export const AE_FILES = [
  { key: "eidFrontFileId", label: "الهوية الإماراتية — الوجه", required: true },
  { key: "eidBackFileId", label: "الهوية الإماراتية — الظهر", required: true },
  { key: "ticketFileId", label: "تذكرة الطيران", required: false },
  { key: "hotelFileId", label: "حجز الفندق", required: false },
  { key: "insuranceFileId", label: "التأمين الطبي", required: false },
] as const;
export type AeFileKey = (typeof AE_FILES)[number]["key"];

/** كل حقول الملفات في الطلب (للصلاحيات والحذف التلقائي) */
export const REQUEST_FILE_KEYS = ["passportFileId", "photoFileId", "visaFileId", "guarantorIdFileId", ...AE_FILES.map((f) => f.key)] as const;

export const EMIRATES = ["أبوظبي", "دبي", "الشارقة", "عجمان", "أم القيوين", "رأس الخيمة", "الفجيرة"];

/** رقم الهوية الإماراتية: 15 رقم يبدأ بـ 784. يرجع الأرقام فقط، أو false لو غلط، أو null لو فاضي */
export function cleanEid(raw: string): string | null | false {
  const d = raw.replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x660)).replace(/\D/g, "");
  if (!d) return null;
  return /^784\d{12}$/.test(d) ? d : false;
}
export const fmtEid = (d: string | null | undefined) => (d && d.length === 15 ? `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7, 14)}-${d.slice(14)}` : d ?? "");
export const EID_ERROR = "رقم الهوية الإماراتية: 15 رقم يبدأ بـ 784 (مثل 784-1990-1234567-1).";
