import "server-only";
import { Prisma, type RequestStatus, type VisaRequest } from "@prisma/client";
import { db } from "./db";
import { addEntry, balanceOf, lockAccount } from "./wallet";
import { resolvePurchase, resolveSalePrice } from "./pricing";
import { getSettings, openServices } from "./settings";
import { REQUEST_FILE_KEYS, SERVICES } from "./services";
import { reqNo } from "./format";
import { eventKeyOf, queueNotify, notifyAdmin } from "./notify";
import { reviewDocs } from "./doc-checks";
import { giftNameOk, giftNo, settleGifts, tellBuyer } from "./gifts";

type Tx = Prisma.TransactionClient;
export class RuleError extends Error {}

type Actor = { name: string; kind: "admin" | "customer" | "supplier" | "system" };

export const OPEN_STATUSES: RequestStatus[] = ["draft", "awaiting_balance", "under_review", "returned", "in_progress", "supplier_returned", "issued"];
export const PRE_SUPPLIER: RequestStatus[] = ["draft", "awaiting_balance", "under_review", "returned"];
export const FINAL: RequestStatus[] = ["approved", "rejected", "cancelled"];

/** الحقول القابلة للإرجاع للتعديل */
export const RETURNABLE_FIELDS: Record<string, string> = {
  passportFileId: "صورة صفحة الجواز",
  photoFileId: "الصورة الشخصية",
  fullName: "الاسم الكامل",
  passportNo: "رقم الجواز",
  birthDate: "تاريخ الميلاد",
  gender: "الجنس",
  birthPlace: "مكان الميلاد",
  passportIssuedAt: "تاريخ إصدار الجواز",
  passportExpiry: "تاريخ انتهاء الجواز",
  issuer: "جهة الإصدار",
  occupation: "المهنة",
  maritalStatus: "الحالة الاجتماعية",
  email: "البريد الإلكتروني",
  phone: "رقم الهاتف",
  guarantorIdFileId: "صورة هوية الضامن",
  guarantorIdNo: "رقم هوية/إقامة الضامن",
  guarantorPhone: "جوال الضامن المربوط بالإقامة",
  // خدمة مقيمي الإمارات
  eidFrontFileId: "الهوية الإماراتية — الوجه",
  eidBackFileId: "الهوية الإماراتية — الظهر",
  eidNo: "رقم الهوية الإماراتية",
  eidExpiry: "انتهاء الهوية / الإقامة",
  emirate: "الإمارة",
  ticketFileId: "تذكرة الطيران",
  hotelFileId: "حجز الفندق",
  insuranceFileId: "التأمين الطبي",
};

/** حقول كل خدمة في شاشة الإرجاع: الضامن للسودان، والهوية الإماراتية للإمارات */
export const SERVICE_ONLY_FIELDS: Record<string, "SD" | "AE"> = {
  guarantorIdFileId: "SD", guarantorIdNo: "SD", guarantorPhone: "SD",
  eidFrontFileId: "AE", eidBackFileId: "AE", eidNo: "AE", eidExpiry: "AE", emirate: "AE", ticketFileId: "AE", hotelFileId: "AE", insuranceFileId: "AE",
};

export const RETURN_REASONS = [
  "صورة الجواز غير واضحة",
  "الصورة الشخصية غير مطابقة",
  "صلاحية الجواز أقل من المطلوب",
  "بيانات لا تطابق الجواز",
  "مستند ناقص",
];

async function event(tx: Tx, r: VisaRequest, to: RequestStatus | null, action: string, actor: Actor, reason?: string | null, internal = false) {
  await tx.statusEvent.create({
    data: { requestId: r.id, from: r.status, to, action, reason: reason ?? null, actorName: actor.name, actorKind: actor.kind, internal },
  });
  // إشعارات خارجية (واتساب / إيميل / n8n) — لا تُفشل الطلب لو تعطّلت
  const key = eventKeyOf(action, to);
  if (key) await queueNotify(tx, r.id, key, internal ? null : reason).catch((e) => console.error("[notify]", e));
  if (to === "approved" && r.giftId) {
    const g = r.giftId; // بعد اكتمال المعاملة
    setTimeout(() => void tellBuyer(g).catch((e) => console.error("[gift]", e)), 1000);
  }
}

async function notify(tx: Tx, accountId: string | null, title: string, body?: string, link?: string) {
  await tx.notification.create({ data: { accountId, title, body, link } });
}

async function load(tx: Tx, id: string) {
  const r = await tx.visaRequest.findUnique({ where: { id } });
  if (!r) throw new RuleError("الطلب غير موجود.");
  return r;
}

function need(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new RuleError(msg);
}

/** استرجاع كامل لمبلغ الطلب إلى المحفظة بنفس عملة الخصم */
async function refundFull(tx: Tx, r: VisaRequest, actor: Actor, note: string) {
  if (!r.charged || r.refunded || !r.salePrice || !r.currency) return false;
  if (r.giftId) {
    // الإهداء لا يُسترد: يرجع متاحاً لنفس صاحبه ليقدّم من جديد
    await tx.gift.updateMany({ where: { id: r.giftId, status: "USED" }, data: { status: "CLAIMED", usedAt: null } });
    await tx.visaRequest.update({ where: { id: r.id }, data: { refunded: true } });
    return true;
  }
  await addEntry(tx, { accountId: r.accountId, currency: r.currency, amount: r.salePrice, type: "REFUND", requestId: r.id, actorName: actor.name, note });
  await tx.visaRequest.update({ where: { id: r.id }, data: { refunded: true } });
  return true;
}

/** إلغاء ارتباط سعر الشراء عند المورّد (إذا ما دخل نظام العمرة) */
async function reversePurchase(tx: Tx, r: VisaRequest, actor: Actor, note: string) {
  if (!r.supplierId || !r.purchasePrice || !r.purchaseCurrency) return;
  await addEntry(tx, { accountId: r.supplierId, currency: r.purchaseCurrency, amount: r.purchasePrice, type: "PURCHASE", requestId: r.id, actorName: actor.name, note });
}

/** طلب الإهداء لا يتحول للمورّد ولا يصدر باسم غير المُهدى له، إلا باعتماد الإدارة */
async function needGiftName(tx: Tx, r: VisaRequest) {
  if (!r.giftId) return;
  const g = await tx.gift.findUnique({ where: { id: r.giftId } });
  need(!g || giftNameOk(g, r.fullName), `اسم الجواز يختلف عن اسم الإهداء (${g?.recipientName}). راجعه واعتمد الاسم أولاً.`);
}

export async function approveGiftName(id: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.giftId, "الطلب ليس من إهداء.");
    await tx.gift.update({ where: { id: r.giftId }, data: { approvedName: r.fullName } });
    await event(tx, r, null, "gift_name", actor, r.fullName, true);
  });
}

// ─── فحوص الإرسال ─────────────────────────────────

/** فحص التكرار + فحص العمرة السارية تلقائياً */
export async function passportChecks(tx: Tx | typeof db, passportNo: string, exceptId?: string) {
  const dup = await tx.visaRequest.findFirst({
    where: { passportNo, status: { in: OPEN_STATUSES.filter((s) => s !== "draft") }, id: exceptId ? { not: exceptId } : undefined },
  });
  if (dup) return `رقم الجواز ${passportNo} موجود في طلب مفتوح آخر (${reqNo(dup.number)}).`;
  const active = await tx.visaRequest.findFirst({ where: { passportNo, status: "approved", visaExpiresAt: { gt: new Date() } } });
  if (active) return "لا يمكن التقديم: لدى المتقدم تأشيرة عمرة لم تنتهِ صلاحيتها.";
  return null;
}

/** فحص منطقية تواريخ الجواز قبل الإرسال (نفس فحص الفورم، على الخادم) */
export function passportDateProblem(r: Pick<VisaRequest, "birthDate" | "passportIssuedAt" | "passportExpiry">) {
  const today = new Date(new Date().toISOString().slice(0, 10));
  if (r.passportExpiry && r.passportExpiry < today) return "الجواز منتهي الصلاحية. لا يمكن التقديم بجواز منتهٍ.";
  if (r.birthDate && r.birthDate > today) return "تاريخ الميلاد في المستقبل. راجعه.";
  if (r.passportIssuedAt && r.passportIssuedAt > today) return "تاريخ إصدار الجواز في المستقبل. راجعه.";
  if (r.passportIssuedAt && r.passportExpiry && r.passportIssuedAt >= r.passportExpiry) return "تاريخ إصدار الجواز بعد تاريخ انتهائه. راجع التاريخين.";
  if (r.birthDate && r.passportIssuedAt && r.birthDate >= r.passportIssuedAt) return "تاريخ إصدار الجواز قبل تاريخ الميلاد. راجع التاريخين.";
  return null;
}

/** خدمة الإمارات: الإقامة (الهوية الإماراتية) لازم تكون سارية مدة كافية */
export function residenceProblem(r: Pick<VisaRequest, "service" | "eidExpiry">, minMonths: number) {
  if (r.service !== "AE" || !r.eidExpiry) return null;
  const today = new Date(new Date().toISOString().slice(0, 10));
  if (r.eidExpiry < today) return "الإقامة الإماراتية (الهوية) منتهية. لا يمكن التقديم بها.";
  const min = new Date(today); min.setMonth(min.getMonth() + Math.max(0, minMonths));
  if (minMonths > 0 && r.eidExpiry < min) return `الإقامة الإماراتية لازم تكون سارية ${minMonths} أشهر على الأقل. تنتهي ${r.eidExpiry.toISOString().slice(0, 10)}.`;
  return null;
}

const REQUIRED: (keyof VisaRequest)[] = [
  "passportFileId", "photoFileId", "fullName", "passportNo", "nationality", "birthDate", "gender", "birthPlace",
  "passportIssuedAt", "passportExpiry", "issuer", "occupation", "maritalStatus", "email", "phone",
];

/** بيانات الضامن: إلزامية للطلبات الجديدة (لا تُفرض على الطلبات القديمة عند إعادة الإرسال) */
export const GUARANTOR_FIELDS: (keyof VisaRequest)[] = ["guarantorIdFileId", "guarantorIdNo", "guarantorPhone"];

/** بيانات مقيم الإمارات: إلزامية دائماً لخدمة الإمارات */
export const AE_REQUIRED: (keyof VisaRequest)[] = ["eidFrontFileId", "eidBackFileId", "eidNo", "eidExpiry"];

export function missingFields(r: VisaRequest, withGuarantor = false) {
  const extra = r.service === "AE" ? AE_REQUIRED : withGuarantor ? GUARANTOR_FIELDS : [];
  return [...REQUIRED, ...extra].filter((k) => r[k] === null || r[k] === undefined || r[k] === "").map((k) => RETURNABLE_FIELDS[k as string] ?? (k === "nationality" ? "الجنسية" : String(k)));
}

/** يخصم المبلغ إن كفى الرصيد. يرجع true لو اتخصم */
async function tryCharge(tx: Tx, r: VisaRequest, actor: Actor) {
  await lockAccount(tx, r.accountId);
  const bal = await balanceOf(tx, r.accountId, r.currency!);
  if (bal < Number(r.salePrice)) return false;
  await addEntry(tx, { accountId: r.accountId, currency: r.currency!, amount: new Prisma.Decimal(r.salePrice!).neg(), type: "CHARGE", requestId: r.id, actorName: actor.name, note: reqNo(r.number) });
  await tx.visaRequest.update({ where: { id: r.id }, data: { charged: true } });
  return true;
}

/**
 * إرسال طلب: الشروط قبل الدفع، تثبيت السعر، ثم الخصم.
 * لا يُخصم أي مبلغ قبل الإجابة على أسئلة الأهلية والإقرار.
 */
export async function submitRequest(id: string, currency: string, actor: Actor) {
  // فحص المستندات خارج المعاملة (قد يقرأ الصور من خدمة MRZ)
  const pre = await db.visaRequest.findUnique({ where: { id } });
  if (pre?.status === "draft") {
    const s = await getSettings();
    const errs = (await reviewDocs(pre, { minPassportMonths: s.minPassportMonths, compute: true })).filter((i) => i.level === "error");
    need(!errs.length, errs.map((e) => e.text).join(" "));
  }
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.status === "draft", "الطلب أُرسل من قبل.");
    const miss = missingFields(r, true);
    need(!miss.length, `أكمل الحقول: ${miss.join("، ")}.`);
    const dateErr = passportDateProblem(r);
    need(!dateErr, dateErr!);
    need(r.eligDeported === false && r.eligActiveVisa === false, "المتقدم غير مؤهل حسب شروط التقديم. الطلب لن يُرسل.");
    need(r.eligAck, "الإقرار إلزامي قبل الإرسال.");
    const nat = await tx.nationality.findUnique({ where: { code: r.nationality } });
    need(r.service === "AE" ? nat?.enabledAe : nat?.enabled, r.service === "AE" ? "هذه الجنسية غير مفعّلة حالياً لخدمة مقيمي الإمارات." : "هذه الجنسية غير مفعّلة حالياً.");
    const check = await passportChecks(tx, r.passportNo, r.id);
    need(!check, check!);
    const account = await tx.account.findUniqueOrThrow({ where: { id: r.accountId } });
    const st = await getSettings();
    need((await openServices(account, st)).includes(r.service), `خدمة «${SERVICES[r.service].label}» غير متاحة لحسابك حالياً. تواصل مع زائرون.`);
    const resErr = residenceProblem(r, st.minResidenceMonths);
    need(!resErr, resErr!);
    if (r.giftId) {
      const g = await tx.gift.findUniqueOrThrow({ where: { id: r.giftId } });
      need(g.claimedById === r.accountId, "الإهداء غير مربوط بهذا الحساب.");
      need(r.service === "SD" && r.nationality === "SD", "الإهداء لتأشيرة عمرة بالجواز السوداني فقط.");
      const took = await tx.gift.updateMany({ where: { id: g.id, status: "CLAIMED" }, data: { status: "USED", usedAt: new Date() } });
      need(took.count, "الإهداء استُخدم في طلب آخر.");
      await tx.visaRequest.update({ where: { id }, data: { currency: g.currency, salePrice: g.amount, salePriceSource: `إهداء ${giftNo(g.number)}`, charged: true, submittedAt: new Date(), status: "under_review" } });
      await event(tx, r, "under_review", "submitted", actor);
      await notifyAdmin("request_submitted", `طلب جديد ${reqNo(r.number)} (إهداء)`, [`المتقدم: ${r.fullName}`, ...(giftNameOk(g, r.fullName) ? [] : [`تنبيه: اسم الإهداء ${g.recipientName}`]), `العميل: ${account.name}`], `/admin/requests/${r.id}`, tx);
      return "under_review" as RequestStatus;
    }
    const price = await resolveSalePrice(account, r.nationality, currency, r.service);
    if (!price) {
      await notifyAdmin("no_price", "طلب بدون سعر", [`لا يوجد سعر بيع لـ ${account.name} — جنسية ${r.nationality} بعملة ${currency}.`], `/admin/accounts/${account.id}`, tx);
      throw new RuleError(`لا يوجد سعر لهذه الجنسية بعملة ${currency}. تواصل مع زائرون.`);
    }
    const fixed = await tx.visaRequest.update({
      where: { id },
      data: { currency, salePrice: new Prisma.Decimal(price.amount), salePriceSource: price.source, submittedAt: new Date() },
    });
    const ok = await tryCharge(tx, fixed, actor);
    const to: RequestStatus = ok ? "under_review" : "awaiting_balance";
    await event(tx, r, to, "submitted", actor);
    await tx.visaRequest.update({ where: { id }, data: { status: to } });
    if (ok) await notifyAdmin("request_submitted", `طلب جديد ${reqNo(r.number)}`, [`المتقدم: ${r.fullName}`, `العميل: ${account.name}`], `/admin/requests/${r.id}`, tx);
    return to;
  });
}

/** بعد اعتماد الشحن: الطلبات «بانتظار الرصيد» تكمل تلقائياً بالأقدم أولاً */
export async function processAwaiting(accountId: string) {
  const list = await db.visaRequest.findMany({ where: { accountId, status: "awaiting_balance" }, orderBy: { submittedAt: "asc" } });
  for (const item of list) {
    const done = await db.$transaction(async (tx) => {
      const r = await load(tx, item.id);
      if (r.status !== "awaiting_balance") return true;
      const ok = await tryCharge(tx, r, { name: "النظام", kind: "system" });
      if (!ok) return false;
      await event(tx, r, "under_review", "charged", { name: "النظام", kind: "system" }, "اكتمل الرصيد");
      await tx.visaRequest.update({ where: { id: r.id }, data: { status: "under_review" } });
      await notifyAdmin("request_submitted", `طلب جديد ${reqNo(r.number)}`, [`المتقدم: ${r.fullName}`], `/admin/requests/${r.id}`, tx);
      return true;
    });
    if (!done) break;
  }
  await settleGifts(accountId);
}

// ─── الإدارة ──────────────────────────────────────

/** يربط الطلب بمورّد بسعر الشراء من جدول أسعاره (ويلغي ربط المورّد السابق إن وُجد) */
async function chargeSupplier(tx: Tx, r: VisaRequest, supplierId: string, actor: Actor): Promise<Prisma.VisaRequestUpdateInput> {
  // سعر الشراء بعملة المورّد: ريال أولاً، ولو ما في (مورّد الإمارات غالباً) درهم
  let cur = "SAR";
  let found = await resolvePurchase(supplierId, r.nationality, "SAR", r.service);
  if (!found) { found = await resolvePurchase(supplierId, r.nationality, "AED", r.service); cur = "AED"; }
  const price = found?.amount ?? null;
  need(price !== null, `لا يوجد سعر شراء لهذا المورّد لجنسية ${r.nationality}${r.service === "AE" ? " (خدمة الإمارات)" : ""}. أضفه من شاشة الأسعار.`);
  if (r.supplierId) await reversePurchase(tx, r, actor, `نُقل إلى مورّد آخر — ${reqNo(r.number)}`);
  await addEntry(tx, { accountId: supplierId, currency: cur, amount: -price!, type: "PURCHASE", requestId: r.id, actorName: actor.name, note: reqNo(r.number) });
  return { purchasePrice: new Prisma.Decimal(price!), purchaseCurrency: cur, purchaseSource: found!.source, originalPurchasePrice: null };
}

export async function adminForward(id: string, supplierId: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.status === "under_review" || r.status === "supplier_returned", "لا يمكن تحويل الطلب في حالته الحالية.");
    need(!r.cancelRequested, "على الطلب طلب إلغاء معلّق. قرّر فيه أولاً.");
    await needGiftName(tx, r);
    const supplier = await tx.account.findFirst({ where: { id: supplierId, kind: "SUPPLIER", active: true } });
    need(supplier, "اختر مورّداً مفعّلاً.");
    need(supplier.services.includes(r.service), "هذا المورّد غير مفعّل لخدمة هذا الطلب.");
    const changed = r.supplierId !== supplierId;
    let data: Prisma.VisaRequestUpdateInput = { status: "in_progress", forwardedAt: new Date(), supplier: { connect: { id: supplierId } } };
    if (changed) data = { ...data, ...(await chargeSupplier(tx, r, supplierId, actor)) };
    await tx.visaRequest.update({ where: { id }, data });
    await event(tx, r, "in_progress", "forwarded", actor, `حُوّل إلى ${supplier.name}`, true);
    if (r.status === "under_review") await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} قيد الإجراء`, r.fullName, `/portal/requests/${r.id}`);
    await notify(tx, supplierId, `طلب جديد ${reqNo(r.number)}`, r.fullName, `/supplier/requests/${r.id}`);
  });
}

export async function adminReturn(id: string, reason: string, fields: string[], actor: Actor) {
  need(reason.trim(), "سبب الإرجاع إلزامي.");
  const s = await getSettings();
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.status === "under_review" || r.status === "supplier_returned", "لا يمكن إرجاع الطلب في حالته الحالية.");
    need(!r.inUmrahSystem, "الطلب دخل نظام العمرة ولا يمكن إرجاعه للتعديل.");
    if (r.status === "supplier_returned") await reversePurchase(tx, r, actor, `أُرجع للوكيل — ${reqNo(r.number)}`);
    await tx.visaRequest.update({
      where: { id },
      data: {
        status: "returned", reason, returnedFields: fields.filter((f) => f in RETURNABLE_FIELDS),
        returnDeadline: new Date(Date.now() + s.returnDeadlineDays * 864e5),
        ...(r.status === "supplier_returned" ? { supplierId: null, purchasePrice: null, purchaseCurrency: null, purchaseSource: null, forwardedAt: null } : {}),
      },
    });
    await event(tx, r, "returned", "returned", actor, reason);
    await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} مُرجع للتعديل`, reason, `/portal/requests/${r.id}`);
  });
}

/** رفض الإدارة في المراجعة (قبل المورّد) ← استرجاع كامل وتلقائي */
export async function adminReject(id: string, reason: string, actor: Actor) {
  need(reason.trim(), "سبب الرفض إلزامي.");
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(PRE_SUPPLIER.includes(r.status) && r.status !== "draft", "الرفض من الإدارة متاح قبل التحويل للمورّد فقط. استخدم الإلغاء.");
    await tx.visaRequest.update({ where: { id }, data: { status: "rejected", reason, cancelRequested: false } });
    await event(tx, r, "rejected", "rejected", actor, reason);
    await refundFull(tx, r, actor, `استرجاع — رفض في المراجعة ${reqNo(r.number)}`);
    await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} مرفوض`, reason, `/portal/requests/${r.id}`);
  });
}

/**
 * إلغاء (من الإدارة، أو اعتماد طلب إلغاء العميل).
 * قبل التحويل للمورّد: استرجاع كامل. بعده وقبل نظام العمرة: حسب رد المورّد (refund يحدده الأدمن).
 * بعد نظام العمرة: لا يُلغى.
 */
export async function cancelRequest(id: string, reason: string, actor: Actor, refund: "full" | "none" = "full", response?: string) {
  need(reason.trim(), "سبب الإلغاء إلزامي.");
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(!FINAL.includes(r.status), "الطلب في حالة نهائية ولا يُلغى.");
    need(!r.inUmrahSystem, "الطلب دخل نظام العمرة ولا يمكن إلغاؤه.");
    const beforeSupplier = PRE_SUPPLIER.includes(r.status);
    await tx.visaRequest.update({ where: { id }, data: { status: "cancelled", reason, cancelRequested: false, cancelResponse: response ?? null } });
    await event(tx, r, "cancelled", "cancelled", actor, reason);
    if (!beforeSupplier) await reversePurchase(tx, r, actor, `إلغاء قبل نظام العمرة — ${reqNo(r.number)}`);
    if (beforeSupplier || refund === "full") await refundFull(tx, r, actor, `استرجاع — إلغاء ${reqNo(r.number)}`);
    await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} ملغي`, reason, `/portal/requests/${r.id}`);
    if (r.supplierId && !beforeSupplier) await notify(tx, r.supplierId, `أُلغي الطلب ${reqNo(r.number)}`, reason);
  });
}

export async function resolveCancelRequest(id: string, approve: boolean, response: string, actor: Actor, refund: "full" | "none" = "full") {
  need(response.trim(), "الرد المكتوب إلزامي.");
  const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
  need(r.cancelRequested, "لا يوجد طلب إلغاء معلّق.");
  if (approve) return cancelRequest(id, r.cancelReason ?? response, actor, refund, response);
  await db.$transaction(async (tx) => {
    await tx.visaRequest.update({ where: { id }, data: { cancelRequested: false, cancelResponse: response } });
    await event(tx, r, null, "cancel_declined", actor, response);
    await notify(tx, r.accountId, `رُفض طلب إلغاء ${reqNo(r.number)}`, response, `/portal/requests/${r.id}`);
  });
}

export async function adminDeliver(id: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.status === "issued", "الطلب ليس بانتظار التسليم.");
    await tx.visaRequest.update({ where: { id }, data: { status: "approved" } });
    await event(tx, r, "approved", "delivered", actor);
    await notify(tx, r.accountId, `تأشيرة ${reqNo(r.number)} مقبولة`, r.fullName, `/portal/requests/${r.id}`);
  });
}

/** تعويض يدوي بيد الأدمن فقط — قرار تجاري بسبب مكتوب */
export async function compensate(accountId: string, currency: string, amount: number, reason: string, actor: Actor, requestId?: string) {
  need(reason.trim(), "السبب إلزامي.");
  need(amount > 0, "أدخل مبلغاً صحيحاً.");
  await db.$transaction(async (tx) => {
    await addEntry(tx, { accountId, currency, amount, type: "COMPENSATION", actorName: actor.name, note: reason, requestId });
    await notify(tx, accountId, "أُضيف تعويض لمحفظتك", `${amount} ${currency} — ${reason}`, "/portal/wallet");
  });
}

/** إلغاء تلقائي للطلبات المُرجعة بعد انتهاء المدة — استرجاع كامل */
export async function sweepExpiredReturns() {
  const expired = await db.visaRequest.findMany({ where: { status: "returned", returnDeadline: { lt: new Date() } }, select: { id: true } });
  for (const e of expired) {
    try {
      await cancelRequest(e.id, "انتهت مدة تعديل الطلب المُرجع", { name: "النظام", kind: "system" }, "full");
    } catch {
      /* تجاهل: تغيّرت الحالة */
    }
  }
}

/**
 * فتح طلب ملغي/مرفوض كمسودة جديدة بنفس بيانات المتقدم والمرفقات.
 * الطلب القديم يبقى كما هو (سجلّ ومحاسبة واسترجاع)، والجديد مسودة برقم جديد
 * — والإقرار يُعاد من العميل عند الإرسال.
 */
export const REOPENABLE: RequestStatus[] = ["cancelled", "rejected"];
export async function reopenAsDraft(id: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(REOPENABLE.includes(r.status), "يمكن فتح الطلبات الملغية أو المرفوضة فقط كمسودة.");
    const dup = await tx.visaRequest.findFirst({ where: { accountId: r.accountId, passportNo: r.passportNo, status: "draft" }, select: { number: true } });
    need(!dup, `توجد مسودة بنفس رقم الجواز: ${dup ? reqNo(dup.number) : ""}.`);
    const gift = r.giftId ? await tx.gift.findFirst({ where: { id: r.giftId, status: "CLAIMED", claimedById: r.accountId }, select: { id: true } }) : null;
    const n = await tx.visaRequest.create({
      data: {
        giftId: gift?.id ?? null,
        accountId: r.accountId, createdById: r.createdById, createdByName: r.createdByName,
        passportFileId: r.passportFileId, photoFileId: r.photoFileId,
        fullName: r.fullName, passportNo: r.passportNo, nationality: r.nationality,
        birthDate: r.birthDate, gender: r.gender, birthPlace: r.birthPlace,
        passportIssuedAt: r.passportIssuedAt, passportExpiry: r.passportExpiry,
        issuer: r.issuer, occupation: r.occupation, maritalStatus: r.maritalStatus,
        email: r.email, phone: r.phone, fieldSources: r.fieldSources ?? undefined,
        guarantorIdFileId: r.guarantorIdFileId, guarantorIdNo: r.guarantorIdNo, guarantorPhone: r.guarantorPhone,
        service: r.service, eidNo: r.eidNo, eidExpiry: r.eidExpiry, emirate: r.emirate,
        eidFrontFileId: r.eidFrontFileId, eidBackFileId: r.eidBackFileId, ticketFileId: r.ticketFileId, hotelFileId: r.hotelFileId, insuranceFileId: r.insuranceFileId,
      },
    });
    await event(tx, r, null, "reopened", actor, `فُتح كمسودة جديدة ${reqNo(n.number)}`);
    await event(tx, { ...n, status: r.status }, "draft", "reopened_from", actor, `من الطلب ${reqNo(r.number)}`);
    if (actor.kind === "admin") await notify(tx, r.accountId, `جُهّزت مسودة ${reqNo(n.number)} من الطلب ${reqNo(r.number)}`, "راجع البيانات ثم أرسل الطلب.", `/portal/requests/${n.id}`);
    return n;
  });
}

/**
 * نقل طلب من حساب لحساب (وكالة ← وكالة أو معتمر).
 * لو مخصوم: يرجع المبلغ للحساب القديم ويُخصم من الجديد بسعره هو (لازم رصيده يكفي).
 * لو بانتظار الرصيد: يُعاد تسعيره للحساب الجديد ويكمل لما رصيده يكفي.
 * المرفقات تنتقل ملكيتها للحساب الجديد.
 */
export async function transferRequest(id: string, toId: string, actor: Actor) {
  const out = await db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.accountId !== toId, "الطلب أصلاً في هذا الحساب.");
    need(!r.giftId, "طلب الإهداء مربوط بصاحبه ولا يُنقل.");
    need(r.status !== "cancelled" && r.status !== "rejected", "لا يُنقل طلب ملغي أو مرفوض.");
    const from = await tx.account.findUniqueOrThrow({ where: { id: r.accountId } });
    const to = await tx.account.findUnique({ where: { id: toId } });
    need(to && to.kind !== "SUPPLIER" && to.active, "اختر وكالة أو معتمراً فعّالاً.");
    const owner = (await tx.user.findFirst({ where: { accountId: toId, isOwner: true } })) ?? (await tx.user.findFirst({ where: { accountId: toId } }));
    need(owner, "الحساب الجديد ما عنده مستخدم.");
    const data: Prisma.VisaRequestUncheckedUpdateInput = {
      accountId: toId, createdById: owner.id, createdByName: owner.name, eligAgencyName: to.kind === "AGENCY" ? to.name : null,
    };
    const money: string[] = [];
    if (r.charged && !r.refunded && r.salePrice && r.currency) {
      const price = await resolveSalePrice(to, r.nationality, r.currency, r.service);
      need(price, `لا يوجد سعر بيع لـ ${to.name} لهذه الجنسية بعملة ${r.currency}.`);
      await lockAccount(tx, toId);
      const bal = await balanceOf(tx, toId, r.currency);
      need(bal >= price.amount, `رصيد ${to.name} بـ ${r.currency} لا يكفي: ${bal} والمطلوب ${price.amount}. اشحن رصيده أولاً.`);
      await addEntry(tx, { accountId: r.accountId, currency: r.currency, amount: r.salePrice, type: "REFUND", requestId: r.id, actorName: actor.name, note: `نقل ${reqNo(r.number)} لحساب آخر` });
      await addEntry(tx, { accountId: toId, currency: r.currency, amount: new Prisma.Decimal(price.amount).neg(), type: "CHARGE", requestId: r.id, actorName: actor.name, note: `${reqNo(r.number)} — منقول من حساب آخر` });
      Object.assign(data, { salePrice: new Prisma.Decimal(price.amount), salePriceSource: price.source, originalSalePrice: null });
      money.push(`رجع ${Number(r.salePrice)} ${r.currency} لـ ${from.name}`, `خُصم ${price.amount} ${r.currency} من ${to.name}`);
    } else if (r.status === "awaiting_balance" && r.currency) {
      const price = await resolveSalePrice(to, r.nationality, r.currency, r.service);
      need(price, `لا يوجد سعر بيع لـ ${to.name} لهذه الجنسية بعملة ${r.currency}.`);
      Object.assign(data, { salePrice: new Prisma.Decimal(price.amount), salePriceSource: price.source, originalSalePrice: null });
    }
    await tx.visaRequest.update({ where: { id }, data });
    const extra = await tx.requestFile.findMany({ where: { requestId: id, fileId: { not: null } }, select: { fileId: true } });
    const files = [...REQUEST_FILE_KEYS.map((k) => r[k]), ...extra.map((x) => x.fileId)].filter((x): x is string => !!x);
    if (files.length) await tx.storedFile.updateMany({ where: { id: { in: files }, ownerId: r.accountId }, data: { ownerId: toId } });
    await event(tx, r, null, "transferred", actor, [`من ${from.name} إلى ${to.name}`, ...money].join(" · "), true);
    await notify(tx, r.accountId, `نُقل الطلب ${reqNo(r.number)} من حسابك`, money.length ? `رجع ${Number(r.salePrice)} ${r.currency} لمحفظتك.` : r.fullName, "/portal/requests");
    await notify(tx, toId, `أُضيف لحسابك الطلب ${reqNo(r.number)}`, r.fullName, `/portal/requests/${r.id}`);
    return { to, money, awaiting: r.status === "awaiting_balance" };
  });
  if (out.awaiting) await processAwaiting(toId);
  return out;
}

// ─── ملفات إضافية ─────────────────────────────────

/** الإدارة تطلب ملفاً إضافياً من العميل (يظهر عنده بانتظار الرفع) */
export async function askExtraFile(id: string, label: string, note: string, actor: Actor) {
  need(label.trim(), "اكتب اسم الملف المطلوب.");
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    await tx.requestFile.create({ data: { requestId: id, label: label.trim(), note: note.trim() || null, requestedBy: actor.name } });
    await event(tx, r, null, "file_requested", actor, label.trim());
    await notify(tx, r.accountId, `مطلوب ملف إضافي لطلب ${reqNo(r.number)}`, `${label.trim()}${note.trim() ? ` — ${note.trim()}` : ""}`, `/portal/requests/${r.id}#extra-files`);
  });
}

/** رفع ملف إضافي: يكمّل ملفاً مطلوباً (slotId) أو يضيف ملفاً جديداً */
export async function addExtraFile(id: string, fileId: string, label: string, actor: Actor, slotId?: string | null) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    let name = label.trim();
    if (slotId) {
      const slot = await tx.requestFile.findFirst({ where: { id: slotId, requestId: id } });
      need(slot, "الملف المطلوب غير موجود.");
      need(!slot.fileId, "رُفع هذا الملف من قبل.");
      name = slot.label;
      await tx.requestFile.update({ where: { id: slotId }, data: { fileId, uploadedBy: actor.name, uploaderKind: actor.kind, uploadedAt: new Date() } });
    } else {
      need(name, "اكتب اسم الملف.");
      await tx.requestFile.create({ data: { requestId: id, label: name, fileId, uploadedBy: actor.name, uploaderKind: actor.kind, uploadedAt: new Date() } });
    }
    await event(tx, r, null, "file_added", actor, name, actor.kind === "supplier");
    if (actor.kind !== "admin") await notifyAdmin("extra_file", `ملف إضافي في ${reqNo(r.number)}: ${name}`, [`رفعه: ${actor.name}`, `المتقدم: ${r.fullName}`], `/admin/requests/${r.id}#extra-files`, tx);
    if (actor.kind !== "customer") await notify(tx, r.accountId, `أُضيف ملف لطلب ${reqNo(r.number)}`, name, `/portal/requests/${r.id}#extra-files`);
    if (r.supplierId && actor.kind !== "supplier" && !PRE_SUPPLIER.includes(r.status)) await notify(tx, r.supplierId, `ملف إضافي في ${reqNo(r.number)}`, name, `/supplier/requests/${r.id}`);
  });
}

export async function removeExtraFile(id: string, rowId: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    const row = await tx.requestFile.findFirst({ where: { id: rowId, requestId: id } });
    need(row, "الملف غير موجود.");
    await tx.requestFile.delete({ where: { id: rowId } });
    if (row.fileId) await tx.storedFile.deleteMany({ where: { id: row.fileId } });
    await event(tx, r, null, "file_removed", actor, row.label, true);
  });
}

// ─── العميل ───────────────────────────────────────

export async function customerResubmit(id: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.status === "returned", "الطلب ليس مُرجعاً للتعديل.");
    const miss = missingFields(r);
    need(!miss.length, `أكمل الحقول: ${miss.join("، ")}.`);
    const dateErr = passportDateProblem(r);
    need(!dateErr, dateErr!);
    const resErr = residenceProblem(r, (await getSettings()).minResidenceMonths);
    need(!resErr, resErr!);
    const check = await passportChecks(tx, r.passportNo, r.id);
    need(!check, check!);
    await tx.visaRequest.update({ where: { id }, data: { status: "under_review", returnedFields: [], returnDeadline: null } });
    await event(tx, r, "under_review", "resubmitted", actor);
    await notifyAdmin("request_resubmitted", `أُعيد إرسال ${reqNo(r.number)}`, [`المتقدم: ${r.fullName}`], `/admin/requests/${r.id}`, tx);
  });
}

export async function customerRequestCancel(id: string, reason: string, actor: Actor) {
  need(reason.trim(), "اكتب سبب الإلغاء.");
  const s = await getSettings();
  const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
  need(!FINAL.includes(r.status) && !r.inUmrahSystem, "لا يمكن إلغاء هذا الطلب.");
  need(!r.cancelRequested, "طلب الإلغاء مُرسل من قبل.");
  if (r.status === "draft") {
    await db.visaRequest.delete({ where: { id } });
    return "deleted";
  }
  if (s.directCancelBeforeSupplier && PRE_SUPPLIER.includes(r.status)) {
    await cancelRequest(id, reason, actor, "full");
    return "cancelled";
  }
  await db.$transaction(async (tx) => {
    await tx.visaRequest.update({ where: { id }, data: { cancelRequested: true, cancelReason: reason, cancelRequestedAt: new Date(), cancelResponse: null } });
    await event(tx, r, null, "cancel_requested", actor, reason);
    await notifyAdmin("cancel_request", `طلب إلغاء ${reqNo(r.number)}`, [`المتقدم: ${r.fullName}`, `السبب: ${reason}`], `/admin/requests/${r.id}`, tx);
  });
  return "requested";
}

// ─── المورّد ──────────────────────────────────────

async function supplierLoad(tx: Tx, id: string, supplierId: string) {
  const r = await load(tx, id);
  need(r.supplierId === supplierId, "الطلب غير موجود.");
  return r;
}

/** نقطة اللاعودة */
export async function supplierMarkUmrah(id: string, supplierId: string, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await supplierLoad(tx, id, supplierId);
    need(r.status === "in_progress", "الطلب ليس قيد الإجراء.");
    need(!r.inUmrahSystem, "الطلب مسجّل في نظام العمرة من قبل.");
    await tx.visaRequest.update({ where: { id }, data: { inUmrahSystem: true, inUmrahAt: new Date(), inUmrahByName: actor.name, cancelRequested: false } });
    await event(tx, r, null, "in_umrah", actor, "أُدخل في نظام العمرة");
    await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} قُدِّم رسمياً`, r.fullName, `/portal/requests/${r.id}`);
    if (r.cancelRequested) await notifyAdmin("cancel_dropped", `طلب إلغاء ${reqNo(r.number)} سقط`, ["الطلب دخل نظام العمرة."], `/admin/requests/${r.id}`, tx);
  });
}

// ─── بيانات التأشيرة وسجل تعديلها ──────────────────

export type VisaOcr = { visaNumber?: string; visaApplicationNo?: string; visaIssuedAt?: string; visaExpiresAt?: string };
const VISA_FIELDS = ["visaNumber", "visaApplicationNo", "visaIssuedAt", "visaExpiresAt"] as const;
const isoOf = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : null);
export type VisaInput = { number: string; applicationNo: string; issuedAt: Date | null; expiresAt: Date | null; ocr?: VisaOcr | null };
/** قيم التأشيرة كنصوص للمقارنة والسجل */
const visaSnap = (v: VisaInput) => ({ visaNumber: v.number.trim(), visaApplicationNo: v.applicationNo.trim().toUpperCase(), visaIssuedAt: isoOf(v.issuedAt), visaExpiresAt: isoOf(v.expiresAt) });

function checkVisa(v: VisaInput) {
  need(v.number.trim(), "رقم التأشيرة إلزامي.");
  need(v.applicationNo.trim(), "رقم طلب التأشيرة (Application No.) إلزامي.");
  checkVisaDates(v.issuedAt, v.expiresAt);
}

/** يسجّل كل حقل تغيّر: قُرئ من الملف كما هو (ocr) أم كُتب/عُدّل يدوياً (manual) */
async function logVisaEdits(tx: Tx, requestId: string, before: Record<string, string | null>, after: Record<string, string | null>, actor: Actor, ocr?: VisaOcr | null) {
  for (const f of VISA_FIELDS) {
    if ((before[f] ?? null) === (after[f] ?? null)) continue;
    const read = ocr?.[f] ?? null;
    const fromOcr = read !== null && read === after[f];
    await tx.visaEdit.create({
      data: {
        requestId, field: f, oldValue: before[f] ?? null, newValue: after[f] ?? null,
        source: fromOcr ? "ocr" : "manual",
        note: !fromOcr && read ? `القراءة الآلية كانت: ${read}` : null,
        actorName: actor.name, actorKind: actor.kind,
      },
    });
  }
}

function checkVisaDates(issuedAt: Date | null, expiresAt: Date | null) {
  need(expiresAt, "تاريخ انتهاء التأشيرة إلزامي.");
  need(!issuedAt || expiresAt! > issuedAt, "تاريخ انتهاء التأشيرة لازم يكون بعد تاريخ إصدارها.");
}

/** تعديل بيانات تأشيرة صادرة (المورّد صاحب الطلب أو الإدارة). كل تغيير يُسجَّل في السجل. */
export async function editVisa(id: string, visa: VisaInput & { fileId?: string | null }, actor: Actor, supplierId?: string) {
  checkVisa(visa);
  return db.$transaction(async (tx) => {
    const r = supplierId ? await supplierLoad(tx, id, supplierId) : await load(tx, id);
    need(r.visaFileId && (r.status === "issued" || r.status === "approved"), "لا توجد تأشيرة صادرة لهذا الطلب.");
    const before = { visaNumber: r.visaNumber, visaApplicationNo: r.visaApplicationNo, visaIssuedAt: isoOf(r.visaIssuedAt), visaExpiresAt: isoOf(r.visaExpiresAt) };
    const after = visaSnap(visa);
    const changed = VISA_FIELDS.some((f) => before[f] !== after[f]) || !!visa.fileId;
    need(changed, "ما في أي تغيير.");
    await tx.visaRequest.update({
      where: { id },
      data: { visaNumber: after.visaNumber, visaApplicationNo: after.visaApplicationNo, visaIssuedAt: visa.issuedAt, visaExpiresAt: visa.expiresAt, ...(visa.fileId ? { visaFileId: visa.fileId } : {}) },
    });
    await logVisaEdits(tx, id, before, after, actor, visa.ocr);
    if (visa.fileId) {
      await tx.visaEdit.create({ data: { requestId: id, field: "visaFileId", oldValue: r.visaFileId, newValue: visa.fileId, source: "manual", actorName: actor.name, actorKind: actor.kind } });
    }
    await event(tx, r, null, "visa_edited", actor, "عُدّلت بيانات التأشيرة");
    await notify(tx, r.accountId, `تحديث بيانات تأشيرة ${reqNo(r.number)}`, r.fullName, `/portal/requests/${r.id}`);
  });
}

export async function supplierIssue(id: string, supplierId: string, visa: VisaInput & { fileId: string }, actor: Actor) {
  checkVisa(visa);
  const s = await getSettings();
  return db.$transaction(async (tx) => {
    const r = await supplierLoad(tx, id, supplierId);
    need(r.status === "in_progress", "الطلب ليس قيد الإجراء.");
    const to: RequestStatus = s.manualDelivery ? "issued" : "approved";
    await tx.visaRequest.update({
      where: { id },
      data: { status: to, visaFileId: visa.fileId, visaNumber: visa.number.trim(), visaApplicationNo: visaSnap(visa).visaApplicationNo, visaIssuedAt: visa.issuedAt, visaExpiresAt: visa.expiresAt, inUmrahSystem: true, inUmrahAt: r.inUmrahAt ?? new Date(), inUmrahByName: r.inUmrahByName ?? actor.name, cancelRequested: false },
    });
    await logVisaEdits(tx, id, {}, visaSnap(visa), actor, visa.ocr);
    await event(tx, r, to, "issued", actor);
    if (to === "approved") await notify(tx, r.accountId, `تأشيرة ${reqNo(r.number)} مقبولة`, r.fullName, `/portal/requests/${r.id}`);
    else await notifyAdmin("visa_ready", `تأشيرة صادرة بانتظار التسليم ${reqNo(r.number)}`, [`المتقدم: ${r.fullName}`], `/admin/requests/${r.id}`, tx);
  });
}

/**
 * رفض من المورّد. بعد الدخول في نظام العمرة: لا يُسترجع المبلغ.
 * قبل الدخول: لا استرجاع تلقائي — الإدارة تقرر (تعويض يدوي).
 */
export async function supplierReject(id: string, supplierId: string, reason: string, actor: Actor) {
  need(reason.trim(), "سبب الرفض إلزامي.");
  return db.$transaction(async (tx) => {
    const r = await supplierLoad(tx, id, supplierId);
    need(r.status === "in_progress", "الطلب ليس قيد الإجراء.");
    await tx.visaRequest.update({ where: { id }, data: { status: "rejected", reason, cancelRequested: false } });
    await event(tx, r, "rejected", "rejected", actor, reason);
    await notify(tx, r.accountId, `طلبك ${reqNo(r.number)} مرفوض`, reason, `/portal/requests/${r.id}`);
    if (!r.inUmrahSystem) await notifyAdmin("supplier_returned", `رفض مورّد قبل نظام العمرة ${reqNo(r.number)}`, ["راجع هل يستحق العميل تعويضاً."], `/admin/requests/${r.id}`, tx);
  });
}

export async function supplierReturn(id: string, supplierId: string, reason: string, actor: Actor) {
  need(reason.trim(), "اكتب المطلوب تصحيحه.");
  return db.$transaction(async (tx) => {
    const r = await supplierLoad(tx, id, supplierId);
    need(r.status === "in_progress", "الطلب ليس قيد الإجراء.");
    await tx.visaRequest.update({ where: { id }, data: { status: "supplier_returned", reason } });
    await event(tx, r, "supplier_returned", "supplier_returned", actor, reason, true);
    await notifyAdmin("supplier_returned", `المورّد أرجع ${reqNo(r.number)}`, [`السبب: ${reason}`], `/admin/requests/${r.id}`, tx);
  });
}

/** الأحداث التي يراها العميل: بدون أي إشارة للمورّد */
export function customerEvents<T extends { internal: boolean; actorKind: string; actorName: string }>(events: T[]) {
  return events.filter((e) => !e.internal).map((e) => (e.actorKind === "supplier" || e.actorKind === "admin" ? { ...e, actorName: "زائرون" } : e));
}

// ─── إصدار الإدارة وإسناده لشركة ─────────────────

/** "later" = تُسند لشركة بعدين · "none" = بدون شركة · غير ذلك = معرّف المورّد */
export type SupplierChoice = "later" | "none" | string;

async function setSupplier(tx: Tx, r: VisaRequest, choice: SupplierChoice, actor: Actor) {
  if (choice === "later" || choice === "none") {
    if (r.supplierId) await reversePurchase(tx, r, actor, `أُلغي الإسناد — ${reqNo(r.number)}`);
    await tx.visaRequest.update({ where: { id: r.id }, data: { supplierId: null, purchasePrice: null, purchaseCurrency: null, purchaseSource: null, originalPurchasePrice: null, supplierLater: choice === "later" } });
    return null;
  }
  const supplier = await tx.account.findFirst({ where: { id: choice, kind: "SUPPLIER", active: true } });
  need(supplier, "اختر شركة مفعّلة.");
  need(supplier.services.includes(r.service), "هذه الشركة غير مفعّلة لخدمة هذا الطلب.");
  const data = r.supplierId === choice ? {} : await chargeSupplier(tx, r, choice, actor);
  await tx.visaRequest.update({ where: { id: r.id }, data: { ...data, supplier: { connect: { id: choice } }, supplierLater: false, forwardedAt: r.forwardedAt ?? new Date() } });
  if (r.supplierId !== choice) await notify(tx, choice, `أُسندت لك تأشيرة ${reqNo(r.number)}`, `${r.fullName} — رفعتها زائرون بالنيابة عنكم`, `/supplier/requests/${r.id}`);
  return supplier.name;
}

/** الإدارة ترفع التأشيرة بنفسها (لو الشركة ما رفعتها) — تصل العميل مقبولة مباشرة */
export async function adminIssue(id: string, visa: VisaInput & { fileId: string }, choice: SupplierChoice, actor: Actor) {
  checkVisa(visa);
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(["under_review", "supplier_returned", "in_progress"].includes(r.status), "لا يمكن إصدار التأشيرة في حالة الطلب الحالية.");
    need(!r.cancelRequested, "على الطلب طلب إلغاء معلّق. قرّر فيه أولاً.");
    await needGiftName(tx, r);
    const name = await setSupplier(tx, r, choice, actor);
    await tx.visaRequest.update({
      where: { id },
      data: { status: "approved", issuedByAdmin: true, visaFileId: visa.fileId, visaNumber: visa.number.trim(), visaApplicationNo: visaSnap(visa).visaApplicationNo, visaIssuedAt: visa.issuedAt, visaExpiresAt: visa.expiresAt, inUmrahSystem: true, inUmrahAt: r.inUmrahAt ?? new Date(), inUmrahByName: r.inUmrahByName ?? actor.name },
    });
    await logVisaEdits(tx, id, {}, visaSnap(visa), actor, visa.ocr);
    await event(tx, r, "approved", "issued", actor);
    await event(tx, r, null, "admin_issued", actor, name ? `أصدرتها الإدارة بالنيابة عن ${name}` : choice === "later" ? "أصدرتها الإدارة — الشركة تُحدَّد لاحقاً" : "أصدرتها الإدارة — بدون شركة", true);
    await notify(tx, r.accountId, `تأشيرة ${reqNo(r.number)} مقبولة`, r.fullName, `/portal/requests/${r.id}`);
  });
}

/** إسناد تأشيرة أصدرتها الإدارة لشركة (أو إلغاء الإسناد) بعد الإصدار */
export async function adminAssignSupplier(id: string, choice: SupplierChoice, actor: Actor) {
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(r.issuedByAdmin && (r.status === "approved" || r.status === "issued"), "الإسناد متاح للتأشيرات التي أصدرتها الإدارة.");
    const name = await setSupplier(tx, r, choice, actor);
    await event(tx, r, null, "supplier_assigned", actor, name ? `أُسندت إلى ${name}` : choice === "later" ? "الشركة تُحدَّد لاحقاً" : "بدون شركة", true);
  });
}

// ─── تعديل السعر يدوياً ───────────────────────────

/**
 * kind=sale: سعر البيع للعميل — الفرق يرجع لمحفظته أو يُخصم منها (لو كان مخصوماً).
 * kind=purchase: سعر الشراء من الشركة — الفرق يُسوّى في حسابها.
 * السعر الأصلي يُحفظ أول مرة، وكل تعديل يُسجَّل مع سببه.
 */
export async function setPrice(id: string, kind: "sale" | "purchase", amount: number, reason: string, actor: Actor) {
  need(reason.trim(), "اكتب سبب تعديل السعر.");
  need(Number.isFinite(amount) && amount >= 0, "أدخل سعراً صحيحاً.");
  return db.$transaction(async (tx) => {
    const r = await load(tx, id);
    need(!["draft", "cancelled", "rejected"].includes(r.status), "لا يمكن تعديل السعر في حالة الطلب الحالية.");
    const sale = kind === "sale";
    need(!sale || !r.giftId, "الطلب مدفوع بإهداء، وسعره ثابت.");
    const old = sale ? r.salePrice : r.purchasePrice;
    const cur = sale ? r.currency : r.purchaseCurrency;
    need(old !== null && cur, sale ? "الطلب بدون سعر بيع." : "الطلب غير مسند لشركة.");
    const next = new Prisma.Decimal(amount.toFixed(2));
    if (next.equals(old)) return false;
    const diff = new Prisma.Decimal(old).minus(next); // موجب = تخفيض
    const note = `تعديل السعر ${reqNo(r.number)}: ${old} ← ${next} — ${reason.trim()}`;
    if (sale && r.charged && !r.refunded) {
      await lockAccount(tx, r.accountId);
      if (diff.isNegative()) need((await balanceOf(tx, r.accountId, cur)) >= diff.neg().toNumber(), "رصيد العميل لا يكفي لخصم الزيادة.");
      await addEntry(tx, { accountId: r.accountId, currency: cur, amount: diff, type: "ADJUSTMENT", requestId: r.id, actorName: actor.name, note });
    }
    if (!sale) await addEntry(tx, { accountId: r.supplierId!, currency: cur, amount: diff, type: "PURCHASE", requestId: r.id, actorName: actor.name, note });
    await tx.visaRequest.update({
      where: { id },
      data: sale ? { salePrice: next, originalSalePrice: r.originalSalePrice ?? old } : { purchasePrice: next, purchaseSource: "admin", originalPurchasePrice: r.originalPurchasePrice ?? old },
    });
    await tx.priceEdit.create({ data: { requestId: id, kind, currency: cur, oldValue: old, newValue: next, reason: reason.trim(), actorName: actor.name } });
    await event(tx, r, null, sale ? "sale_price" : "purchase_price", actor, note, true);
    if (sale && diff.isPositive()) await notify(tx, r.accountId, `خصم على طلب ${reqNo(r.number)}`, `السعر صار ${next} ${cur} بدل ${old}`, `/portal/requests/${r.id}`);
    if (sale && diff.isPositive()) await queueNotify(tx, r.id, "discount", `السعر صار ${next} ${cur} بدل ${old}`).catch((e) => console.error("[notify]", e));
    return true;
  });
}
