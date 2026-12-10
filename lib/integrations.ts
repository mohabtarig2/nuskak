import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

/**
 * الإعدادات المتقدمة: ربط واتساب (Evolution API) والإيميل (SMTP) و n8n،
 * والأحداث المتاحة للعملاء. الأسرار (مفتاح API وكلمة مرور البريد) تبقى في الخادم ولا تُرسل للمتصفح.
 */

export type WhatsappCfg = { enabled: boolean; url: string; apiKey: string; instance: string };
export type EmailCfg = { enabled: boolean; host: string; port: number; secure: boolean; user: string; pass: string; fromEmail: string; fromName: string; replyTo: string; senders: string[] };

/** عناوين nuskak.com: صندوق support والباقي أسماء إضافية عليه (يرسل منها ويستلم في نفس الوارد) */
export const MAILBOXES = [
  { email: "notifications@nuskak.com", label: "الإشعارات التلقائية" },
  { email: "info@nuskak.com", label: "عام" },
  { email: "support@nuskak.com", label: "الدعم" },
  { email: "accounts@nuskak.com", label: "الحسابات" },
  { email: "visas@nuskak.com", label: "التأشيرات" },
  { email: "partners@nuskak.com", label: "الوكلاء والشراكات" },
];
export type WebhookCfg = { enabled: boolean; url: string; secret: string };
export type NotifyCfg = { events: Record<string, boolean>; attachVisa: boolean };
/** تنبيهات المدير: داخل المنصة دائماً، والبريد والواتساب حسب الاختيار */
export type AdminAlertCfg = { email: string; whatsapp: string; channels: string[]; events: Record<string, boolean> };

/** أحداث تهم الإدارة (تُضاف هنا مستقبلاً) */
export const ADMIN_EVENTS = [
  { key: "join_request", label: "وكالة سجّلت بياناتها (طلب انضمام)", hint: "لما وكالة تملا نموذج «سجّل بيانات وكالتك»", def: true },
  { key: "supplier_price", label: "مورّد سعّر أو عدّل سعراً", hint: "لما المورّد يضيف أو يغيّر سعر شراء من بوابته", def: true },
] as const;

export const CHANNELS = [
  { key: "whatsapp", label: "واتساب" },
  { key: "email", label: "البريد الإلكتروني" },
] as const;
export type Channel = (typeof CHANNELS)[number]["key"];

/** الأحداث التي يقدر العميل يتابعها. final = تظهر حتى لمن اختار «النتيجة فقط» */
export const EVENTS = [
  { key: "received", label: "استلمنا الطلب", hint: "بعد الإرسال واكتمال الرصيد", final: false, def: true },
  { key: "processing", label: "الطلب قيد المعالجة", hint: "تحوّل للإصدار", final: false, def: true },
  { key: "in_umrah", label: "أُدخل في نظام العمرة", hint: "", final: false, def: false },
  { key: "issued", label: "صدرت التأشيرة", hint: "مع ملف التأشيرة لو فعّلت الإرفاق", final: true, def: true },
  { key: "returned", label: "رجع الطلب للتعديل", hint: "مع سبب الإرجاع", final: true, def: true },
  { key: "rejected", label: "رُفض الطلب", hint: "مع السبب", final: true, def: true },
  { key: "cancelled", label: "أُلغي الطلب", hint: "", final: true, def: true },
  { key: "discount", label: "خصم على السعر", hint: "لما الإدارة تخفّض سعر الطلب", final: false, def: false },
] as const;
export type EventKey = (typeof EVENTS)[number]["key"];
export const EVENT_LABEL = Object.fromEntries(EVENTS.map((e) => [e.key, e.label])) as Record<string, string>;
export const FINAL_EVENTS = new Set<string>(EVENTS.filter((e) => e.final).map((e) => e.key));

const DEFAULTS = {
  "int.whatsapp": { enabled: false, url: "", apiKey: "", instance: "nuskak" } as WhatsappCfg,
  "int.email": {
    enabled: false, host: "smtp.hostinger.com", port: 465, secure: true, user: "support@nuskak.com", pass: "",
    fromEmail: "notifications@nuskak.com", fromName: "نُسُكَك", replyTo: "support@nuskak.com", senders: MAILBOXES.map((m) => m.email),
  } as EmailCfg,
  "int.webhook": { enabled: false, url: "", secret: "" } as WebhookCfg,
  "int.notify": { events: Object.fromEntries(EVENTS.map((e) => [e.key, e.def])), attachVisa: true } as NotifyCfg,
  "int.admin": { email: "", whatsapp: "", channels: ["email", "whatsapp"], events: Object.fromEntries(ADMIN_EVENTS.map((e) => [e.key, e.def])) } as AdminAlertCfg,
};
type Key = keyof typeof DEFAULTS;
export type Integrations = { whatsapp: WhatsappCfg; email: EmailCfg; webhook: WebhookCfg; notify: NotifyCfg; admin: AdminAlertCfg };

type Reader = { setting: { findMany: typeof db.setting.findMany } } | Prisma.TransactionClient;

export async function getIntegrations(tx: Reader = db): Promise<Integrations> {
  const rows = await tx.setting.findMany({ where: { key: { in: Object.keys(DEFAULTS) } } });
  const get = <K extends Key>(k: K) => {
    const v = rows.find((r) => r.key === k)?.value as Partial<(typeof DEFAULTS)[K]> | undefined;
    return { ...DEFAULTS[k], ...(v ?? {}) } as (typeof DEFAULTS)[K];
  };
  const notify = get("int.notify");
  notify.events = { ...DEFAULTS["int.notify"].events, ...notify.events };
  const admin = get("int.admin");
  admin.events = { ...DEFAULTS["int.admin"].events, ...admin.events };
  return { whatsapp: get("int.whatsapp"), email: get("int.email"), webhook: get("int.webhook"), notify, admin };
}

export async function saveIntegration<K extends Key>(key: K, value: (typeof DEFAULTS)[K]) {
  await db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
}

/** القنوات المفعّلة والمكتملة الإعداد */
export function activeChannels(c: Integrations): Channel[] {
  const out: Channel[] = [];
  if (c.whatsapp.enabled && c.whatsapp.url && c.whatsapp.apiKey && c.whatsapp.instance) out.push("whatsapp");
  if (c.email.enabled && c.email.host && c.email.user && c.email.pass) out.push("email");
  return out;
}

/** للمتصفح: بدون أسرار */
export function publicView(c: Integrations) {
  return {
    whatsapp: { ...c.whatsapp, apiKey: "", hasKey: !!c.whatsapp.apiKey },
    email: { ...c.email, pass: "", hasPass: !!c.email.pass },
    webhook: { ...c.webhook, secret: "", hasSecret: !!c.webhook.secret },
    notify: c.notify,
    admin: c.admin,
  };
}
