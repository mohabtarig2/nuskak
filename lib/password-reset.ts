import "server-only";
import { createHash, randomBytes } from "crypto";
import { db } from "./db";
import { getIntegrations } from "./integrations";
import { mailSend } from "./channels";

const TTL_MIN = 60;
const MAX_PER_HOUR = 3;

const tokenHash = (t: string) => createHash("sha256").update(`reset:${t}:${process.env.SESSION_SECRET ?? ""}`).digest("hex");
const BASE = () => (process.env.APP_PUBLIC_URL || "https://nuskak.com").replace(/\/+$/, "");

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
  `أهلاً ${name}،\nوصلنا طلب لتعيين كلمة مرور جديدة لحسابك في نُسُكَك. اضغط الزر أدناه واختر كلمة مرور جديدة.`;

/** يرجع الرابط الصالح (لم يُستخدم ولم ينتهِ) أو null */
export async function findValidReset(token: string) {
  if (!token || token.length < 20) return null;
  const r = await db.passwordReset.findUnique({ where: { id: tokenHash(token) }, include: { user: { include: { account: true } } } });
  if (!r || r.usedAt || r.expiresAt < new Date()) return null;
  if (!r.user.active || (r.user.account && !r.user.account.active)) return null;
  return r;
}

/** يعيّن كلمة المرور، يبطل كل روابط الاستعادة، ويُخرج كل الجلسات المفتوحة */
export async function consumeReset(id: string, userId: string, passwordHash: string) {
  await db.$transaction(async (tx) => {
    const used = await tx.passwordReset.updateMany({ where: { id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (used.count !== 1) throw new Error("expired");
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.passwordReset.deleteMany({ where: { userId, id: { not: id } } });
    await tx.session.deleteMany({ where: { userId } });
  });
}
