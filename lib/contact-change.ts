import "server-only";
import { createHash, randomBytes, randomInt } from "crypto";
import { Prisma, type User } from "@prisma/client";
import { db } from "./db";
import { getIntegrations } from "./integrations";
import { mailSend, waSend, waState, type MailOpts } from "./channels";
import { RuleError } from "./requests";

/**
 * تغيير البريد: كلمة المرور، ثم رابط على البريد الحالي، ثم رابط على البريد الجديد.
 * تغيير الهاتف: كلمة المرور، ثم كود واتساب على الرقم الجديد. من غير كلمة مرور (Google) يسبق الكود رابط البريد،
 * ولو واتساب زائرون غير مربوط يكفي رابط البريد.
 * ما يتغير شي قبل التأكيد. الصف الواحد = رابط واحد، والمعرّف هو بصمة الرمز.
 */
const TTL = 60 * 60_000;
const MAX_PER_HOUR = 5;
const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");
const tokenHash = (t: string) => createHash("sha256").update(`contact:${t}:${process.env.SESSION_SECRET ?? ""}`).digest("hex");
const TAKEN = "البريد الجديد مستخدم في حساب آخر.";
const EXPIRED = "الرابط منتهي أو مستخدم من قبل. اطلب التغيير من جديد من «حسابي».";

async function mail(to: string, subject: string, text: string, opts: MailOpts) {
  const { email: cfg } = await getIntegrations();
  if (!cfg.enabled) throw new RuleError("إرسال البريد متوقف حالياً، فما بنقدر نأكد التغيير. جرّب لاحقاً أو تواصل معنا.");
  try {
    await mailSend(cfg, to, subject, text, { kicker: "أمان الحساب", tone: "warning", from: cfg.fromEmail, ...opts });
  } catch (e) {
    console.error("[contact-change]", e instanceof Error ? e.message : e);
    throw new RuleError("تعذّر إرسال رسالة التأكيد. جرّب مرة أخرى.");
  }
}

const open = (userId: string) => ({ userId, closedAt: null, expiresAt: { gt: new Date() } });
/** طلب تغيير ينتظر التأكيد، لعرضه في «حسابي» */
export async function pendingChanges(userId: string) {
  const rows = await db.contactChange.findMany({ where: open(userId), orderBy: { createdAt: "desc" } });
  return { link: rows.find((r) => r.step !== "phone") ?? null, phone: rows.find((r) => r.step === "phone") ?? null };
}
export const closeChanges = (userId: string, tx: Prisma.TransactionClient = db) => tx.contactChange.updateMany({ where: { userId, closedAt: null }, data: { closedAt: new Date() } });

export async function requestChange(u: User, want: { email: string | null; phone: string | null }) {
  if (want.email && (await db.user.findUnique({ where: { email: want.email } }))) throw new RuleError(TAKEN);
  if ((await db.contactChange.count({ where: { userId: u.id, step: "old", createdAt: { gt: new Date(Date.now() - 3600_000) } } })) >= MAX_PER_HOUR) throw new RuleError("طلبت التغيير مرات كتيرة. جرّب بعد ساعة.");
  const token = randomBytes(32).toString("base64url"), id = tokenHash(token);
  await db.contactChange.updateMany({ where: { userId: u.id, step: { not: "phone" }, closedAt: null }, data: { closedAt: new Date() } });
  await db.contactChange.create({ data: { id, userId: u.id, step: "old", ...want, fromEmail: u.email, expiresAt: new Date(Date.now() + TTL) } });
  try {
    await mail(u.email, "أكّد تغيير بيانات حسابك", `أهلاً ${u.name}،\nوصلنا طلب لتغيير بيانات حسابك في زائرون. ما بيتغير شي إلا لو وافقت من الزر أدناه.`, {
      facts: [...(want.email ? [["البريد الجديد", want.email] as [string, string]] : []), ...(want.phone ? [["الهاتف الجديد", want.phone] as [string, string]] : []), ["صلاحية الرابط", "ساعة واحدة، لمرة واحدة"]],
      button: { label: "راجع التغيير", url: `${BASE()}/confirm?token=${token}` },
      footnote: "لو ما طلبت التغيير، ما توافق عليه، وغيّر كلمة المرور لأن في زول داخل على حسابك.",
    });
  } catch (e) {
    await db.contactChange.deleteMany({ where: { id } }); // ما وصلت رسالة، فما يُحسب من الحد
    throw e;
  }
}

// ── كود الواتساب ──
const CODE_TTL = 10 * 60_000, TRIES = 5;
const codeHash = (id: string, code: string) => createHash("sha256").update(`code:${id}:${code}:${process.env.SESSION_SECRET ?? ""}`).digest("hex");

/** يرسل الكود للرقم الجديد. يرجع false لو واتساب زائرون غير مربوط */
export async function sendPhoneCode(u: User, phone: string): Promise<boolean> {
  const { whatsapp: cfg } = await getIntegrations();
  if (!cfg.enabled || !cfg.url || !cfg.apiKey || (await waState(cfg).catch(() => null))?.state !== "open") return false;
  const since = (ms: number) => ({ step: "phone", createdAt: { gt: new Date(Date.now() - ms) } });
  if (await db.contactChange.count({ where: { userId: u.id, ...since(60_000) } })) throw new RuleError("أرسلنا كود قبل شوية. انتظر دقيقة وجرّب.");
  // الحد بالمستخدم وبالرقم، عشان ما يُستعمل لإزعاج أرقام ناس
  if ((await db.contactChange.count({ where: { userId: u.id, ...since(3600_000) } })) >= MAX_PER_HOUR || (await db.contactChange.count({ where: { phone, ...since(3600_000) } })) >= MAX_PER_HOUR) throw new RuleError("طلبت الكود مرات كتيرة. جرّب بعد ساعة.");
  const id = tokenHash(randomBytes(32).toString("base64url")), code = String(randomInt(1_000_000)).padStart(6, "0");
  await db.contactChange.updateMany({ where: { userId: u.id, step: "phone", closedAt: null }, data: { closedAt: new Date() } });
  await db.contactChange.create({ data: { id, userId: u.id, step: "phone", phone, code: codeHash(id, code), fromEmail: u.email, expiresAt: new Date(Date.now() + CODE_TTL) } });
  try {
    await waSend(cfg, phone, `كود تأكيد رقمك في زائرون: *${code}*\n\nصالح 10 دقائق. ما تديه لأي زول، وفريقنا ما حيطلبه منك.`);
  } catch (e) {
    await db.contactChange.deleteMany({ where: { id } });
    const m = e instanceof Error ? e.message : String(e);
    if (/"exists":\s*false/.test(m)) throw new RuleError("الرقم دا ما عليه واتساب. راجعه أو اكتب رقم تاني.");
    console.error("[phone-code]", m);
    throw new RuleError("تعذّر إرسال الكود على واتساب. جرّب مرة أخرى.");
  }
  return true;
}

async function setPhone(tx: Prisma.TransactionClient, u: User & { account: { kind: string } | null }, phone: string) {
  await tx.user.update({ where: { id: u.id }, data: { phone } });
  // رقم الحساب هو رقم واتساب الإشعارات
  if (ownsAccount(u)) await tx.account.update({ where: { id: u.accountId! }, data: { phone } });
}

export async function confirmPhoneCode(u: User & { account: { kind: string } | null }, code: string) {
  const c = (await pendingChanges(u.id)).phone;
  if (!c?.phone) throw new RuleError("الكود انتهى. اطلب كود جديد.");
  const turn = await db.contactChange.updateMany({ where: { id: c.id, closedAt: null, attempts: { lt: TRIES } }, data: { attempts: { increment: 1 } } });
  if (!turn.count) throw new RuleError("جرّبت كود غلط مرات كتيرة. اطلب كود جديد.");
  if (codeHash(c.id, code) !== c.code) throw new RuleError("الكود غير صحيح. راجع رسالة الواتساب.");
  await db.$transaction(async (tx) => { await take(tx, c.id); await setPhone(tx, u, c.phone!); });
  await mail(u.email, "تغيّر رقم هاتفك", `أهلاً ${u.name}،\nتغيّر رقم الهاتف في حسابك في زائرون، وتحديثات طلباتك حتوصل عليه.`, {
    facts: [["الهاتف الجديد", c.phone]], footnote: "لو ما عملت التغيير دا، غيّر كلمة المرور وتواصل معنا فوراً.",
  }).catch((e) => console.error("[contact-change] notice:", e.message));
}

/** الطلب الصالح لهذا الرابط، أو null */
export async function findChange(token: string) {
  if (!token || token.length < 20) return null;
  const c = await db.contactChange.findUnique({ where: { id: tokenHash(token) }, include: { user: { include: { account: true } } } });
  if (!c || c.closedAt || c.expiresAt < new Date() || c.user.email !== c.fromEmail) return null;
  return c.user.active && (!c.user.account || c.user.account.active) ? c : null;
}
type Change = NonNullable<Awaited<ReturnType<typeof findChange>>>;

const takenOr = (e: unknown) => (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" ? new RuleError(TAKEN) : e);
/** يبدّل بريد الدخول، ويطلّع الحساب من كل الأجهزة */
async function setEmail(tx: Prisma.TransactionClient, u: User & { account: { kind: string } | null }, email: string) {
  // ربط Google القديم يتفك، عشان البريد القديم ما يفضل يفتح الحساب
  await tx.user.update({ where: { id: u.id }, data: { email, googleId: null } });
  if (ownsAccount(u)) {
    await tx.account.updateMany({ where: { id: u.accountId!, OR: [{ email: u.email }, { email: null }] }, data: { email } });
    await tx.account.updateMany({ where: { id: u.accountId!, notifyEmail: u.email }, data: { notifyEmail: email } });
  }
  await closeChanges(u.id, tx);
  await tx.passwordReset.deleteMany({ where: { userId: u.id } });
  await tx.session.deleteMany({ where: { userId: u.id } });
}
/** من الإدارة: لمن ضاع منه بريده القديم، بعد التأكد من هويته */
export async function adminSetEmail(u: User & { account: { kind: string } | null }, email: string) {
  if (await db.user.findUnique({ where: { email } })) throw new RuleError(TAKEN);
  await db.$transaction((tx) => setEmail(tx, u, email)).catch((e) => { throw takenOr(e); });
  await mail(u.email, "تغيّر بريد حسابك", `أهلاً ${u.name}،\nغيّرت إدارة زائرون بريد الدخول لحسابك بناءً على طلبك. البريد دا ما بيفتح الحساب بعد الآن.`, {
    footnote: "لو ما طلبت التغيير دا، رد على الرسالة أو تواصل معنا فوراً.",
  }).catch((e) => console.error("[contact-change] notice:", e.message));
}

const ownsAccount = (u: User & { account: { kind: string } | null }) => !!u.accountId && (u.isOwner || u.account?.kind === "PILGRIM");
async function take(tx: Prisma.TransactionClient, id: string) {
  const r = await tx.contactChange.updateMany({ where: { id, closedAt: null, expiresAt: { gt: new Date() } }, data: { closedAt: new Date() } });
  if (r.count !== 1) throw new RuleError(EXPIRED);
}

export async function cancelChange(token: string) {
  const c = await findChange(token);
  if (c) await closeChanges(c.userId);
}

/** يوافق على الخطوة الحالية. يرجع ما حصل: phone تغيّر الهاتف · code أُرسل كود للرقم الجديد · sent انتقل لتأكيد البريد الجديد · email تغيّر البريد */
export async function confirmChange(token: string): Promise<{ done: "phone" | "code" | "sent" | "email"; user: Change["user"]; email: string | null }> {
  const c = await findChange(token);
  if (!c) throw new RuleError(EXPIRED);
  const u = c.user;

  if (c.step === "old") {
    if (c.email && (await db.user.findUnique({ where: { email: c.email } }))) throw new RuleError(TAKEN);
    const coded = c.phone ? await sendPhoneCode(u, c.phone) : false;
    const next = randomBytes(32).toString("base64url");
    // الرسالة أولاً: لو فشل الإرسال يبقى الرابط الحالي صالحاً للمحاولة من جديد
    if (c.email) {
      await db.contactChange.create({ data: { id: tokenHash(next), userId: u.id, step: "new", email: c.email, fromEmail: c.fromEmail, expiresAt: new Date(Date.now() + TTL) } });
      try {
        await mail(c.email, "أكّد بريدك الجديد", `أهلاً ${u.name}،\nباقي خطوة واحدة: أكّد إن البريد دا حقك عشان يبقى بريد الدخول لحسابك في زائرون.`, {
          facts: [["البريد الجديد", c.email], ["صلاحية الرابط", "ساعة واحدة، لمرة واحدة"]],
          button: { label: "أكّد البريد الجديد", url: `${BASE()}/confirm?token=${next}` },
          footnote: "لو ما عندك حساب في زائرون، تجاهل الرسالة وما حيتغير شي.",
        });
      } catch (e) {
        await db.contactChange.deleteMany({ where: { id: tokenHash(next) } });
        throw e;
      }
    }
    await db.$transaction(async (tx) => {
      await take(tx, c.id);
      if (c.phone && !coded) await setPhone(tx, u, c.phone);
    });
    return { done: c.email ? "sent" : coded ? "code" : "phone", user: u, email: c.email };
  }

  const email = c.email!;
  try {
    await db.$transaction(async (tx) => {
      await take(tx, c.id);
      await setEmail(tx, u, email);
    });
  } catch (e) {
    throw takenOr(e);
  }
  await mail(c.fromEmail, "تغيّر بريد حسابك", `أهلاً ${u.name}،\nتغيّر بريد الدخول لحسابك في زائرون بعد تأكيدك. البريد دا ما بيفتح الحساب بعد الآن.`, {
    facts: [["البريد الجديد", email]], footnote: "لو ما عملت التغيير دا، رد على الرسالة أو تواصل معنا فوراً.",
  }).catch((e) => console.error("[contact-change] notice:", e.message));
  return { done: "email", user: u, email };
}
