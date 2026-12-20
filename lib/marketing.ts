import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import type { Campaign, Prisma } from "@prisma/client";
import { db } from "./db";
import { waNumber } from "./channels";
import { activeChannels, getIntegrations } from "./integrations";
import { kickOutbox } from "./notify";
import { RuleError } from "./requests";
import { cleanBlocks, fillName, renderCampaignHtml, renderCampaignText } from "./campaign-email";
import { landingPrice } from "./landing-store";

/** سعر المعتمر الساري (من صفحة الأسعار) لـ {السعر} في الحملات */
export const campaignPrice = () => landingPrice().catch(() => null);

export const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");

/** حدود الإرسال: البريد والواتساب ما يتحملوا آلاف الرسائل مرة واحدة (السبام والحظر) */
export const PACE = {
  emailGapSec: 4, // رسالة كل 4 ثواني ≈ 900 في الساعة
  emailPerDay: 900, // خطة Hostinger Business Starter حدها 1000 في اليوم: نخلي مكان لإيميلات الطلبات
  waGapSec: 12, // واتساب أبطأ عشان الرقم ما يتحظر
  waPerDay: 400,
};

// ─── التوقيع: روابط إلغاء الاشتراك والتتبع ما تتزوّر ───
const sign = (s: string) => createHmac("sha256", `mkt:${process.env.SESSION_SECRET ?? ""}`).update(s).digest("base64url").slice(0, 22);
export const checkSig = (s: string, sig: string) => {
  const a = Buffer.from(sign(s)), b = Buffer.from(sig || "");
  return a.length === b.length && timingSafeEqual(a, b);
};
export const normContact = (c: string) => (c.includes("@") ? c.trim().toLowerCase() : waNumber(c) ?? c.replace(/\D/g, ""));

export function unsubscribeUrl(contact: string) {
  const c = Buffer.from(normContact(contact)).toString("base64url");
  return `${BASE()}/unsubscribe?c=${c}&s=${sign(c)}`;
}
export function readUnsubscribe(c: string, s: string) {
  if (!c || !checkSig(c, s)) return null;
  try { return Buffer.from(c, "base64url").toString("utf8"); } catch { return null; }
}
const clickUrl = (id: string, url: string) => `${BASE()}/api/m/c/${id}?u=${encodeURIComponent(url)}&s=${sign(id + url)}`;

// ─── الجمهور ───
export type Person = { name: string; email: string | null; phone: string | null; accountId: string | null };

export const AUDIENCE_HINT = {
  contest: "المشاركين في المسابقات الوافقوا على العروض (كل رقم وإيميل مرة واحدة)",
  pilgrims: "حسابات المعتمرين في المنصة: إشعار داخل المنصة بس",
};

const first = (s: string) => s.trim().split(/\s+/)[0] ?? "";

export async function audiencePeople(audience: string): Promise<Person[]> {
  if (audience === "pilgrims") {
    const accs = await db.account.findMany({ where: { active: true, kind: "PILGRIM" }, select: { id: true, name: true } });
    return accs.map((a) => ({ name: first(a.name), email: null, phone: null, accountId: a.id }));
  }
  if (audience !== "contest" && !audience.startsWith("contest:")) throw new RuleError("اختر الجمهور.");
  const contestId = audience.startsWith("contest:") ? audience.slice(8) : undefined;
  const rows = await db.contestEntry.findMany({
    where: { marketing: true, ...(contestId ? { contestId } : {}) },
    orderBy: { createdAt: "desc" },
    select: { first: true, email: true, phone: true, userId: true },
  });
  const users = await db.user.findMany({ where: { id: { in: rows.map((r) => r.userId).filter((x): x is string => !!x) } }, select: { id: true, accountId: true } });
  const accOf = new Map(users.map((u) => [u.id, u.accountId]));
  const opted = new Set((await db.marketingOptOut.findMany({ select: { contact: true } })).map((o) => o.contact));
  const seenP = new Set<string>(), seenE = new Set<string>(), seenA = new Set<string>();
  const out: Person[] = [];
  for (const r of rows) {
    const phone = waNumber(r.phone);
    const email = r.email ? r.email.trim().toLowerCase() : null;
    const p: Person = {
      name: r.first,
      phone: phone && !seenP.has(phone) && !opted.has(phone) ? phone : null,
      email: email && !seenE.has(email) && !opted.has(email) ? email : null,
      accountId: r.userId ? accOf.get(r.userId) ?? null : null,
    };
    if (p.accountId && seenA.has(p.accountId)) p.accountId = null;
    if (!p.phone && !p.email && !p.accountId) continue;
    if (p.phone) seenP.add(p.phone);
    if (p.email) seenE.add(p.email);
    if (p.accountId) seenA.add(p.accountId);
    out.push(p);
  }
  return out;
}

export async function audienceCounts(audience: string) {
  const ppl = await audiencePeople(audience);
  return { people: ppl.length, email: ppl.filter((p) => p.email).length, whatsapp: ppl.filter((p) => p.phone).length, inapp: ppl.filter((p) => p.accountId).length };
}

// ─── المحتوى ───
const absLink = (l: string) => (!l ? BASE() : l.startsWith("/") ? BASE() + l : l);

export function waMessage(c: Pick<Campaign, "waText" | "link">, name: string, phone: string, price: string | null) {
  return `${fillName(c.waText.trim(), name, price)}${c.link ? `\n${absLink(c.link)}` : ""}\n\n_ما عايز رسائل تانية؟ ${unsubscribeUrl(phone)}_`;
}

/** الإيميل جاهز لمستلم واحد (التتبع شغال لو في رقم رسالة) */
export function campaignEmail(c: Pick<Campaign, "subject" | "preheader" | "blocks">, to: string, name: string, price: string | null, outboxId?: string) {
  const base = BASE();
  const unsubscribe = unsubscribeUrl(to);
  const blocks = cleanBlocks(c.blocks);
  const html = renderCampaignHtml({ subject: c.subject, preheader: c.preheader, blocks }, {
    base, name, unsubscribe, price,
    pixel: outboxId ? `${base}/api/m/o/${outboxId}` : undefined,
    wrap: outboxId ? (u) => clickUrl(outboxId, u) : undefined,
  });
  return { subject: fillName(c.subject, name, price), html, text: renderCampaignText({ blocks }, { base, name, unsubscribe, price }), unsubscribe };
}

export function checkReady(c: Campaign, channels: string[]) {
  if (!channels.length) throw new RuleError("اختر قناة واحدة على الأقل.");
  if (channels.includes("email") && (!c.subject.trim() || !cleanBlocks(c.blocks).length)) throw new RuleError("الإيميل محتاج عنوان ومحتوى.");
  if (channels.includes("whatsapp") && !c.waText.trim()) throw new RuleError("اكتب نص رسالة الواتساب.");
  if (channels.includes("inapp") && !c.appTitle.trim()) throw new RuleError("اكتب عنوان إشعار المنصة.");
  if (c.link && !/^(https?:\/\/|\/)/.test(c.link)) throw new RuleError("الرابط لازم يبدأ بـ https:// أو /");
}

/** الإرسال: إشعارات المنصة فوراً، والإيميل والواتساب في الطابور بالتدريج حسب PACE */
export async function sendCampaign(id: string, actorName: string) {
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) throw new RuleError("الحملة ما موجودة.");
  if (c.status !== "draft") throw new RuleError("الحملة دي اترسلت قبل كدا. انسخها لو عايز ترسلها تاني.");
  // القناة الموقوفة من الإعدادات بتتشال، والمعتمرين (ما وافقوا على عروض) بيوصلهم إشعار المنصة بس
  const on = activeChannels(await getIntegrations());
  const channels = c.channels.filter((ch) => ch === "inapp" || (on.includes(ch as never) && c.audience !== "pilgrims"));
  checkReady(c, channels);

  // نقفل الحملة قبل الإرسال عشان ضغطتين ما يرسلوا مرتين
  const lock = await db.campaign.updateMany({ where: { id, status: "draft" }, data: { status: "sending" } });
  if (!lock.count) throw new RuleError("الحملة بتترسل هسي.");
  try {
    const people = await audiencePeople(c.audience);
    const price = await campaignPrice();
    const now = Date.now();
    const notes: Prisma.NotificationCreateManyInput[] = [];
    const out: Prisma.OutboxMessageCreateManyInput[] = [];
    let ei = 0, wi = 0;
    const at = (i: number, gap: number, perDay: number) => new Date(now + i * gap * 1000 + Math.floor(i / perDay) * 86_400_000);
    const link = c.link.startsWith("/") ? c.link : null;
    for (const p of people) {
      if (channels.includes("inapp") && p.accountId) notes.push({ accountId: p.accountId, kind: "announcement", title: fillName(c.appTitle, p.name, price).slice(0, 120), body: fillName(c.appBody, p.name, price).slice(0, 2000) || null, link });
      if (channels.includes("email") && p.email) out.push({ channel: "email", recipient: p.email, subject: fillName(c.subject, p.name, price).slice(0, 200), body: p.name, event: "campaign", campaignId: id, actorName, nextAt: at(ei++, PACE.emailGapSec, PACE.emailPerDay) });
      if (channels.includes("whatsapp") && p.phone) out.push({ channel: "whatsapp", recipient: p.phone, body: waMessage(c, p.name, p.phone, price), event: "campaign", campaignId: id, actorName, nextAt: at(wi++, PACE.waGapSec, PACE.waPerDay) });
    }
    for (let i = 0; i < notes.length; i += 1000) await db.notification.createMany({ data: notes.slice(i, i + 1000) });
    for (let i = 0; i < out.length; i += 1000) await db.outboxMessage.createMany({ data: out.slice(i, i + 1000) });
    await db.campaign.update({ where: { id }, data: { status: "sent", channels, recipients: people.length, inapp: notes.length, actorName, sentAt: new Date() } });
    if (out.length) kickOutbox(300);
    const lastE = ei ? at(ei - 1, PACE.emailGapSec, PACE.emailPerDay) : null;
    const lastW = wi ? at(wi - 1, PACE.waGapSec, PACE.waPerDay) : null;
    const end = [lastE, lastW].filter(Boolean).sort((a, b) => +b! - +a!)[0] ?? null;
    return { people: people.length, inapp: notes.length, email: ei, whatsapp: wi, end };
  } catch (e) {
    await db.campaign.update({ where: { id }, data: { status: "draft" } });
    throw e;
  }
}

export async function campaignStats(id: string) {
  const rows = await db.outboxMessage.groupBy({ by: ["channel", "status"], where: { campaignId: id }, _count: true });
  const opened = await db.outboxMessage.count({ where: { campaignId: id, openedAt: { not: null } } });
  const clicked = await db.outboxMessage.count({ where: { campaignId: id, clickedAt: { not: null } } });
  const s = { email: { sent: 0, pending: 0, failed: 0 }, whatsapp: { sent: 0, pending: 0, failed: 0 }, opened, clicked };
  for (const r of rows) {
    const ch = r.channel === "email" ? s.email : r.channel === "whatsapp" ? s.whatsapp : null;
    if (ch && (r.status === "sent" || r.status === "pending" || r.status === "failed")) ch[r.status] += r._count;
  }
  return s;
}
