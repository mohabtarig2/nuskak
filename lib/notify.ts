import "server-only";
import type { OutboxMessage, Prisma, RequestStatus } from "@prisma/client";
import { db } from "./db";
import { reqNo, isoDate } from "./format";
import { ChannelError, hookSend, mailRaw, mailSend, waNumber, waSend, type Attachment } from "./channels";
import type { MailTone } from "./email-template";
import { activeChannels, adminChannels, customerChannels, CUSTOMER_EVENTS, EVENT_LABEL, FINAL_EVENTS, getIntegrations, type Channel, type Integrations } from "./integrations";

type Tx = Prisma.TransactionClient;

const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");
export const normPassport = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** يحوّل حدث الطلب الداخلي إلى حدث إشعار للعميل */
export function eventKeyOf(action: string, to: RequestStatus | null): string | null {
  if (to === "approved") return "issued";
  switch (action) {
    case "submitted": case "charged": case "resubmitted":
      return to === "under_review" ? "received" : null;
    case "forwarded": return "processing";
    case "in_umrah": return "in_umrah";
    case "returned": return "returned";
    case "rejected": return "rejected";
    case "cancelled": return "cancelled";
    default: return null;
  }
}

type Req = { id: string; number: number; fullName: string; passportNo: string; nationality: string; status: RequestStatus; reason: string | null; visaNumber: string | null; visaApplicationNo: string | null; visaIssuedAt: Date | null; visaExpiresAt: Date | null; currency: string | null; salePrice: Prisma.Decimal | null; returnDeadline: Date | null };

/** متغيرات قوالب الرسائل (تُكتب بين أقواس معقوفة) */
export const TEMPLATE_VARS: { key: string; hint: string }[] = [
  { key: "الاسم", hint: "اسم المتقدم" }, { key: "الجواز", hint: "رقم الجواز" }, { key: "رقم_الطلب", hint: "NSK-…" },
  { key: "الحدث", hint: "اسم الحدث" }, { key: "رقم_التأشيرة", hint: "" }, { key: "رقم_طلب_التأشيرة", hint: "" },
  { key: "تنتهي", hint: "تاريخ انتهاء التأشيرة" }, { key: "السبب", hint: "سبب الإرجاع/الرفض" }, { key: "مهلة_التعديل", hint: "" }, { key: "الرابط", hint: "رابط الطلب" },
];

export function fillTemplate(tpl: string, key: string, r: Req, extra?: string | null, link?: string) {
  const v: Record<string, string> = {
    "الاسم": r.fullName, "الجواز": r.passportNo, "رقم_الطلب": reqNo(r.number), "الحدث": EVENT_LABEL[key] ?? key,
    "رقم_التأشيرة": r.visaNumber ?? "", "رقم_طلب_التأشيرة": r.visaApplicationNo ?? "", "تنتهي": isoDate(r.visaExpiresAt),
    "السبب": extra ?? r.reason ?? "", "مهلة_التعديل": isoDate(r.returnDeadline), "الرابط": link ?? "",
  };
  return tpl.replace(/\{([^{}\s]+)\}/g, (m, k: string) => (k in v ? v[k] : m)).replace(/\n{3,}/g, "\n\n").trim();
}

export function messageFor(key: string, r: Req, extra?: string | null, tpl?: string | null, link?: string) {
  const label = EVENT_LABEL[key] ?? key;
  if (tpl && tpl.trim()) return { subject: `${label} — ${r.fullName} (${reqNo(r.number)})`, text: fillTemplate(tpl, key, r, extra, link) };
  const lines = [
    `زائرون | ${label}`,
    "",
    `المتقدم: ${r.fullName}`,
    `رقم الجواز: ${r.passportNo}`,
    `رقم الطلب: ${reqNo(r.number)}`,
  ];
  if (key === "issued") {
    if (r.visaNumber) lines.push(`رقم التأشيرة: ${r.visaNumber}`);
    if (r.visaApplicationNo) lines.push(`رقم طلب التأشيرة: ${r.visaApplicationNo}`);
    if (r.visaExpiresAt) lines.push(`صالحة حتى: ${isoDate(r.visaExpiresAt)}`);
  }
  if (key === "visa_expiry" && r.visaExpiresAt) lines.push(`تنتهي صلاحية التأشيرة: ${isoDate(r.visaExpiresAt)}`, "", "تأكد من السفر قبل هذا التاريخ.");
  if (key === "returned" && r.returnDeadline) lines.push(`عدّل الطلب قبل: ${isoDate(r.returnDeadline)}`);
  const why = ["returned", "rejected", "cancelled"].includes(key) ? extra ?? r.reason : key === "discount" ? extra : null;
  if (why) lines.push(`${key === "discount" ? "" : "السبب: "}${why}`);
  return { subject: `${label} — ${r.fullName} (${reqNo(r.number)})`, text: lines.join("\n") };
}

/** وسائل التواصل للحساب: إعداد الإشعارات ← بيانات الحساب ← صاحب الحساب. بريد example.com تجريبي فيُتجاهل */
async function contactOf(tx: Tx | typeof db, a: { id: string; phone: string | null; email: string | null; notifyEmail: string | null }) {
  let phone = a.phone, email = a.notifyEmail || a.email;
  if (!phone || !email) {
    const owner = await tx.user.findFirst({ where: { accountId: a.id, active: true }, orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }], select: { email: true, phone: true } });
    phone ||= owner?.phone ?? null;
    email ||= owner?.email ?? null;
  }
  if (email && /@example\.com$/i.test(email)) email = null;
  return { phone, email };
}

let kickTimer: ReturnType<typeof setTimeout> | null = null;
/** يشغّل الإرسال بعد لحظة (حتى تكتمل المعاملة) */
export function kickOutbox(ms = 1500) {
  if (kickTimer) return;
  kickTimer = setTimeout(() => {
    kickTimer = null;
    dispatchOutbox().catch((e) => console.error("[outbox]", e));
  }, ms);
}

/**
 * يُستدعى داخل معاملة الطلب: يقرر من يستلم الإشعار وبأي قناة ويضعه في صندوق الإرسال.
 * - n8n: كل الأحداث لو مفعّل.
 * - العميل: حسب اختياره (لا شيء / الكل / جوازات محددة) ومستوى المتابعة والقنوات المتاحة.
 */
export async function queueNotify(tx: Tx, requestId: string, key: string, extra?: string | null) {
  const cfg = await getIntegrations(tx);
  const r = await tx.visaRequest.findUnique({ where: { id: requestId }, include: { account: true } });
  if (!r) return;
  const link = `${BASE()}/portal/requests/${r.id}`;
  const msg = messageFor(key, r, extra, cfg.templates[key], link);
  const rows: Prisma.OutboxMessageCreateManyInput[] = [];

  if (cfg.webhook.enabled && cfg.webhook.url) {
    rows.push({
      channel: "webhook", recipient: cfg.webhook.url, event: key, requestId: r.id, accountId: r.accountId, subject: msg.subject,
      body: JSON.stringify({
        event: key, label: EVENT_LABEL[key] ?? key, at: new Date().toISOString(), link, message: msg.text,
        request: { id: r.id, number: reqNo(r.number), status: r.status, fullName: r.fullName, passportNo: r.passportNo, nationality: r.nationality, phone: r.phone, email: r.email, reason: extra ?? r.reason, visaNumber: r.visaNumber, visaApplicationNo: r.visaApplicationNo, visaIssuedAt: isoDate(r.visaIssuedAt) || null, visaExpiresAt: isoDate(r.visaExpiresAt) || null },
        account: { id: r.account.id, name: r.account.name, kind: r.account.kind, phone: r.account.phone, email: r.account.email, notifyEmail: r.account.notifyEmail },
      }),
    });
  }

  const a = r.account;
  const allowed = customerChannels(cfg.notify, key);
  const wanted = allowed.length > 0 && a.notifyScope !== "none" && (a.notifyLevel === "every" || FINAL_EVENTS.has(key)) && !a.notifyMuted.includes(key);
  const watched = wanted && a.notifyScope === "selected"
    ? !!(await tx.watchedPassport.findUnique({ where: { accountId_passportNo: { accountId: a.id, passportNo: normPassport(r.passportNo) } } }))
    : true;
  if (wanted && watched) {
    const on = activeChannels(cfg);
    const c = await contactOf(tx, a);
    for (const ch of a.notifyChannels as Channel[]) {
      if (!on.includes(ch) || !allowed.includes(ch)) continue;
      // واتساب: رقم الحساب المسجّل فقط (لا نرسل من رقم المنصة لأرقام يختارها العميل)
      const to = ch === "whatsapp" ? c.phone : c.email;
      if (!to) continue;
      rows.push({ channel: ch, recipient: to, event: key, requestId: r.id, accountId: a.id, subject: msg.subject, body: msg.text, attachVisa: key === "issued" && cfg.notify.attachVisa });
    }
  }
  if (rows.length) {
    await tx.outboxMessage.createMany({ data: rows });
    kickOutbox();
  }
}

/** ملف التأشيرة — فقط بعد وصولها للعميل */
async function visaFile(requestId: string | null): Promise<Attachment | null> {
  if (!requestId) return null;
  const r = await db.visaRequest.findUnique({ where: { id: requestId }, select: { status: true, visaFileId: true, number: true, fullName: true } });
  if (!r?.visaFileId || r.status !== "approved") return null;
  const f = await db.storedFile.findUnique({ where: { id: r.visaFileId } });
  if (!f) return null;
  const ext = f.mime === "application/pdf" ? "pdf" : f.mime.split("/")[1] || "jpg";
  return { name: `visa-${reqNo(r.number)}.${ext}`, mime: f.mime, data: Buffer.from(f.data) };
}

const MAX_TRIES = 4;

/**
 * من يستلم تنبيهات الإدارة: البريد والواتساب المكتوبين في الإعدادات،
 * ولو فاضيين ← بريد وجوال حسابات المدراء النشطة (عشان التنبيهات ما تضيع).
 */
export async function adminRecipients(cfg: Integrations, tx: Tx | typeof db = db) {
  const admins = !cfg.admin.email || !cfg.admin.whatsapp
    ? await tx.user.findMany({ where: { role: "ADMIN", active: true }, select: { email: true, phone: true } })
    : [];
  const emails = cfg.admin.email ? [cfg.admin.email] : admins.map((a) => a.email).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith("@example.com"));
  const phones = (cfg.admin.whatsapp ? [cfg.admin.whatsapp] : admins.map((a) => a.phone)).map((p) => waNumber(p)).filter((p): p is string => !!p);
  return { emails: [...new Set(emails)], phones: [...new Set(phones)] };
}

/**
 * تنبيه للمدير: داخل المنصة دائماً، وبالبريد والواتساب حسب «تنبيهات الإدارة» في الإعدادات المتقدمة.
 * lines: أسطر "العنوان: القيمة" تظهر جدولاً في البريد.
 */
export async function notifyAdmin(key: string, title: string, lines: string[], link: string, tx: Tx | typeof db = db) {
  const cfg = await getIntegrations(tx);
  const chs = adminChannels(cfg.admin, key);
  if (chs.includes("inapp")) await tx.notification.create({ data: { accountId: null, kind: key, title, body: lines.join(" · "), link } });
  const on = activeChannels(cfg);
  const rows: Prisma.OutboxMessageCreateManyInput[] = [];
  const event = `admin_${key}`;
  const to = await adminRecipients(cfg, tx);
  if (on.includes("email") && chs.includes("email")) {
    for (const em of to.emails) rows.push({ channel: "email", recipient: em, subject: title, body: lines.join("\n"), link, event });
  }
  if (on.includes("whatsapp") && chs.includes("whatsapp")) {
    for (const wa of to.phones) rows.push({ channel: "whatsapp", recipient: wa, body: `*زائرون | ${title}*\n\n${lines.join("\n")}\n\n${BASE()}${link}`, event });
  }
  if (rows.length) {
    await tx.outboxMessage.createMany({ data: rows });
    kickOutbox();
  }
}

/**
 * حدث على حساب العميل (مثل اعتماد أو رفض الدفعية): داخل المنصة دائماً،
 * والبريد/الواتساب حسب جدول الإدارة وقنوات العميل (وإلا البريد افتراضياً).
 */
export async function notifyAccount(accountId: string, key: string, title: string, lines: string[], link: string) {
  const a = await db.account.findUnique({ where: { id: accountId } });
  if (!a) return;
  await db.notification.create({ data: { accountId, kind: key, title, body: lines.join(" · "), link } });
  const cfg = await getIntegrations();
  const allowed = customerChannels(cfg.notify, key);
  const on = activeChannels(cfg);
  const mine = (a.notifyChannels.length ? a.notifyChannels : ["email"]) as Channel[];
  const rows: Prisma.OutboxMessageCreateManyInput[] = [];
  if (a.notifyMuted.includes(key) || a.notifyScope === "none") return;
  const c = await contactOf(db, a);
  for (const ch of mine) {
    if (!on.includes(ch) || !allowed.includes(ch)) continue;
    const to = ch === "whatsapp" ? c.phone : c.email;
    if (!to) continue;
    rows.push(ch === "whatsapp"
      ? { channel: ch, recipient: to, event: key, accountId, body: `*زائرون | ${title}*\n\n${lines.join("\n")}\n\n${BASE()}${link}` }
      : { channel: ch, recipient: to, event: key, accountId, subject: `${title} — زائرون`, body: lines.join("\n"), link });
  }
  if (rows.length) {
    await db.outboxMessage.createMany({ data: rows });
    kickOutbox();
  }
}

const TONE: Record<string, MailTone> = { issued: "success", discount: "success", returned: "warning", rejected: "danger", cancelled: "danger" };
const BUTTON: Record<string, string> = { issued: "اعرض التأشيرة وحمّلها", returned: "عدّل الطلب الآن", discount: "اعرض الطلب" };

/** شكل البريد حسب نوع الرسالة: لون الحالة، الأزرار، وسبب وصولها */
export function mailLook(m: Pick<OutboxMessage, "event" | "requestId" | "broadcastId" | "manual">, link: string | null) {
  const abs = link?.startsWith("/") ? `${BASE()}${link}` : link;
  if (m.event.startsWith("admin_")) {
    return { kicker: "تنبيه للإدارة", tone: "info" as MailTone, facts: "auto" as const, button: abs ? { label: "افتحه في لوحة الإدارة", url: abs } : null,
      footnote: "تنبيه إداري من زائرون. تقدر تغيّر التنبيهات والقنوات من الإعدادات المتقدمة ← الإشعارات." };
  }
  if (m.event === "topup_approved" || m.event === "topup_rejected") {
    const ok = m.event === "topup_approved";
    return { kicker: ok ? "اعتُمد الشحن" : "رُفض إشعار الشحن", tone: (ok ? "success" : "danger") as MailTone, facts: "auto" as const,
      button: abs ? { label: ok ? "افتح محفظتك" : "ارفع إشعاراً جديداً", url: abs } : null,
      footnote: "وصلتك هذه الرسالة بخصوص شحن رصيد حسابك في زائرون." };
  }
  if (m.broadcastId || m.event === "custom") {
    return { kicker: "إشعار من زائرون", tone: "info" as MailTone, button: abs ? { label: "افتح الرابط", url: abs } : null,
      footnote: "وصلتك هذه الرسالة لأن لديك حساباً في زائرون." };
  }
  if (m.requestId) {
    return {
      kicker: EVENT_LABEL[m.event] ?? "تحديث على طلبك", tone: TONE[m.event] ?? "info", facts: "auto" as const,
      button: abs ? { label: BUTTON[m.event] ?? "تابع الطلب", url: abs } : null,
      secondary: m.manual ? null : { label: "إعدادات الإشعارات", url: `${BASE()}/portal/notifications` },
      footnote: m.manual ? "أُرسلت هذه الرسالة من فريق زائرون بخصوص طلبك." : "وصلتك هذه الرسالة لأنك فعّلت متابعة الطلبات بالبريد. تقدر توقفها أو تعدّلها من إعدادات الإشعارات.",
    };
  }
  return { button: abs ? { label: "افتح في زائرون", url: abs } : null };
}

async function deliver(m: OutboxMessage, cfg: Integrations) {
  const file = m.attachVisa ? await visaFile(m.requestId) : null;
  const link = m.link
    ? (m.link.startsWith("/") ? `${BASE()}${m.link}` : m.link)
    : m.requestId
    ? `${BASE()}/portal/requests/${m.requestId}`
    : m.broadcastId ? (await db.broadcast.findUnique({ where: { id: m.broadcastId }, select: { link: true } }))?.link ?? null : null;
  if (m.channel === "whatsapp") {
    if (!cfg.whatsapp.enabled) throw new ChannelError("واتساب موقوف من الإعدادات.");
    if (m.campaignId && (await db.marketingOptOut.findUnique({ where: { contact: m.recipient } }))) throw new ChannelError("ألغى الاشتراك.");
    await waSend(cfg.whatsapp, m.recipient, m.body, file);
  } else if (m.channel === "email" && m.campaignId) {
    if (!cfg.email.enabled) throw new ChannelError("البريد موقوف من الإعدادات.");
    const { campaignEmail, campaignPrice } = await import("./marketing");
    const c = await db.campaign.findUnique({ where: { id: m.campaignId }, select: { subject: true, preheader: true, blocks: true } });
    if (!c) throw new ChannelError("الحملة اتمسحت.");
    if (await db.marketingOptOut.findUnique({ where: { contact: m.recipient.toLowerCase() } })) throw new ChannelError("ألغى الاشتراك.");
    await mailRaw(cfg.email, m.recipient, campaignEmail(c, m.recipient, m.body, await campaignPrice(), m.id));
  } else if (m.channel === "email") {
    if (!cfg.email.enabled) throw new ChannelError("البريد موقوف من الإعدادات.");
    await mailSend(cfg.email, m.recipient, m.subject ?? "زائرون", m.body, { ...mailLook(m, link), file, from: m.fromEmail });
  } else if (m.channel === "webhook") {
    if (!cfg.webhook.enabled) throw new ChannelError("n8n موقوف من الإعدادات.");
    await hookSend({ ...cfg.webhook, url: m.recipient }, m.body);
  } else throw new ChannelError(`قناة غير معروفة: ${m.channel}`);
}

/** يرسل رسالة واحدة ويحدّث حالتها. يرجع رسالة الخطأ لو فشلت */
export async function sendOne(m: OutboxMessage, cfg?: Integrations): Promise<string | null> {
  // نحجز الرسالة قبل الإرسال: لو جزء ثاني من الخادم أخذها (المؤقت والإرسال الفوري) ما تتكرر
  const got = await db.outboxMessage.updateMany({
    where: { id: m.id, status: "pending", ...(m.manual ? {} : { nextAt: { lte: new Date() } }) },
    data: { nextAt: new Date(Date.now() + 10 * 60_000) },
  });
  if (!got.count) return null;
  try {
    await deliver(m, cfg ?? (await getIntegrations()));
    await db.outboxMessage.update({ where: { id: m.id }, data: { status: "sent", sentAt: new Date(), attempts: { increment: 1 }, error: null } });
    return null;
  } catch (e) {
    const err = e instanceof Error ? e.message : String(e);
    const tries = m.attempts + 1;
    const final = m.manual || tries >= MAX_TRIES;
    await db.outboxMessage.update({
      where: { id: m.id },
      data: { attempts: tries, error: err.slice(0, 500), status: final ? "failed" : "pending", nextAt: new Date(Date.now() + 2 ** tries * 60_000) },
    });
    return err;
  }
}

const WA_GAP_MS = 2500; // مهلة بين رسائل واتساب المتتالية (الإرسال الجماعي السريع يعرّض الرقم للحظر)
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let running = false;
export async function dispatchOutbox(limit = 25) {
  if (running) return;
  running = true;
  try {
    // دفعات متتالية حتى يفرغ الصندوق
    for (let round = 0; round < 40; round++) {
      const due = await db.outboxMessage.findMany({ where: { status: "pending", nextAt: { lte: new Date() } }, orderBy: { createdAt: "asc" }, take: limit });
      if (!due.length) return;
      const cfg = await getIntegrations();
      let lastWa = 0;
      for (const m of due) {
        if (m.channel === "whatsapp") {
          const wait = lastWa + WA_GAP_MS - Date.now();
          if (wait > 0) await sleep(wait);
          lastWa = Date.now();
        }
        await sendOne(m, cfg);
      }
    }
  } finally {
    running = false;
  }
}

/** إرسال يدوي من زر «إرسال» — ينتظر النتيجة */
export async function sendManual(opts: { requestId: string; channel: Channel; to: string; withVisa: boolean; actorName: string; accountId: string }) {
  const r = await db.visaRequest.findUnique({ where: { id: opts.requestId } });
  if (!r) throw new ChannelError("الطلب غير موجود.");
  const key = r.status === "approved" ? "issued" : "status";
  const msg = key === "issued" ? messageFor("issued", r) : {
    subject: `تحديث الطلب ${reqNo(r.number)}`,
    text: [`زائرون | تحديث الطلب`, "", `المتقدم: ${r.fullName}`, `رقم الجواز: ${r.passportNo}`, `رقم الطلب: ${reqNo(r.number)}`].join("\n"),
  };
  const m = await db.outboxMessage.create({
    data: { nextAt: new Date(Date.now() + 10 * 60_000), channel: opts.channel, recipient: opts.to, event: key, manual: true, actorName: opts.actorName, requestId: r.id, accountId: opts.accountId, subject: msg.subject, body: msg.text, attachVisa: opts.withVisa && r.status === "approved" },
  });
  return sendOne(m);
}

/** رسالة تأكيد لمن سجّل بيانات وكالته: استلمنا طلبك وحنتواصل معك */
export async function joinAck(email: string, name: string) {
  const cfg = await getIntegrations();
  if (!activeChannels(cfg).includes("email")) return;
  await db.outboxMessage.create({
    data: {
      channel: "email", recipient: email, event: "custom", subject: "استلمنا بيانات وكالتك — زائرون",
      body: [`أهلاً ${name}،`, "", "شكراً لتسجيل بيانات وكالتك في زائرون. فريقنا حيراجع البيانات ويتواصل معك قريباً للاتفاق على الأسعار وطريقة العمل.", "", "بعد الاتفاق بننشئ حسابك ويصلك رابط تفعيله على هذا البريد."].join("\n"),
    },
  });
  kickOutbox();
}
