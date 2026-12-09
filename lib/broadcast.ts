import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { waNumber } from "./channels";
import { activeChannels, getIntegrations } from "./integrations";
import { kickOutbox } from "./notify";
import { RuleError } from "./requests";

export const AUDIENCES = [
  { key: "agencies", label: "الوكلاء", hint: "كل حسابات الوكلاء" },
  { key: "pilgrims", label: "المعتمرون", hint: "العملاء الأفراد" },
  { key: "all", label: "الكل", hint: "الوكلاء والمعتمرون" },
  { key: "account", label: "حساب محدد", hint: "وكيل أو معتمر واحد" },
] as const;
export type Audience = (typeof AUDIENCES)[number]["key"];

export const BC_CHANNELS = [
  { key: "inapp", label: "داخل المنصة" },
  { key: "email", label: "البريد" },
  { key: "whatsapp", label: "واتساب" },
] as const;

export function audienceWhere(audience: Audience, accountId?: string | null): Prisma.AccountWhereInput {
  const base: Prisma.AccountWhereInput = { active: true };
  if (audience === "agencies") return { ...base, kind: "AGENCY" };
  if (audience === "pilgrims") return { ...base, kind: "PILGRIM" };
  if (audience === "account") return { ...base, id: accountId ?? "-", kind: { in: ["AGENCY", "PILGRIM"] } };
  return { ...base, kind: { in: ["AGENCY", "PILGRIM"] } };
}

/** {الاسم} أو {name} ← اسم الحساب */
const fill = (t: string, name: string) => t.replace(/\{\s*(?:الاسم|name)\s*\}/gi, name);

export async function sendBroadcast(input: {
  title: string; body: string; link?: string | null; audience: Audience; accountId?: string | null;
  channels: string[]; fromEmail?: string | null; actorName: string;
}) {
  const title = input.title.trim();
  const body = input.body.trim();
  if (!title) throw new RuleError("اكتب عنوان الإشعار.");
  if (!body) throw new RuleError("اكتب نص الإشعار.");
  if (input.audience === "account" && !input.accountId) throw new RuleError("اختر الحساب.");
  const cfg = await getIntegrations();
  const on = activeChannels(cfg);
  const channels = input.channels.filter((c) => c === "inapp" || on.includes(c as never));
  if (!channels.length) throw new RuleError("اختر طريقة إرسال واحدة على الأقل.");
  const link = input.link?.trim() || null;
  if (link && !/^(https?:\/\/|\/)/.test(link)) throw new RuleError("الرابط لازم يبدأ بـ https:// أو /");
  const fromEmail = input.fromEmail && cfg.email.senders.includes(input.fromEmail) ? input.fromEmail : null;

  const accounts = await db.account.findMany({
    where: audienceWhere(input.audience, input.accountId),
    select: { id: true, name: true, email: true, phone: true, notifyEmail: true, notifyWhatsapp: true, users: { where: { isOwner: true }, select: { email: true, phone: true }, take: 1 } },
  });
  if (!accounts.length) throw new RuleError("ما في حسابات مطابقة.");

  const absolute = link?.startsWith("/") ? `${(process.env.APP_PUBLIC_URL || "https://nuskak.com").replace(/\/+$/, "")}${link}` : link;
  const notes: Prisma.NotificationCreateManyInput[] = [];
  const out: Prisma.OutboxMessageCreateManyInput[] = [];
  let skipped = 0;

  const bc = await db.broadcast.create({
    data: { title, body, link, audience: input.audience, accountId: input.audience === "account" ? input.accountId : null, channels, fromEmail, actorName: input.actorName },
  });

  for (const a of accounts) {
    const t = fill(title, a.name);
    const b = fill(body, a.name);
    if (channels.includes("inapp")) notes.push({ accountId: a.id, title: t, body: b, link: link?.startsWith("/") ? link : null });
    if (channels.includes("email")) {
      const to = a.notifyEmail || a.email || a.users[0]?.email;
      if (to) out.push({ channel: "email", recipient: to, subject: t, body: b, event: "custom", manual: false, actorName: input.actorName, accountId: a.id, broadcastId: bc.id, fromEmail });
      else skipped++;
    }
    if (channels.includes("whatsapp")) {
      const to = waNumber(a.notifyWhatsapp || a.phone || a.users[0]?.phone);
      if (to) out.push({ channel: "whatsapp", recipient: to, body: `*${t}*\n\n${b}${absolute ? `\n\n${absolute}` : ""}`, event: "custom", manual: false, actorName: input.actorName, accountId: a.id, broadcastId: bc.id });
      else skipped++;
    }
  }
  if (notes.length) await db.notification.createMany({ data: notes });
  if (out.length) await db.outboxMessage.createMany({ data: out });
  await db.broadcast.update({ where: { id: bc.id }, data: { recipients: accounts.length, skipped } });
  if (out.length) kickOutbox(300);
  return { accounts: accounts.length, messages: out.length, skipped };
}
