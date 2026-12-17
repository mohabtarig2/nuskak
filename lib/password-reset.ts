import "server-only";
import { createHash, randomBytes } from "crypto";
import { db } from "./db";
import { getIntegrations } from "./integrations";
import { mailSend } from "./channels";
import type { MailContent } from "./email-template";

const TTL_MIN = 60;
const MAX_PER_HOUR = 3;

const tokenHash = (t: string) => createHash("sha256").update(`reset:${t}:${process.env.SESSION_SECRET ?? ""}`).digest("hex");
const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");

/**
 * يرسل رابط الاستعادة لو البريد لحساب فعّال. لا يكشف أبداً هل البريد مسجّل:
 * المتصل يعرض نفس الرسالة في كل الحالات، والإرسال يتم في الخلفية.
 */
export async function requestPasswordReset(emailRaw: string) {
  const email = emailRaw.trim().toLowerCase();
  if (!email) return;
  const u = await db.user.findUnique({ where: { email }, include: { account: true } });
  if (!u || !u.active || (u.account && !u.account.active)) return;

  const recent = await db.passwordReset.count({ where: { userId: u.id, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
  if (recent >= MAX_PER_HOUR) return;

  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({ data: { id: tokenHash(token), userId: u.id, expiresAt: new Date(Date.now() + TTL_MIN * 60_000) } });

  const link = `${BASE()}/reset?token=${token}`;
  void (async () => {
    const { email: cfg } = await getIntegrations();
    if (!cfg.enabled) throw new Error("البريد غير مفعّل في الإعدادات المتقدمة");
    await mailSend(cfg, u.email, "استعادة كلمة المرور", resetText(u.name), {
      kicker: "أمان الحساب", tone: "warning", from: cfg.fromEmail,
      facts: [["الحساب", u.email], ["صلاحية الرابط", "ساعة واحدة، لمرة واحدة"]],
      button: { label: "عيّن كلمة مرور جديدة", url: link },
      footnote: "لو ما طلبت تغيير كلمة المرور، تجاهل الرسالة — حسابك آمن وما حيتغير شيء.",
    });
  })().catch((e) => console.error("[password-reset] send failed:", e instanceof Error ? e.message : e));
}

export const resetText = (name: string) =>
  `أهلاً ${name}،\nوصلنا طلب لتعيين كلمة مرور جديدة لحسابك في زائرون. اضغط الزر أدناه واختر كلمة مرور جديدة.`;

/** يرجع الرابط الصالح (لم يُستخدم ولم ينتهِ) أو null */
export async function findValidReset(token: string) {
  if (!token || token.length < 20) return null;
  const r = await db.passwordReset.findUnique({ where: { id: tokenHash(token) }, include: { user: { include: { account: true } } } });
  if (!r || r.usedAt || r.expiresAt < new Date()) return null;
  if (!r.user.active || (r.user.account && !r.user.account.active)) return null;
  return r;
}

/** فتح رابط (للتتبع): يرجع حالة الرابط حتى لو منتهي أو مستخدم */
export async function peekReset(token: string) {
  if (!token || token.length < 20) return null;
  return db.passwordReset.findUnique({ where: { id: tokenHash(token) } });
}

/** يعيّن كلمة المرور، يبطل كل روابط الاستعادة، ويُخرج كل الجلسات المفتوحة */
export async function consumeReset(id: string, userId: string, passwordHash: string) {
  await db.$transaction(async (tx) => {
    const used = await tx.passwordReset.updateMany({ where: { id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw new Error("expired");
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.passwordReset.deleteMany({ where: { userId, id: { not: id } } });
    await tx.session.deleteMany({ where: { userId } });
    await tx.contactChange.updateMany({ where: { userId, closedAt: null }, data: { closedAt: new Date() } });
  });
}

// ─── بريد الترحيب وتفعيل الحساب ─────────────────────

const DAY_MIN = 24 * 60;
export type AccessKind = "welcome" | "reset";
export type AccessResult = { status: "sent" } | { status: "off" } | { status: "failed"; error: string };

const KIND_LABEL: Record<string, string> = { AGENCY: "وكالة", PILGRIM: "معتمر", SUPPLIER: "مورّد" };
const INTRO: Record<string, string> = {
  SUPPLIER: "أهلاً بك شريكاً مورّداً في زائرون. من حسابك تستلم طلبات التأشيرات المُسندة لك، وتسجّل دخولها في نظام العمرة، وترفع التأشيرات الصادرة.",
  AGENCY: "أهلاً بك في زائرون. من حسابك تقدّم طلبات تأشيرات العمرة لعملائك وتتابعها حتى تستلم التأشيرة، وتدير رصيدك وموظفيك.",
  PILGRIM: "أهلاً بك في زائرون. من حسابك تقدّم طلبات تأشيرة العمرة لك ولأسرتك وتتابعها حتى تنزّل التأشيرة.",
  STAFF: "أُضيف لك حساب موظف في زائرون. صلاحياتك يحددها صاحب الحساب.",
  ADMIN: "أُضيف لك حساب مشرف في لوحة إدارة زائرون.",
};

type AccessUser = { name: string; email: string; role: string; isOwner: boolean; account: { name: string; kind: string } | null };

/** محتوى بريد الترحيب أو إعادة التعيين (يُستخدم للإرسال وللمعاينة) */
export function accessContent(u: AccessUser, kind: AccessKind, link: string, by: string | null | undefined, senders: string[], fallbackFrom: string): MailContent {
  const role = u.role === "ADMIN" ? "ADMIN" : u.account && !u.isOwner ? "STAFF" : u.account?.kind ?? "PILGRIM";
  const facts: [string, string][] = [["البريد (اسم الدخول)", u.email]];
  if (u.account) facts.push(["الحساب", `${u.account.name} — ${KIND_LABEL[u.account.kind] ?? ""}`]);
  if (role === "STAFF" && by) facts.push(["أضافك", by]);
  facts.push(["صلاحية الرابط", kind === "welcome" ? "7 أيام، لمرة واحدة" : "24 ساعة، لمرة واحدة"]);

  const box = senders.find((s) => s.startsWith("partners@"));
  const partners = u.account && u.account.kind !== "PILGRIM" && u.isOwner && box;
  const text = kind === "welcome"
    ? `أهلاً ${u.name}،\n${INTRO[role]}\nاضغط الزر أدناه لتفعيل حسابك واختيار كلمة المرور الخاصة بك، ثم ادخل بالبريد وكلمة المرور.`
    : `أهلاً ${u.name}،\nأعادت إدارة زائرون تعيين كلمة المرور لحسابك. اضغط الزر أدناه واختر كلمة مرور جديدة.`;
  return {
    subject: kind === "welcome" ? "مرحباً بك في زائرون — فعّل حسابك" : "تعيين كلمة مرور جديدة", text,
    kicker: kind === "welcome" ? "حساب جديد" : "أمان الحساب",
    tone: kind === "welcome" ? "success" : "warning",
    from: partners && box ? box : fallbackFrom,
    facts,
    button: { label: kind === "welcome" ? "فعّل حسابك وعيّن كلمة المرور" : "عيّن كلمة مرور جديدة", url: link },
    secondary: { label: "صفحة الدخول", url: `${BASE()}/login` },
    footnote: kind === "welcome"
      ? "وصلتك هذه الرسالة لأن إدارة زائرون أنشأت لك حساباً. لو تعتقد أنها وصلتك بالخطأ، تجاهلها أو راسل الدعم."
      : "لو ما طلبت هذا التغيير، راسل الدعم فوراً.",
  };
}

/**
 * يرسل للمستخدم بريد ترحيب فيه رابط تفعيل الحساب وتعيين كلمة المرور (7 أيام)،
 * أو رابط تعيين كلمة مرور جديدة بعد إعادة التعيين من الإدارة (24 ساعة).
 * لا يرسل كلمة المرور نفسها بالبريد.
 */
export async function sendAccessEmail(userId: string, kind: AccessKind, by?: string | null): Promise<AccessResult> {
  const { email: cfg } = await getIntegrations();
  if (!cfg.enabled || !cfg.host || !cfg.pass) return { status: "off" };
  const u = await db.user.findUnique({ where: { id: userId }, include: { account: true } });
  if (!u) return { status: "failed", error: "المستخدم غير موجود" };

  const ttl = kind === "welcome" ? 7 * DAY_MIN : DAY_MIN;
  const token = randomBytes(32).toString("base64url");
  await db.passwordReset.create({ data: { id: tokenHash(token), userId: u.id, expiresAt: new Date(Date.now() + ttl * 60_000) } });
  const link = `${BASE()}/reset?token=${token}${kind === "welcome" ? "&welcome=1" : ""}`;

  const m = accessContent(u, kind, link, by, cfg.senders, cfg.fromEmail);
  try {
    const { subject, text, ...opts } = m;
    await mailSend(cfg, u.email, subject, text, opts);
    return { status: "sent" };
  } catch (e) {
    return { status: "failed", error: e instanceof Error ? e.message : String(e) };
  }
}

/** رسالة للإدارة بعد إنشاء حساب أو إعادة تعيين كلمة مرور */
export function accessNote(r: AccessResult, email: string, pw: string, kind: AccessKind = "welcome") {
  const what = kind === "welcome" ? "بريد الترحيب وتفعيل الحساب" : "رابط تعيين كلمة المرور";
  if (r.status === "sent") return `أُرسل ${what} إلى ${email}. احتياطياً، كلمة المرور المؤقتة: ${pw}`;
  if (r.status === "off") return `البريد غير مفعّل في الإعدادات المتقدمة، فما أُرسل شيء. بيانات الدخول: ${email} — ${pw} (أرسلها له، لن تظهر مرة أخرى)`;
  return `تعذّر إرسال البريد (${r.error.slice(0, 120)}). بيانات الدخول: ${email} — ${pw} (أرسلها له، لن تظهر مرة أخرى)`;
}
