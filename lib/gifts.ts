import "server-only";
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { Prisma, type GiftStatus, type RequestStatus } from "@prisma/client";
import { db } from "./db";
import { addEntry, balanceOf, lockAccount } from "./wallet";
import { resolveSalePrice } from "./pricing";
import { getSettings } from "./settings";
import { notifyAccount, notifyAdmin } from "./notify";
import { RuleError } from "./requests";

/**
 * إهداء العمرة: المُهدي يدفع من محفظته، والمُهدى له يقدّم مستنداته من رابط خاص.
 * لشخص واحد بالاسم، ولا يُحوَّل ولا يُسترد. السعر = سعر المعتمر لحظة الإنشاء.
 */

export const giftNo = (n: number) => `GFT-${n}`;
export const GIFT_TERMS = "الإهداء لشخص واحد، وما بيتحول لغيره، وما بيُسترد بعد الدفع.";
export const GIFT_STATUS: Record<GiftStatus, { label: string; tone: string }> = {
  AWAITING: { label: "بانتظار الرصيد", tone: "warning" },
  READY: { label: "جاهز للإرسال", tone: "info" },
  CLAIMED: { label: "استلمه صاحبه", tone: "info" },
  USED: { label: "قُدِّم الطلب", tone: "success" },
  CANCELLED: { label: "ملغي قبل الدفع", tone: "neutral" },
};
/** المُهدي يرى مرحلة عامة فقط، بدون أي بيانات من الطلب */
export function giftStage(status: GiftStatus, request?: RequestStatus | null) {
  if (status === "USED" && request === "approved") return { label: "صدرت التأشيرة", tone: "success" };
  return GIFT_STATUS[status];
}

export async function giftPrices() {
  const rows = await Promise.all(["SAR", "AED"].map(async (currency) => ({ currency, amount: (await resolveSalePrice({ id: "", kind: "PILGRIM" }, "SD", currency))?.amount ?? null })));
  return rows.filter((r): r is { currency: string; amount: number } => r.amount !== null);
}

// ── مطابقة الاسم ──
const tokens = (s: string) => s.toUpperCase().replace(/[^A-Z\s]/g, " ").split(/\s+/).filter(Boolean).sort();
/** نفس الاسم بأي ترتيب، أو اسم الإهداء (3 كلمات فأكثر) موجود كله في الجواز */
export function sameName(gift: string, passport: string) {
  const g = tokens(gift), left = tokens(passport);
  if (!g.length) return false;
  if (g.join(" ") === left.join(" ")) return true;
  if (g.length < 3) return false;
  return g.every((t) => { const i = left.indexOf(t); if (i < 0) return false; left.splice(i, 1); return true; });
}
export const giftNameOk = (g: { recipientName: string; approvedName: string | null }, fullName: string) => g.approvedName === fullName || sameName(g.recipientName, fullName);

// ── الشراء ──
type NewGift = { recipientName: string; greetName: string; fromName: string; message: string; currency: string };

export async function createGift(accountId: string, v: NewGift) {
  if (!(await getSettings()).giftsOn) throw new RuleError("إهداء العمرة غير متاح حالياً.");
  if (!/^[A-Z' -]+$/.test(v.recipientName) || tokens(v.recipientName).length < 2) throw new RuleError("اكتب اسم المُهدى له بالإنجليزي كما في الجواز، كلمتين على الأقل.");
  if (!v.greetName || !v.fromName) throw new RuleError("اكتب الاسم على البطاقة واسمك.");
  const price = (await giftPrices()).find((p) => p.currency === v.currency);
  if (!price) throw new RuleError("لا يوجد سعر بهذه العملة حالياً. اختر عملة أخرى.");
  if ((await db.gift.count({ where: { buyerId: accountId, status: "AWAITING" } })) >= 5) throw new RuleError("عندك 5 إهداءات بانتظار الرصيد. ادفعها أو ألغِها أولاً.");
  const g = await db.gift.create({ data: { ...v, message: v.message || null, buyerId: accountId, amount: price.amount, code: randomBytes(12).toString("base64url") } });
  await settleGifts(accountId);
  return db.gift.findUniqueOrThrow({ where: { id: g.id } });
}

/** يخصم الإهداءات المنتظرة بالأقدم أولاً لما يكفي الرصيد (بعد الإنشاء وبعد كل شحن) */
export async function settleGifts(accountId: string) {
  const list = await db.gift.findMany({ where: { buyerId: accountId, status: "AWAITING" }, orderBy: { createdAt: "asc" }, include: { buyer: { select: { name: true } } } });
  for (const g of list) {
    const paid = await db.$transaction(async (tx) => {
      await lockAccount(tx, accountId);
      if ((await balanceOf(tx, accountId, g.currency)) < Number(g.amount)) return false;
      const got = await tx.gift.updateMany({ where: { id: g.id, status: "AWAITING" }, data: { status: "READY", paidAt: new Date() } });
      if (!got.count) return false; // أُلغي أو خُصم في نفس اللحظة
      await addEntry(tx, { accountId, currency: g.currency, amount: new Prisma.Decimal(g.amount).neg(), type: "CHARGE", actorName: g.buyer.name, note: `إهداء عمرة ${giftNo(g.number)}` });
      return true;
    });
    if (!paid) continue;
    await db.notification.create({ data: { accountId, title: "الإهداء جاهز للإرسال", body: `${g.greetName} — ${giftNo(g.number)}`, link: `/portal/gifts/${g.id}` } });
    await notifyAdmin("gift_paid", `إهداء عمرة جديد ${giftNo(g.number)}`, [`المُهدي: ${g.buyer.name}`, `المُهدى له: ${g.recipientName}`, `المبلغ: ${Number(g.amount)} ${g.currency}`], "/admin/gifts").catch((e) => console.error("[gift-notify]", e));
  }
}

/** المتبقي لشحن هدية منتظرة: سعرها وسعر الأقدم منها، ناقص الرصيد والإشعارات التي تنتظر الاعتماد */
export async function giftNeed(g: { buyerId: string; currency: string; createdAt: Date }) {
  const [due, pend, has] = await Promise.all([
    db.gift.aggregate({ where: { buyerId: g.buyerId, currency: g.currency, status: "AWAITING", createdAt: { lte: g.createdAt } }, _sum: { amount: true } }),
    db.topUp.aggregate({ where: { accountId: g.buyerId, currency: g.currency, status: "PENDING" }, _sum: { amount: true } }),
    balanceOf(db, g.buyerId, g.currency),
  ]);
  const pending = Number(pend._sum.amount ?? 0);
  return { pending, need: Math.max(0, Math.round((Number(due._sum.amount ?? 0) - has - pending) * 100) / 100) };
}

/** قبل الدفع فقط */
export async function cancelUnpaidGift(id: string, accountId: string) {
  const r = await db.gift.updateMany({ where: { id, buyerId: accountId, status: "AWAITING" }, data: { status: "CANCELLED" } });
  if (!r.count) throw new RuleError("الإهداء مدفوع، وما بيُلغى بعد الدفع.");
}

// ── الاستلام ──
export async function claimGift(code: string, account: { id: string; kind: string }) {
  if (account.kind !== "PILGRIM") throw new RuleError("الهدية تُستلم بحساب معتمر.");
  const g = await db.gift.findUnique({ where: { code } });
  if (!g) throw new RuleError("رابط الهدية غير صحيح.");
  if (g.claimedById === account.id) return g;
  const r = await db.gift.updateMany({ where: { id: g.id, status: "READY" }, data: { status: "CLAIMED", claimedById: account.id, claimedAt: new Date() } });
  if (!r.count) throw new RuleError("الهدية استُلمت من حساب آخر. ادخل بنفس الحساب.");
  if (g.buyerId !== account.id) await db.notification.create({ data: { accountId: g.buyerId, title: "استُلمت هديتك", body: `${g.greetName} — ${giftNo(g.number)}`, link: `/portal/gifts/${g.id}` } });
  return g;
}

/** الهدايا المستلمة في الحساب ولم يُقدَّم طلبها بعد، مع رابط التقديم (أو مسودتها) */
export async function openGifts(accountId: string) {
  const rows = await db.gift.findMany({ where: { claimedById: accountId, status: "CLAIMED" }, orderBy: { claimedAt: "asc" }, include: { requests: { where: { status: "draft", accountId }, select: { id: true }, take: 1 } } });
  return rows.map((g) => ({ ...g, href: g.requests[0] ? `/portal/requests/${g.requests[0].id}` : `/portal/new?gift=${g.id}` }));
}

/** بعد صدور تأشيرة طلب من إهداء: يبلّغ المُهدي (بدون بيانات الطلب) */
export async function tellBuyer(giftId: string) {
  const g = await db.gift.findUnique({ where: { id: giftId } });
  if (g && g.buyerId !== g.claimedById) await notifyAccount(g.buyerId, "gift_issued", "صدرت تأشيرة هديتك", [`إلى: ${g.greetName}`, `رقم الإهداء: ${giftNo(g.number)}`], `/portal/gifts/${g.id}`);
}

// ── بطاقة كتبها الزائر قبل الدخول: تُحفظ في متصفحه ساعتين وتُعبّأ في نموذج الإهداء ──
const DRAFT = "zr_gift_draft";
export const NEW_GIFT = "/portal/gifts/new";
export type GiftDraft = { greetName: string; fromName: string; message: string };
export async function saveGiftDraft(d: GiftDraft) {
  if (!d.greetName || !d.fromName) throw new RuleError("اكتب الاسم على البطاقة واسمك.");
  (await cookies()).set(DRAFT, Buffer.from(JSON.stringify(d)).toString("base64url"), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 7200, path: "/" });
}
export async function dropGiftDraft() {
  (await cookies()).delete(DRAFT);
}
export async function giftDraft(): Promise<GiftDraft | null> {
  const raw = (await cookies()).get(DRAFT)?.value;
  if (!raw) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Record<string, unknown>;
    const s = (k: string, max: number) => (typeof v[k] === "string" ? (v[k] as string).slice(0, max) : "");
    const d = { greetName: s("greetName", 40), fromName: s("fromName", 40), message: s("message", 300) };
    return d.greetName && d.fromName ? d : null;
  } catch {
    return null;
  }
}
/** بعد الدخول: يرجع المعتمر لبطاقته لو كتبها قبل شوية */
export const draftPath = async () => ((await giftDraft()) && (await getSettings()).giftsOn ? NEW_GIFT : null);

// ── كوكي الهدية: تحفظ الرابط حتى يكمل الزائر الدخول أو التسجيل ──
const COOKIE = "zr_gift";
export const isGiftCode = (c: string) => /^[\w-]{16}$/.test(c);
export async function rememberGift(code: string) {
  if (isGiftCode(code)) (await cookies()).set(COOKIE, code, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 86400, path: "/" });
}
export async function forgetGift() {
  (await cookies()).delete(COOKIE);
}
/** مسار هدية مدفوعة تنتظر الاستلام من هذا المتصفح، وإلا null */
export async function pendingGift(): Promise<string | null> {
  const code = (await cookies()).get(COOKIE)?.value ?? "";
  if (!isGiftCode(code)) return null;
  return (await db.gift.findUnique({ where: { code }, select: { status: true } }))?.status === "READY" ? `/gift/${code}` : null;
}
