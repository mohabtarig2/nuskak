import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";

/**
 * الإعدادات المتقدمة: ربط واتساب (Evolution API) والإيميل (SMTP) و n8n،
 * والأحداث المتاحة للعملاء. الأسرار (مفتاح API وكلمة مرور البريد) تبقى في الخادم ولا تُرسل للمتصفح.
 */

export type WhatsappCfg = { enabled: boolean; url: string; apiKey: string; instance: string; preset?: boolean };
export type EmailCfg = { enabled: boolean; host: string; port: number; secure: boolean; user: string; pass: string; fromEmail: string; fromName: string; replyTo: string; senders: string[] };

/** صندوق support والباقي أسماء إضافية عليه (يرسل منها ويستلم في نفس الوارد) */
const BOXES = [
  { name: "notifications", label: "الإشعارات التلقائية" },
  { name: "info", label: "عام" },
  { name: "support", label: "الدعم" },
  { name: "accounts", label: "الحسابات" },
  { name: "visas", label: "التأشيرات" },
  { name: "partners", label: "الوكلاء والشراكات" },
];
/** دومينات المنصة: الحالي ثم القديم */
const MAIL_DOMAINS = ["zairoon.com", "nuskak.com"];
const domainOf = (address?: string | null) => address?.split("@")[1]?.toLowerCase() ?? "";
/** دومين البريد = دومين الصندوق المضبوط في الإعدادات. تغيير الصندوق ينقل كل العناوين معه */
export const mailDomain = (address?: string | null) => (MAIL_DOMAINS.includes(domainOf(address)) ? domainOf(address) : MAIL_DOMAINS[0]);
export const mailboxes = (address?: string | null) => BOXES.map((b) => ({ email: `${b.name}@${mailDomain(address)}`, label: b.label }));
/** ينقل عنواناً من عناوين المنصة لدومين الصندوق الحالي (غيرها يبقى كما هو) */
const onDomain = (address: string, user: string) =>
  MAIL_DOMAINS.includes(domainOf(address)) && MAIL_DOMAINS.includes(domainOf(user)) ? `${address.split("@")[0]}@${mailDomain(user)}` : address;
/** دخول المعتمر بحساب Google (OAuth) — المفتاحان من Google Cloud */
export type GoogleCfg = { enabled: boolean; clientId: string; clientSecret: string; preset?: boolean };
export type WebhookCfg = { enabled: boolean; url: string; secret: string; preset?: boolean };
/** mode: all = كل حدث على كل القنوات · custom = حسب الجدول (matrix: الحدث ← القنوات) */
export type NotifyMode = "all" | "custom";
export type NotifyCfg = { events: Record<string, boolean>; attachVisa: boolean; mode?: NotifyMode; matrix?: Record<string, Channel[]> };
/** تنبيهات المدير: داخل المنصة دائماً، والبريد والواتساب حسب الاختيار */
export type AdminChannel = "inapp" | Channel;
export type AdminAlertCfg = { email: string; whatsapp: string; channels: string[]; events: Record<string, boolean>; mode?: NotifyMode; matrix?: Record<string, AdminChannel[]> };

/** أحداث تهم الإدارة (تُضاف هنا مستقبلاً) */
export const ADMIN_EVENTS = [
  { key: "join_request", label: "وكالة سجّلت بياناتها (طلب انضمام)", hint: "لما وكالة تملا نموذج «سجّل بيانات وكالتك»", def: true },
  { key: "supplier_price", label: "مورّد سعّر أو عدّل سعراً", hint: "لما المورّد يضيف أو يغيّر سعر شراء من بوابته", def: true },
  { key: "topup_submitted", label: "عميل رفع إشعار تحويل (دفعية)", hint: "يحتاج مراجعة واعتماد", def: true },
  { key: "request_submitted", label: "طلب جديد للمراجعة", hint: "عميل أرسل طلب تأشيرة", def: true },
  { key: "request_resubmitted", label: "أُعيد إرسال طلب بعد التعديل", hint: "", def: true },
  { key: "cancel_request", label: "عميل طلب إلغاء", hint: "يحتاج قرارك", def: true },
  { key: "supplier_returned", label: "المورّد أرجع أو رفض طلباً", hint: "", def: true },
  { key: "visa_ready", label: "تأشيرة صادرة بانتظار التسليم", hint: "لو التسليم يدوي", def: true },
  { key: "no_price", label: "طلب بدون سعر بيع", hint: "عميل حاول يرسل وما في سعر لحسابه", def: true },
  { key: "extra_file", label: "عميل أو مورّد رفع ملفاً إضافياً", hint: "على طلب تأشيرة", def: true },
  { key: "agent_link", label: "وكيل فتح رابط التفعيل أو فعّل حسابه", hint: "أول ما يضغط الرابط في الإيميل، ولما يختار كلمة المرور", def: true },
  { key: "agent_login", label: "وكيل سجّل دخول", hint: "تنبيه واحد كل 30 دقيقة لكل مستخدم كحد أقصى", def: true },
  { key: "privacy", label: "تغيير إعداد الحذف التلقائي للمستندات", hint: "تفعيل أو إيقاف أو تعديل المدة", def: true },
  { key: "gift_paid", label: "إهداء عمرة مدفوع", hint: "معتمر دفع إهداءً من محفظته", def: true },
  { key: "cancel_dropped", label: "طلب إلغاء سقط", hint: "الطلب دخل نظام العمرة قبل القرار", def: true },
  { key: "ferry_booking", label: "حجز باخرة جديد", hint: "مدفوع من المحفظة، أو العميل رفع إشعار تحويل بالجنيه", def: true },
  { key: "contest_entry", label: "مشارك جديد في مسابقة", hint: "بالبريد بس افتراضياً، عشان الواتساب ما يتملا لو المشاركين كتار", def: true, ch: ["inapp", "email"] },
] as const;
export const ADMIN_CHANNELS: { key: AdminChannel; label: string }[] = [
  { key: "inapp", label: "داخل المنصة" },
  { key: "email", label: "البريد" },
  { key: "whatsapp", label: "واتساب" },
];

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
  { key: "visa_expiry", label: "تذكير: التأشيرة قربت تنتهي", hint: "قبل انتهاء التأشيرة بعدد أيام من الإعدادات العامة", final: true, def: true },
] as const;
export type EventKey = (typeof EVENTS)[number]["key"];

/** أحداث الدفع للعميل (على الحساب، مش على طلب معيّن) */
export const PAY_EVENTS = [
  { key: "topup_approved", label: "اعتُمد الشحن (قبول الدفعية)", hint: "رصيد العميل زاد", final: true, def: true },
  { key: "topup_rejected", label: "رُفض إشعار الشحن", hint: "مع سبب الرفض", final: true, def: true },
  { key: "gift_issued", label: "صدرت تأشيرة الإهداء", hint: "للمُهدي", final: true, def: true },
  { key: "ferry_ticketed", label: "صدرت تذكرة الباخرة", hint: "التذكرة PDF في حسابه", final: true, def: true },
  { key: "ferry_cancelled", label: "اتلغى حجز الباخرة", hint: "مع السبب، والاسترجاع للمحفظة لو في", final: true, def: true },
] as const;
/** كل ما يصل للعميل: أحداث الطلب + أحداث الدفع */
export const CUSTOMER_EVENTS = [...EVENTS, ...PAY_EVENTS];
const ALL_CH: Channel[] = ["whatsapp", "email"];
const ALL_ADMIN_CH: AdminChannel[] = ["inapp", "email", "whatsapp"];

/** القنوات المسموحة لحدث يصل للعميل (قبل تقاطعها مع اختيار العميل وتفعيل القناة) */
export function customerChannels(n: NotifyCfg, key: string): Channel[] {
  if (n.mode === "all") return ALL_CH;
  const m = n.matrix?.[key];
  if (m) return m;
  const def = CUSTOMER_EVENTS.find((e) => e.key === key)?.def ?? false;
  return (n.events[key] ?? def) ? ALL_CH : [];
}

/** قنوات تنبيه الإدارة لحدث */
export function adminChannels(a: AdminAlertCfg, key: string): AdminChannel[] {
  if (a.mode === "all") return ALL_ADMIN_CH;
  const m = a.matrix?.[key];
  if (m) return m;
  const ev = ADMIN_EVENTS.find((e) => e.key === key);
  const on = a.events[key] ?? ev?.def ?? true;
  // حدث ليه قنوات افتراضية (زي مشاركي المسابقات: بريد بس) ما لم تحدد الإدارة غيرها من الجدول
  const own = ev && "ch" in ev ? (ev.ch as readonly AdminChannel[]).filter((c) => c === "inapp" || (a.channels as string[]).includes(c)) : null;
  return on ? (own ?? ["inapp", ...(a.channels as Channel[])]) : ["inapp"];
}
export const EVENT_LABEL = Object.fromEntries(EVENTS.map((e) => [e.key, e.label])) as Record<string, string>;
export const FINAL_EVENTS = new Set<string>(EVENTS.filter((e) => e.final).map((e) => e.key));

const DEFAULTS = {
  "int.whatsapp": { enabled: false, url: "", apiKey: "", instance: "nuskak" } as WhatsappCfg,
  "int.email": {
    enabled: false, host: "smtp.hostinger.com", port: 465, secure: true, user: "support@zairoon.com", pass: "",
    fromEmail: "notifications@zairoon.com", fromName: "زائرون", replyTo: "support@zairoon.com", senders: mailboxes().map((m) => m.email),
  } as EmailCfg,
  "int.webhook": { enabled: false, url: "", secret: "" } as WebhookCfg,
  "int.google": { enabled: false, clientId: "", clientSecret: "" } as GoogleCfg,
  "int.notify": { events: Object.fromEntries(EVENTS.map((e) => [e.key, e.def])), attachVisa: true } as NotifyCfg,
  "int.templates": {} as Record<string, string>,
  "int.admin": { email: "", whatsapp: "", channels: ["email", "whatsapp"], events: Object.fromEntries(ADMIN_EVENTS.map((e) => [e.key, e.def])) } as AdminAlertCfg,
};
type Key = keyof typeof DEFAULTS;
export type Integrations = { whatsapp: WhatsappCfg; email: EmailCfg; webhook: WebhookCfg; google: GoogleCfg; notify: NotifyCfg; admin: AdminAlertCfg; templates: Record<string, string> };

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
  // جاهز من النشر: Evolution داخلي و n8n — لو الإدارة ما أدخلت قيماً بنفسها
  const whatsapp = get("int.whatsapp");
  const envWa = { url: process.env.EVOLUTION_URL ?? "", apiKey: process.env.EVOLUTION_API_KEY ?? "" };
  if (!whatsapp.url && !whatsapp.apiKey && envWa.url && envWa.apiKey) Object.assign(whatsapp, envWa, { preset: true });
  const webhook = get("int.webhook");
  if (!webhook.url && process.env.N8N_WEBHOOK_URL) Object.assign(webhook, { url: process.env.N8N_WEBHOOK_URL, secret: webhook.secret || process.env.N8N_WEBHOOK_SECRET || "", preset: true });
  const google = get("int.google");
  if (!google.clientId && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) Object.assign(google, { enabled: true, clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, preset: true });
  const email = { ...get("int.email") };
  email.fromEmail = onDomain(email.fromEmail, email.user);
  email.replyTo = onDomain(email.replyTo, email.user);
  email.senders = email.senders.map((s) => onDomain(s, email.user));
  return { whatsapp, email, webhook, google, notify, admin, templates: get("int.templates") };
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
    google: { ...c.google, clientSecret: "", hasSecret: !!c.google.clientSecret },
    notify: c.notify,
    admin: c.admin,
  };
}
