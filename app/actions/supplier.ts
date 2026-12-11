"use server";
import { serviceOf, SERVICES } from "@/lib/services";
import { db } from "@/lib/db";
import { actorName, checkPassword, hashPassword, requireSupplier } from "@/lib/auth";
import { addExtraFile, editVisa, RuleError, supplierIssue, supplierMarkUmrah, supplierReject, supplierReturn, type VisaOcr } from "@/lib/requests";
import { parseDate, str } from "@/lib/format";
import { saveUpload, takeFile } from "@/lib/files";
import { run } from "@/lib/run";
import { readPhone } from "@/lib/phone-rule";
import { notifyAdmin } from "@/lib/notify";

/** القيم التي قرأها النظام آلياً من ملف التأشيرة (لمعرفة ما عُدّل يدوياً في السجل) */
function visaOcr(fd: FormData): VisaOcr | null {
  try {
    const v = JSON.parse(str(fd.get("visaOcr")) || "null");
    return v && typeof v === "object" ? (v as VisaOcr) : null;
  } catch {
    return null;
  }
}

export async function supplierAction(fd: FormData) {
  const u = await requireSupplier();
  const actor = { name: actorName(u), kind: "supplier" as const };
  const id = str(fd.get("id"));
  const op = str(fd.get("op"));
  await run(`/supplier/requests/${id}`, async () => {
    switch (op) {
      case "umrah":
        await supplierMarkUmrah(id, u.account.id, actor);
        return "سُجّل أن الطلب دخل نظام العمرة. لا يمكن إلغاؤه بعد الآن.";
      case "issue": {
        const r = await db.visaRequest.findFirst({ where: { id, supplierId: u.account.id } });
        if (!r) throw new RuleError("الطلب غير موجود.");
        const number = str(fd.get("visaNumber"));
        const applicationNo = str(fd.get("visaApplicationNo"));
        const expiresAt = parseDate(fd.get("visaExpiresAt"));
        if (!number || !expiresAt) throw new RuleError("رقم التأشيرة وتاريخ انتهائها إلزاميان.");
        // الملف ملك العميل (حتى يقدر ينزّله) والمورّد يصل له عبر الطلب
        const fileId = await takeFile(fd, "visaFile", { owner: u.account.id, moveTo: r.accountId, label: "ملف التأشيرة", pdf: true, required: true });
        await supplierIssue(id, u.account.id, { fileId: fileId!, number, applicationNo, issuedAt: parseDate(fd.get("visaIssuedAt")), expiresAt, ocr: visaOcr(fd) }, actor);
        return "رُفعت التأشيرة.";
      }
      case "editVisa": {
        const r = await db.visaRequest.findFirst({ where: { id, supplierId: u.account.id } });
        if (!r) throw new RuleError("الطلب غير موجود.");
        const fileId = await takeFile(fd, "visaFile", { owner: u.account.id, moveTo: r.accountId, label: "ملف التأشيرة", pdf: true });
        await editVisa(id, { number: str(fd.get("visaNumber")), applicationNo: str(fd.get("visaApplicationNo")), issuedAt: parseDate(fd.get("visaIssuedAt")), expiresAt: parseDate(fd.get("visaExpiresAt")), fileId, ocr: visaOcr(fd) }, actor, u.account.id);
        return "حُفظ تعديل التأشيرة.";
      }
      case "reject":
        await supplierReject(id, u.account.id, str(fd.get("reason")), actor);
        return "سُجّل الرفض.";
      case "return":
        await supplierReturn(id, u.account.id, str(fd.get("reason")), actor);
        return "أُرجع الطلب لنُسُكَك للتصحيح.";
      default:
        throw new RuleError("إجراء غير معروف.");
    }
  });
}

/** رقم الجوال (واتساب) — يُستخدم للتواصل وإرسال التنبيهات لاحقاً */
export async function supplierProfileAction(fd: FormData) {
  const u = await requireSupplier();
  await run("/supplier/account", async () => {
    const phone = readPhone(fd.get("phone"), true, "رقم الجوال")!;
    await db.user.update({ where: { id: u.id }, data: { phone } });
    if (u.isOwner) await db.account.update({ where: { id: u.account.id }, data: { phone } });
    return "حُفظ رقم الجوال (واتساب).";
  });
}

export async function supplierPasswordAction(fd: FormData) {
  const u = await requireSupplier();
  await run("/supplier/account", async () => {
    const pw = str(fd.get("password"));
    if (u.passwordHash && !(await checkPassword(str(fd.get("current")), u.passwordHash))) throw new RuleError("كلمة المرور الحالية غير صحيحة.");
    if (pw.length < 8) throw new RuleError("كلمة المرور 8 أحرف على الأقل.");
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw) } });
    return "تغيّرت كلمة المرور.";
  });
}

/** المورّد يسعّر بنفسه: سعر شراء لكل جنسية (بالريال) يسري من تاريخ اليوم أو بعده */
export async function supplierPriceAction(fd: FormData) {
  const u = await requireSupplier();
  await run("/supplier/prices", async () => {
    const nationality = str(fd.get("nationality"));
    const service = serviceOf(fd.get("service"));
    if (!(u.account.services.length ? u.account.services : ["SD"]).includes(service)) throw new RuleError("هذه الخدمة غير مفعّلة لحسابك.");
    const amount = Number(str(fd.get("amount")));
    const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"); // نفس توقيت parseDate (UTC)
    const from = parseDate(fd.get("effectiveFrom")) ?? new Date();
    if (!(await db.nationality.findUnique({ where: { code: nationality } }))) throw new RuleError("اختر جنسية من القائمة.");
    if (!Number.isFinite(amount) || amount <= 0) throw new RuleError("أدخل سعراً صحيحاً أكبر من صفر.");
    if (from < today) throw new RuleError("تاريخ السريان لا يكون في الماضي.");
    const effectiveFrom = from < new Date() ? new Date() : from;
    const prev = await db.purchasePrice.findFirst({ where: { supplierId: u.account.id, service, nationality, currency: "SAR", active: true, effectiveFrom: { lte: new Date() } }, orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }] });
    await db.purchasePrice.create({ data: { supplierId: u.account.id, service, nationality, currency: "SAR", amount: amount.toFixed(2), effectiveFrom, createdBy: actorName(u), source: "supplier" } });
    const natName = (await db.nationality.findUnique({ where: { code: nationality } }))?.nameAr ?? nationality;
    await notifyAdmin("supplier_price", `${u.account.name} سعّر ${natName} (${SERVICES[service].short}): ${amount.toFixed(2)} SAR`, [
      `المورّد: ${u.account.name}`,
      `الجنسية: ${natName} (${nationality})`,
      `السعر الجديد: ${amount.toFixed(2)} SAR`,
      ...(prev ? [`السعر السابق: ${Number(prev.amount).toFixed(2)} SAR`] : []),
      `يسري من: ${effectiveFrom.toISOString().slice(0, 10)}`,
      `بواسطة: ${actorName(u)}`,
      "الطلبات المُسندة قبل تاريخ السريان تبقى بسعرها.",
    ], "/admin/pricing?t=supplier");
    return "حُفظ السعر. يُطبَّق على الطلبات التي تُسند لكم من تاريخ السريان.";
  });
}

/** المورّد يرفع ملفاً إضافياً على طلب محوّل له */
export async function supplierExtraFileAction(fd: FormData) {
  const u = await requireSupplier();
  const id = str(fd.get("id"));
  await run(`/supplier/requests/${id}`, async () => {
    const r = await db.visaRequest.findFirst({ where: { id, supplierId: u.account.id } });
    if (!r) throw new RuleError("الطلب غير موجود.");
    const fileId = await saveUpload(fd.get("file"), { ownerId: r.accountId, label: "الملف", pdf: true, required: true });
    await addExtraFile(id, fileId!, str(fd.get("label")), { name: actorName(u), kind: "supplier" });
    return "رُفع الملف.";
  });
}
