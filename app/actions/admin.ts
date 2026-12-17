"use server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actorName, checkPassword, hashPassword, randomPassword, requireAdmin } from "@/lib/auth";
import {
  adminAssignSupplier, approveGiftName, adminDeliver, adminForward, adminIssue, setPrice, adminReject, adminReturn, cancelRequest, compensate, editVisa, processAwaiting, reopenAsDraft, resolveCancelRequest, transferRequest, askExtraFile, addExtraFile, removeExtraFile, submitRequest, RETURNABLE_FIELDS, RuleError, type VisaOcr,
} from "@/lib/requests";
import { addEntry } from "@/lib/wallet";
import { membershipConflict, priceEditConflicts } from "@/lib/pricing";
import { getSettings, openServices, serviceOn, setSettings, type Settings } from "@/lib/settings";
import { AE_FILES, cleanEid, EID_ERROR, EMIRATES, isService, serviceOf, SERVICE_KEYS, SERVICES } from "@/lib/services";
import { MARITAL } from "@/lib/options";
import { parseDate, str } from "@/lib/format";
import { run } from "@/lib/run";
import { saveUpload, takeFile } from "@/lib/files";
import { readApplicant, readElig, saudiMobile, sources, toLatinDigits } from "@/lib/applicant";
import { DEFAULT_STAFF_PERMISSIONS } from "@/lib/permissions";
import { accessNote, sendAccessEmail } from "@/lib/password-reset";
import { removeAccountLogo, setAccountLogo } from "@/lib/logo";
import { notifyAccount, notifyAdmin } from "@/lib/notify";
import { checkOtp, issueOtp, savePrivacy } from "@/lib/privacy";
import { readPhone } from "@/lib/phone-rule";
import { adminSetEmail } from "@/lib/contact-change";
import { mailSend } from "@/lib/channels";

async function admin() {
  const u = await requireAdmin();
  return { u, actor: { name: actorName(u), kind: "admin" as const } };
}

const num = (v: FormDataEntryValue | null) => {
  const n = Number(str(v));
  if (!(n > 0)) throw new RuleError("أدخل مبلغاً صحيحاً.");
  return n;
};

// ─── الطلبات ──────────────────────────────────────

export async function requestAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  const op = str(fd.get("op"));
  await run(`/admin/requests/${id}`, async () => {
    switch (op) {
      case "forward":
        await adminForward(id, str(fd.get("supplierId")), actor);
        return "حُوّل الطلب للمورّد.";
      case "return": {
        const preset = fd.getAll("preset").map(String).filter(Boolean);
        const custom = str(fd.get("reason"));
        const reason = [...preset, custom].filter(Boolean).join("، ");
        const fields = fd.getAll("fields").map(String);
        if (!fields.length) throw new RuleError("حدد الحقول أو الصور الناقصة.");
        await adminReturn(id, reason, fields, actor);
        return "أُرجع الطلب للوكيل.";
      }
      case "gift_name":
        await approveGiftName(id, actor);
        return "اعتُمد الاسم. كمّل الطلب.";
      case "reject": {
        await adminReject(id, str(fd.get("reason")), actor);
        const { giftId } = await db.visaRequest.findUniqueOrThrow({ where: { id }, select: { giftId: true } });
        return giftId ? "رُفض الطلب، والإهداء متاح لصاحبه ليقدّم من جديد." : "رُفض الطلب ورجع المبلغ كاملاً للمحفظة.";
      }
      case "cancel":
        await cancelRequest(id, str(fd.get("reason")), actor, str(fd.get("refund")) === "none" ? "none" : "full");
        return "أُلغي الطلب.";
      case "cancel_approve":
        await resolveCancelRequest(id, true, str(fd.get("response")), actor, str(fd.get("refund")) === "none" ? "none" : "full");
        return "اعتُمد الإلغاء.";
      case "cancel_decline":
        await resolveCancelRequest(id, false, str(fd.get("response")), actor);
        return "رُفض طلب الإلغاء.";
      case "issue": {
        const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
        const fileId = await takeFile(fd, "visaFile", { owner: null, moveTo: r.accountId, label: "ملف التأشيرة", pdf: true, required: true });
        let ocr: VisaOcr | null = null;
        try { ocr = JSON.parse(str(fd.get("visaOcr")) || "null"); } catch { ocr = null; }
        await adminIssue(id, { fileId: fileId!, number: str(fd.get("visaNumber")), applicationNo: str(fd.get("visaApplicationNo")), issuedAt: parseDate(fd.get("visaIssuedAt")), expiresAt: parseDate(fd.get("visaExpiresAt")), ocr }, str(fd.get("supplierChoice")) || "later", actor);
        return "صدرت التأشيرة ووصلت العميل.";
      }
      case "assign":
        await adminAssignSupplier(id, str(fd.get("supplierChoice")) || "later", actor);
        return "حُفظ إسناد التأشيرة.";
      case "sale_price":
      case "purchase_price": {
        const changed = await setPrice(id, op === "sale_price" ? "sale" : "purchase", Number(str(fd.get("amount"))), str(fd.get("reason")), actor);
        return changed ? "عُدّل السعر وسُوّي الفرق في الحساب." : "السعر لم يتغير.";
      }
      case "deliver":
        await adminDeliver(id, actor);
        return "سُلّمت التأشيرة للعميل.";
      case "compensate": {
        const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
        await compensate(r.accountId, str(fd.get("currency")) || r.currency || "SAR", num(fd.get("amount")), str(fd.get("reason")), actor, id);
        return "أُضيف التعويض للمحفظة.";
      }
      default:
        throw new RuleError("إجراء غير معروف.");
    }
  });
}

/** الإدارة تقدّم طلب تأشيرة باسم وكالة/معتمر — يُخصم من رصيد ذلك الحساب */
export async function adminNewRequestAction(fd: FormData) {
  const { actor } = await admin();
  const accountId = str(fd.get("accountId"));
  const intent = str(fd.get("intent"));
  await run(`/admin/requests/new?account=${accountId}`, async () => {
    const acc = await db.account.findUnique({ where: { id: accountId } });
    if (!acc || acc.kind === "SUPPLIER") throw new RuleError("اختر الوكالة أولاً.");
    const owner = (await db.user.findFirst({ where: { accountId, isOwner: true } })) ?? (await db.user.findFirst({ where: { accountId } }));
    if (!owner) throw new RuleError("هذا الحساب ما عنده مستخدم.");
    const issues: string[] = [];
    const data = await readApplicant(fd, null, undefined, acc.id, issues);
    if (isService(data.service) && !(await openServices(acc)).includes(data.service)) throw new RuleError("هذه الخدمة غير مفعّلة لهذا الحساب.");
    if (!data.fullName || !data.passportNo || !data.nationality) throw new RuleError([...issues, "الاسم ورقم الجواز والجنسية مطلوبة حتى لحفظ المسودة."].join(" "));
    const r = await db.visaRequest.create({
      data: {
        ...(data as Prisma.VisaRequestUncheckedCreateInput),
        accountId: acc.id, createdById: owner.id, createdByName: actor.name,
        fieldSources: sources(fd),
        ...readElig(fd, actor.name, acc.kind === "AGENCY" ? acc.name : null),
      },
    });
    await db.notification.create({ data: { accountId: acc.id, title: `قدّمت زائرون طلب تأشيرة باسمكم: ${r.fullName}`, body: intent === "submit" ? "يُخصم من رصيدكم حسب سعركم." : "محفوظ كمسودة.", link: `/portal/requests/${r.id}` } });
    if (issues.length) return { to: `/admin/requests/${r.id}?error=${encodeURIComponent(issues.join(" ") + " (حُفظت باقي البيانات كمسودة)")}` };
    if (intent !== "submit") return { to: `/admin/requests/${r.id}`, ok: `حُفظ كمسودة باسم ${acc.name}.` };
    try {
      const to = await submitRequest(r.id, str(fd.get("currency")), actor);
      return { to: `/admin/requests/${r.id}`, ok: to === "awaiting_balance" ? `أُرسل الطلب، لكن رصيد ${acc.name} لا يكفي — بانتظار الشحن.` : `أُرسل الطلب وخُصم من رصيد ${acc.name}.` };
    } catch (e) {
      if (e instanceof RuleError) return { to: `/admin/requests/${r.id}?error=${encodeURIComponent(e.message + " (حُفظ كمسودة)")}` };
      throw e;
    }
  });
}

/** إرسال مسودة من الإدارة (يُخصم من رصيد صاحب الطلب) */
export async function adminSubmitDraftAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    const to = await submitRequest(id, str(fd.get("currency")), actor);
    return to === "awaiting_balance" ? "أُرسل الطلب — بانتظار شحن رصيد الحساب." : "أُرسل الطلب وخُصم من رصيد الحساب.";
  });
}

/** نقل الطلب لحساب وكالة/معتمر آخر */
export async function transferRequestAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    const r = await transferRequest(id, str(fd.get("toAccountId")), actor);
    return `نُقل الطلب إلى ${r.to.name}.${r.money.length ? " " + r.money.join("، ") + "." : ""}`;
  });
}

/** ملفات إضافية: طلب ملف من العميل، رفع ملف، حذف */
export async function extraFileAdminAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  const op = str(fd.get("op"));
  await run(`/admin/requests/${id}#extra-files`, async () => {
    if (op === "ask") { await askExtraFile(id, str(fd.get("label")), str(fd.get("note")), actor); return "طُلب الملف من العميل ووصله إشعار."; }
    if (op === "remove") { await removeExtraFile(id, str(fd.get("rowId")), actor); return "حُذف الملف."; }
    const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
    const fileId = await saveUpload(fd.get("file"), { ownerId: r.accountId, label: "الملف", pdf: true, required: true });
    await addExtraFile(id, fileId!, str(fd.get("label")), actor, str(fd.get("slotId")) || null);
    return "رُفع الملف.";
  });
}

/** قوالب رسائل العميل (فاضي = النص الافتراضي) */
export async function templatesAction(fd: FormData) {
  await admin();
  await run("/admin/settings/messages", async () => {
    const { saveIntegration, EVENTS } = await import("@/lib/integrations");
    const out: Record<string, string> = {};
    for (const e of EVENTS) {
      const v = str(fd.get(`tpl_${e.key}`)).replace(/\r\n/g, "\n").slice(0, 1500);
      if (v) out[e.key] = v;
    }
    await saveIntegration("int.templates", out);
    return "حُفظت قوالب الرسائل.";
  });
}

export async function clientMarkAdminAction(fd: FormData) {
  await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    await db.visaRequest.update({ where: { id }, data: { clientMark: str(fd.get("clientMark")).slice(0, 80) || null } });
    return "حُفظت العلامة.";
  });
}

/** فتح طلب ملغي/مرفوض كمسودة جديدة باسم العميل بنفس البيانات */
export async function reopenDraftAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    const n = await reopenAsDraft(id, actor);
    return { to: `/admin/requests/${n.id}`, ok: "فُتحت مسودة جديدة بنفس البيانات وأُبلغ العميل." };
  });
}

/** الإدارة تصلح بيانات الطلب (مثلاً بعد «مُرجعة من المورّد») */
export async function editRequestAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
    if (!["under_review", "supplier_returned", "returned", "draft", "awaiting_balance"].includes(r.status)) throw new RuleError("لا يمكن تعديل البيانات في هذه الحالة.");
    const data: Record<string, unknown> = {};
    const changed: string[] = [];
    for (const k of ["fullName", "passportNo", "birthPlace", "issuer", "occupation", "maritalStatus", "email", "phone", "gender"]) {
      if (!fd.has(k)) continue;
      let v = str(fd.get(k));
      if (k === "fullName" || k === "passportNo") v = v.toUpperCase();
      if (v !== (r as Record<string, unknown>)[k]) { data[k] = v; changed.push(RETURNABLE_FIELDS[k]); }
    }
    for (const k of ["birthDate", "passportIssuedAt", "passportExpiry"]) {
      if (!fd.has(k)) continue;
      const v = parseDate(fd.get(k));
      if (v?.getTime() !== ((r as Record<string, unknown>)[k] as Date | null)?.getTime()) { data[k] = v; changed.push(RETURNABLE_FIELDS[k]); }
    }
    const pf = await takeFile(fd, "passportFileId", { owner: null, moveTo: r.accountId, label: "صورة الجواز", pdf: true });
    if (pf) { data.passportFileId = pf; changed.push(RETURNABLE_FIELDS.passportFileId); }
    const ph = await takeFile(fd, "photoFileId", { owner: null, moveTo: r.accountId, label: "الصورة الشخصية" });
    if (ph) { data.photoFileId = ph; changed.push(RETURNABLE_FIELDS.photoFileId); }
    // الضامن
    if (fd.has("guarantorIdNo")) {
      const v = toLatinDigits(str(fd.get("guarantorIdNo"))).replace(/\D/g, "") || null;
      if (v && !/^[12]\d{9}$/.test(v)) throw new RuleError("رقم هوية/إقامة الضامن: 10 أرقام تبدأ بـ 1 أو 2.");
      if (v !== r.guarantorIdNo) { data.guarantorIdNo = v; changed.push(RETURNABLE_FIELDS.guarantorIdNo); }
    }
    if (fd.has("guarantorPhone")) {
      const v = saudiMobile(str(fd.get("guarantorPhone")));
      if (v === false) throw new RuleError("جوال الضامن: رقم سعودي مثل 05XXXXXXXX.");
      if (v !== r.guarantorPhone) { data.guarantorPhone = v; changed.push(RETURNABLE_FIELDS.guarantorPhone); }
    }
    const gf = await takeFile(fd, "guarantorIdFileId", { owner: null, moveTo: r.accountId, label: "صورة هوية الضامن", pdf: true });
    if (gf) { data.guarantorIdFileId = gf; changed.push(RETURNABLE_FIELDS.guarantorIdFileId); }
    // الإقامة الإماراتية
    if (fd.has("eidNo")) {
      const v = cleanEid(str(fd.get("eidNo")));
      if (v === false) throw new RuleError(EID_ERROR);
      if (v !== r.eidNo) { data.eidNo = v; changed.push(RETURNABLE_FIELDS.eidNo); }
    }
    if (fd.has("eidExpiry")) {
      const v = parseDate(fd.get("eidExpiry"));
      if (v?.getTime() !== r.eidExpiry?.getTime()) { data.eidExpiry = v; changed.push(RETURNABLE_FIELDS.eidExpiry); }
    }
    if (fd.has("emirate")) {
      const v = str(fd.get("emirate"));
      const e = EMIRATES.includes(v) ? v : null;
      if (e !== r.emirate) { data.emirate = e; changed.push(RETURNABLE_FIELDS.emirate); }
    }
    for (const f of AE_FILES) {
      const id2 = await takeFile(fd, f.key, { owner: null, moveTo: r.accountId, label: f.label, pdf: true });
      if (id2) { data[f.key] = id2; changed.push(f.label); }
    }
    if (!changed.length) return "لا توجد تغييرات.";
    const sources = { ...((r.fieldSources as Record<string, string>) ?? {}) };
    for (const k of Object.keys(data)) sources[k] = "admin";
    await db.visaRequest.update({ where: { id }, data: { ...data, fieldSources: sources } });
    await db.statusEvent.create({ data: { requestId: id, action: "edited", reason: `عُدّل: ${changed.join("، ")}`, actorName: actor.name, actorKind: "admin", internal: true } });
    return "حُفظت التعديلات.";
  });
}

/** تعديل بيانات تأشيرة صادرة — كل تغيير يدخل سجل التأشيرة */
export async function editVisaAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  await run(`/admin/requests/${id}`, async () => {
    const r = await db.visaRequest.findUniqueOrThrow({ where: { id } });
    const fileId = await takeFile(fd, "visaFile", { owner: null, moveTo: r.accountId, label: "ملف التأشيرة", pdf: true });
    let ocr: VisaOcr | null = null;
    try { ocr = JSON.parse(str(fd.get("visaOcr")) || "null"); } catch { ocr = null; }
    await editVisa(id, { number: str(fd.get("visaNumber")), applicationNo: str(fd.get("visaApplicationNo")), issuedAt: parseDate(fd.get("visaIssuedAt")), expiresAt: parseDate(fd.get("visaExpiresAt")), fileId, ocr }, actor);
    return "حُفظ تعديل التأشيرة.";
  });
}

// ─── الشحن ────────────────────────────────────────

export async function topupReviewAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  const approve = str(fd.get("op")) === "approve";
  await run("/admin/topups", async () => {
    const t = await db.$transaction(async (tx) => {
      const t = await tx.topUp.findUniqueOrThrow({ where: { id }, include: { receivingAccount: true } });
      if (t.status !== "PENDING") throw new RuleError("الإشعار تمت مراجعته من قبل.");
      if (!approve) {
        const reason = str(fd.get("reason"));
        if (!reason) throw new RuleError("سبب الرفض إلزامي.");
        await tx.topUp.update({ where: { id }, data: { status: "REJECTED", reviewReason: reason, reviewedByName: actor.name, reviewedAt: new Date() } });
        return { t, approved: false as const, reason, credited: 0 };
      }
      // الأدمن يقدر يعدّل المبلغ المعتمد (مثلاً بعد انتهاء تثبيت سعر الجنيه)
      const credited = fd.get("amount") ? num(fd.get("amount")) : Number(t.amount);
      await tx.topUp.update({ where: { id }, data: { status: "APPROVED", amount: credited, reviewedByName: actor.name, reviewedAt: new Date(), reviewReason: str(fd.get("note")) || null } });
      const note = t.payCurrency === "SDG" ? `${Number(t.payAmount)} SDG بسعر ${Number(t.rateUsed)} — ${t.receivingAccount.bankName}` : t.receivingAccount.bankName;
      await addEntry(tx, { accountId: t.accountId, currency: t.currency, amount: credited, type: "TOPUP", topupId: t.id, actorName: actor.name, note });
      return { t, approved: true as const, reason: "", credited };
    });
    if (t.approved) {
      await processAwaiting(t.t.accountId);
      await notifyAccount(t.t.accountId, "topup_approved", "اعتُمد الشحن", [`المبلغ المضاف: ${t.credited} ${t.t.currency}`, `حساب الاستلام: ${t.t.receivingAccount.bankName}`, "رصيدك محدّث، والطلبات المنتظرة للرصيد بتكمل تلقائياً."], "/portal/wallet").catch((e) => console.error("[topup-notify]", e));
    } else {
      await notifyAccount(t.t.accountId, "topup_rejected", "رُفض إشعار الشحن", [`المبلغ: ${Number(t.t.amount)} ${t.t.currency}`, `السبب: ${t.reason}`, "تقدر ترفع إشعاراً جديداً من صفحة الشحن."], "/portal/wallet").catch((e) => console.error("[topup-notify]", e));
    }
    return approve ? "اعتُمد الشحن وزاد الرصيد." : "رُفض الإشعار.";
  });
}

/** السوق قفز فجأة: إلغاء تثبيت السعر لكل الشحنات المعلّقة */
export async function unlockSdgAction() {
  await admin();
  await run("/admin/rates", async () => {
    await db.setting.upsert({ where: { key: "sdgUnlockedAt" }, create: { key: "sdgUnlockedAt", value: Date.now() }, update: { value: Date.now() } });
    const pending = await db.topUp.findMany({ where: { status: "PENDING", payCurrency: "SDG" }, select: { id: true, accountId: true } });
    await db.topUp.updateMany({ where: { id: { in: pending.map((p) => p.id) } }, data: { rateLockedUntil: new Date() } });
    const accounts = [...new Set(pending.map((p) => p.accountId))];
    const agencies = await db.account.findMany({ where: { kind: { in: ["AGENCY", "PILGRIM"] }, active: true }, select: { id: true } });
    for (const a of new Set([...accounts, ...agencies.map((x) => x.id)])) {
      await db.notification.create({ data: { accountId: a, title: "تغيّر سعر الجنيه", body: "أُلغي تثبيت السعر. تأكد من المبلغ الجديد قبل التحويل.", link: "/portal/topup?pay=SDG" } });
    }
    return `أُلغي تثبيت السعر لـ ${pending.length} شحنة معلّقة ووصل التنبيه للعملاء.`;
  });
}

export async function setRateAction(fd: FormData) {
  const { actor } = await admin();
  await run("/admin/rates", async () => {
    const market = num(fd.get("marketRate"));
    const margin = Number(str(fd.get("marginPct")));
    if (!(margin >= 0 && margin < 50)) throw new RuleError("هامش الأمان بين 0 و 50%.");
    for (const base of ["SAR", "AED"]) {
      const m = base === "SAR" ? market : Number(str(fd.get("marketRateAED"))) || null;
      if (!m) continue;
      await db.exchangeRate.create({ data: { base, marketRate: m, marginPct: margin, rate: Math.round(m * (1 + margin / 100) * 100) / 100, createdBy: actor.name } });
    }
    await setSettings({ sdgMarginPct: margin });
    return "حُدّث سعر الجنيه. كل أسعار الجنيه تُحسب منه الآن.";
  });
}

// ─── الحسابات ─────────────────────────────────────

export async function accountAction(fd: FormData) {
  const { actor } = await admin();
  const id = str(fd.get("id"));
  const op = str(fd.get("op"));
  const back = str(fd.get("back")) || `/admin/accounts/${id}`;
  await run(back, async () => {
    const acc = await db.account.findUniqueOrThrow({ where: { id } });
    const log = (action: string, reason?: string) => db.accountEvent.create({ data: { accountId: id, action, reason, actorName: actor.name } });
    switch (op) {
      case "toggle": {
        const reason = str(fd.get("reason"));
        if (acc.active && !reason) throw new RuleError("سبب التعطيل إلزامي.");
        await db.account.update({ where: { id }, data: { active: !acc.active, disabledReason: acc.active ? reason : null } });
        if (acc.active) await db.session.deleteMany({ where: { user: { accountId: id } } });
        await log(acc.active ? "disabled" : "enabled", reason || undefined);
        return acc.active ? "عُطّل الحساب وكل موظفيه. الطلبات القائمة تكمل عادي." : "فُعّل الحساب.";
      }
      case "user_toggle": {
        const uid = str(fd.get("userId"));
        const usr = await db.user.findFirstOrThrow({ where: { id: uid, accountId: id } });
        await db.user.update({ where: { id: uid }, data: { active: !usr.active } });
        if (usr.active) await db.session.deleteMany({ where: { userId: uid } });
        await log(usr.active ? "user_disabled" : "user_enabled", usr.email);
        return usr.active ? "عُطّل المستخدم." : "فُعّل المستخدم.";
      }
      case "reset": {
        const uid = str(fd.get("userId"));
        const usr = await db.user.findFirstOrThrow({ where: { id: uid, accountId: id } });
        const pw = randomPassword();
        await db.user.update({ where: { id: uid }, data: { passwordHash: await hashPassword(pw) } });
        await db.session.deleteMany({ where: { userId: uid } });
        await log("password_reset", usr.email);
        return accessNote(await sendAccessEmail(uid, "reset"), usr.email, pw, "reset");
      }
      case "user_email": {
        const usr = await db.user.findFirstOrThrow({ where: { id: str(fd.get("userId")), accountId: id }, include: { account: true } });
        const email = str(fd.get("email")).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError("اكتب بريداً إلكترونياً صحيحاً.");
        if (fd.get("checked") !== "on") throw new RuleError("أكّد إنك اتأكدت من هوية صاحب الحساب.");
        await adminSetEmail(usr, email);
        await log("user_email", `${usr.email} ← ${email}`);
        const sent = await sendAccessEmail(usr.id, "reset");
        return sent.status === "sent" ? `تغيّر البريد، وأُرسل على ${email} رابط لتعيين كلمة مرور جديدة.` : "تغيّر البريد، لكن ما قدرنا نرسل رابط كلمة المرور. خليه يستخدم «نسيت كلمة المرور؟».";
      }
      case "group_add": {
        const groupId = str(fd.get("groupId"));
        const conflict = await membershipConflict(id, groupId);
        if (conflict) throw new RuleError(conflict);
        await db.groupMember.create({ data: { groupId, accountId: id } });
        const g = await db.pricingGroup.findUnique({ where: { id: groupId } });
        await log("group_added", g?.name);
        return "أُضيف للقروب. طلباته الجديدة تتسعّر بسعر القروب.";
      }
      case "group_remove": {
        const groupId = str(fd.get("groupId"));
        await db.groupMember.delete({ where: { groupId_accountId: { groupId, accountId: id } } });
        const g = await db.pricingGroup.findUnique({ where: { id: groupId } });
        await log("group_removed", g?.name);
        return "أُخرج من القروب.";
      }
      case "special_price": {
        await db.salePrice.create({
          data: { scope: "AGENT", accountId: id, service: serviceOf(fd.get("service")), nationality: str(fd.get("nationality")), currency: str(fd.get("currency")), amount: num(fd.get("amount")), effectiveFrom: parseDate(fd.get("effectiveFrom")) ?? new Date(), createdBy: actor.name },
        });
        return "حُفظ السعر الخاص.";
      }
      case "services": {
        if (acc.kind === "PILGRIM") throw new RuleError("خدمات المعتمرين تُحدَّد من الإعدادات.");
        const list = SERVICE_KEYS.filter((k) => fd.get("svc_" + k));
        await db.account.update({ where: { id }, data: { services: list } });
        await log("services", list.map((k) => SERVICES[k].label).join("، "));
        const names = list.map((k) => SERVICES[k].label).join(" + ");
        if (acc.kind === "SUPPLIER") return list.length ? `المورّد صار يستلم: ${names}.` : "المورّد ما بيستلم أي خدمة حالياً.";
        return list.length ? `خدمات الوكيل: ${names}.` : "قُفلت كل الخدمات لهذا الوكيل — ما بيقدر يقدّم طلبات جديدة.";
      }
      case "adjust": {
        const amount = Number(str(fd.get("amount")));
        const reason = str(fd.get("reason"));
        if (!amount || !reason) throw new RuleError("المبلغ والسبب مطلوبان.");
        const type = str(fd.get("type")) === "COMPENSATION" ? "COMPENSATION" : acc.kind === "SUPPLIER" ? "PAYMENT" : "ADJUSTMENT";
        await db.$transaction((tx) => addEntry(tx, { accountId: id, currency: str(fd.get("currency")), amount, type, actorName: actor.name, note: reason }));
        await log("ledger_" + type.toLowerCase(), `${amount} ${str(fd.get("currency"))} — ${reason}`);
        if (acc.kind !== "SUPPLIER") await processAwaiting(id);
        return "سُجّلت الحركة.";
      }
      case "add_user": {
        const email = str(fd.get("email")).toLowerCase();
        const name = str(fd.get("name"));
        if (!email || !name) throw new RuleError("الاسم والبريد مطلوبان.");
        if (await db.user.findUnique({ where: { email } })) throw new RuleError("البريد مستخدم.");
        const pw = randomPassword();
        const owner = !(await db.user.count({ where: { accountId: id, isOwner: true } }));
        const nu = await db.user.create({ data: { email, name, phone: readPhone(fd.get("phone")), accountId: id, isOwner: owner, permissions: owner ? [] : DEFAULT_STAFF_PERMISSIONS, passwordHash: await hashPassword(pw) } });
        return `أُنشئ المستخدم. ${accessNote(await sendAccessEmail(nu.id, "welcome", "إدارة زائرون"), email, pw)}`;
      }
      case "supplier_link": {
        const link = str(fd.get("supplierLink"));
        if (!["PORTAL", "NUSKAK_API", "CUSTOM_API"].includes(link)) throw new RuleError("طريقة ربط غير صحيحة.");
        await db.account.update({ where: { id }, data: { supplierLink: link as "PORTAL" } });
        await log("supplier_link", link);
        return "حُفظت طريقة الربط. الطلبات القائمة تكمل بالطريقة اللي بدأت بيها.";
      }
      case "logo": {
        await setAccountLogo(id, fd.get("logoFile"));
        return "حُفظ الشعار.";
      }
      case "logo_remove": {
        await removeAccountLogo(id);
        return "حُذف الشعار.";
      }
      case "info": {
        await db.account.update({ where: { id }, data: { name: str(fd.get("name")) || acc.name, phone: readPhone(fd.get("phone")), email: str(fd.get("email")) || null, city: str(fd.get("city")) || null, country: str(fd.get("country")) || null } });
        return "حُفظت البيانات.";
      }
      default:
        throw new RuleError("إجراء غير معروف.");
    }
  });
}

/** إنشاء حساب: وكيل (من طلب انضمام أو مباشرة) أو مورّد */
export async function createAccountAction(fd: FormData) {
  const { actor } = await admin();
  const kind = str(fd.get("kind")) === "SUPPLIER" ? "SUPPLIER" : "AGENCY";
  const joinId = str(fd.get("joinId"));
  const back = joinId ? `/admin/join?id=${joinId}` : kind === "SUPPLIER" ? "/admin/suppliers" : "/admin/accounts/new";
  await run(back, async () => {
    const name = str(fd.get("name"));
    const email = str(fd.get("email")).toLowerCase();
    const userName = str(fd.get("userName")) || str(fd.get("contactName")) || name;
    if (!name || !email) throw new RuleError("الاسم والبريد مطلوبان.");
    if (await db.user.findUnique({ where: { email } })) throw new RuleError("البريد مستخدم لحساب آخر.");
    const groups = fd.getAll("groups").map(String).filter(Boolean);
    const pw = randomPassword();
    const acc = await db.account.create({
      data: {
        kind, name, email, phone: readPhone(fd.get("phone")), contactName: str(fd.get("contactName")) || null,
        country: str(fd.get("country")) || null, city: str(fd.get("city")) || null,
        agencyType: kind === "AGENCY" ? (str(fd.get("agencyType")) === "COMPANY" ? "COMPANY" : "FREELANCER") : null,
        // الوكيل الجديد تصله إشعارات طلباته بالبريد من أول يوم (يقدر يغيّرها من إعدادات الإشعارات)
        ...(kind === "AGENCY" ? { notifyScope: "all" as const, notifyLevel: "every" as const, notifyChannels: ["email", "whatsapp"], notifyEmail: email } : {}),
        users: { create: { email, name: userName, phone: readPhone(fd.get("phone")), isOwner: true, passwordHash: await hashPassword(pw) } },
      },
    });
    for (const g of groups) {
      const conflict = await membershipConflict(acc.id, g);
      if (conflict) throw new RuleError(conflict);
      await db.groupMember.create({ data: { groupId: g, accountId: acc.id } });
    }
    await db.accountEvent.create({ data: { accountId: acc.id, action: "created", actorName: actor.name } });
    if (joinId) await db.joinRequest.update({ where: { id: joinId }, data: { status: "ACCEPTED", accountId: acc.id } });
    const to = kind === "SUPPLIER" ? `/admin/suppliers/${acc.id}` : `/admin/accounts/${acc.id}`;
    const owner = await db.user.findUniqueOrThrow({ where: { email } });
    return { to, ok: `أُنشئ الحساب. ${accessNote(await sendAccessEmail(owner.id, "welcome"), email, pw)}` };
  });
}

export async function joinStatusAction(fd: FormData) {
  await admin();
  const id = str(fd.get("id"));
  await run(`/admin/join?id=${id}`, async () => {
    const status = str(fd.get("status"));
    if (!["NEW", "CONTACTED", "REJECTED"].includes(status)) throw new RuleError("حالة غير صحيحة.");
    await db.joinRequest.update({ where: { id }, data: { status: status as "NEW", adminNote: str(fd.get("note")) || undefined } });
    return "حُدّثت الحالة.";
  });
}

// ─── القروبات والأسعار ───────────────────────────

export async function groupAction(fd: FormData) {
  const { actor } = await admin();
  const op = str(fd.get("op"));
  const id = str(fd.get("id"));
  await run(id ? `/admin/groups/${id}` : "/admin/groups", async () => {
    if (op === "create") {
      const name = str(fd.get("name"));
      if (!name) throw new RuleError("اسم القروب مطلوب.");
      if (await db.pricingGroup.findUnique({ where: { name } })) throw new RuleError("الاسم مستخدم.");
      const g = await db.pricingGroup.create({ data: { name } });
      return { to: `/admin/groups/${g.id}`, ok: "أُنشئ القروب. حدد تسعيرته وأضف الوكلاء." };
    }
    if (op === "price") {
      const nationality = str(fd.get("nationality"));
      const currency = str(fd.get("currency"));
      const clashes = await priceEditConflicts(id, nationality, currency);
      if (clashes.length) throw new RuleError(`التعديل ممنوع: وكلاء في قروب آخر يسعّر نفس الجنسية والعملة: ${clashes.join("، ")}`);
      await db.salePrice.create({ data: { scope: "GROUP", groupId: id, nationality, currency, amount: num(fd.get("amount")), effectiveFrom: parseDate(fd.get("effectiveFrom")) ?? new Date(), createdBy: actor.name } });
      return "حُفظت تسعيرة القروب، وتطبّق على كل وكلائه.";
    }
    if (op === "add") {
      const accountId = str(fd.get("accountId"));
      const conflict = await membershipConflict(accountId, id);
      if (conflict) throw new RuleError(conflict);
      await db.groupMember.create({ data: { groupId: id, accountId } });
      return "أُضيف الوكيل.";
    }
    if (op === "remove") {
      await db.groupMember.delete({ where: { groupId_accountId: { groupId: id, accountId: str(fd.get("accountId")) } } });
      return "أُخرج الوكيل. طلباته الجديدة تتسعّر بسعره الخاص أو الافتراضي.";
    }
    if (op === "rename") {
      await db.pricingGroup.update({ where: { id }, data: { name: str(fd.get("name")) } });
      return "حُفظ الاسم.";
    }
    throw new RuleError("إجراء غير معروف.");
  });
}

export async function priceAction(fd: FormData) {
  const { actor } = await admin();
  const target = str(fd.get("target"));
  await run(`/admin/pricing?t=${target}`, async () => {
    const nationality = str(fd.get("nationality"));
    const currency = str(fd.get("currency"));
    const amount = num(fd.get("amount"));
    const effectiveFrom = parseDate(fd.get("effectiveFrom")) ?? new Date();
    const service = serviceOf(fd.get("service"));
    if (!nationality || !currency) throw new RuleError("الجنسية والعملة مطلوبتان.");
    if (target === "supplier") {
      const supplierId = str(fd.get("supplierId"));
      if (!supplierId) throw new RuleError("اختر المورّد.");
      const sup = await db.account.findUnique({ where: { id: supplierId }, select: { name: true, services: true } });
      if (!sup?.services.includes(service)) throw new RuleError(`المورّد «${sup?.name ?? ""}» غير مفعّل لخدمة «${SERVICES[service].label}». فعّلها له من صفحته (قسم الخدمات) أولاً.`);
      await db.purchasePrice.create({ data: { supplierId, service, nationality, currency, amount, effectiveFrom, createdBy: actor.name } });
      return `حُفظ سعر الشراء. ${await natReadiness(nationality, service)}`;
    }
    const scope = str(fd.get("scope"));
    if (scope === "GROUP") {
      const groupId = str(fd.get("groupId"));
      const clashes = await priceEditConflicts(groupId, nationality, currency, service);
      if (clashes.length) throw new RuleError(`التعديل ممنوع: ${clashes.join("، ")}`);
      await db.salePrice.create({ data: { scope: "GROUP", groupId, service, nationality, currency, amount, effectiveFrom, createdBy: actor.name } });
    } else if (scope === "AGENT") {
      const accountId = str(fd.get("accountId"));
      if (!accountId) throw new RuleError("اختر الوكيل.");
      await db.salePrice.create({ data: { scope: "AGENT", accountId, service, nationality, currency, amount, effectiveFrom, createdBy: actor.name } });
    } else if (scope === "DEFAULT" || scope === "PILGRIM") {
      await db.salePrice.create({ data: { scope, service, nationality, currency, amount, effectiveFrom, createdBy: actor.name } });
    } else throw new RuleError("اختر نوع السعر.");
    return `حُفظ سعر البيع. ${await natReadiness(nationality, service)}`;
  });
}

/** بعد حفظ سعر: هل الجنسية ظاهرة في الخدمة؟ ولو لا، شنو الناقص */
async function natReadiness(code: string, service: "SD" | "AE") {
  const n = await db.nationality.findUnique({ where: { code } });
  if (!n) return "";
  const label = SERVICES[service].label;
  if (service === "AE" ? n.enabledAe : n.enabled) return `الجنسية ظاهرة للعملاء في «${label}».`;
  const [buy, sell] = await Promise.all([
    db.purchasePrice.count({ where: { nationality: code, service, active: true } }),
    db.salePrice.count({ where: { nationality: code, service, active: true } }),
  ]);
  const missing = [!sell ? "سعر بيع" : "", !buy ? "سعر شراء من المورّد" : ""].filter(Boolean);
  return missing.length
    ? `⚠ ${n.nameAr} لسه ما بتظهر للعملاء في «${label}» — ناقص: ${missing.join(" و")}، وبعدها فعّلها من الإعدادات ← الجنسيات.`
    : `⚠ ${n.nameAr} جاهزة لكن لسه موقوفة في «${label}» — فعّلها من الإعدادات ← الجنسيات عشان تظهر للعملاء.`;
}

// ─── حسابات الاستلام والإعدادات ──────────────────

/** تعديل أو حذف سعر بيع/شراء قائم. الطلبات المُرسلة لا تتأثر لأن سعرها مثبّت عليها. */
export async function priceEditAction(fd: FormData) {
  const { actor } = await admin();
  const target = str(fd.get("target")) === "supplier" ? "supplier" : "sale";
  const id = str(fd.get("id"));
  const op = str(fd.get("op"));
  await run(`/admin/pricing?t=${target}`, async () => {
    if (!id) throw new RuleError("السعر غير موجود.");
    const by = `${actor.name} (تعديل)`;
    if (op === "disable" || op === "enable") {
      const active = op === "enable";
      if (target === "supplier") await db.purchasePrice.update({ where: { id }, data: { active } });
      else await db.salePrice.update({ where: { id }, data: { active } });
      return active ? "فُعّل السعر ورجع يدخل في التسعير." : "عُطّل السعر. بيفضل محفوظ وتقدر ترجّعه متين ما عايز.";
    }
    const amount = num(fd.get("amount"));
    if (!(Number(amount) > 0)) throw new RuleError("اكتب سعراً صحيحاً أكبر من صفر.");
    const effectiveFrom = parseDate(fd.get("effectiveFrom"));
    const data = { amount, ...(effectiveFrom ? { effectiveFrom } : {}), createdBy: by };
    if (target === "supplier") await db.purchasePrice.update({ where: { id }, data: { ...data, source: "admin" } });
    else await db.salePrice.update({ where: { id }, data });
    return "عُدّل السعر. الطلبات المُرسلة قبل كدا تبقى بسعرها القديم.";
  });
}

export async function receivingAction(fd: FormData) {
  await admin();
  const op = str(fd.get("op"));
  await run("/admin/receiving", async () => {
    if (op === "toggle") {
      const a = await db.receivingAccount.findUniqueOrThrow({ where: { id: str(fd.get("id")) } });
      await db.receivingAccount.update({ where: { id: a.id }, data: { active: !a.active } });
      return a.active ? "أُوقف الحساب. يختفي من شاشة الشحن وتبقى الشحنات السابقة في الكشوف." : "فُعّل الحساب.";
    }
    const type = str(fd.get("type")) || str(fd.get("typeOther"));
    const data = {
      type, currency: str(fd.get("currency")), bankName: str(fd.get("bankName")), holderName: str(fd.get("holderName")),
      accountNumber: str(fd.get("accountNumber")) || null, iban: str(fd.get("iban")) || null, branch: str(fd.get("branch")) || null,
      phone: readPhone(fd.get("phone")), note: str(fd.get("note")) || null,
    };
    if (!data.type || !data.currency || !data.bankName || !data.holderName) throw new RuleError("النوع والعملة والاسم وصاحب الحساب مطلوبة.");
    if (!data.accountNumber && !data.iban && !data.phone) throw new RuleError("أدخل رقم الحساب أو IBAN أو رقم الهاتف.");
    const id = str(fd.get("id"));
    if (id) await db.receivingAccount.update({ where: { id }, data });
    else await db.receivingAccount.create({ data });
    return "حُفظ حساب الاستلام.";
  });
}

export async function settingsAction(fd: FormData) {
  await admin();
  await run("/admin/settings", async () => {
    const n = (k: string) => Number(str(fd.get(k)));
    const patch: Partial<Settings> = {
      returnDeadlineDays: n("returnDeadlineDays") || 7,
      ...(fd.has("minPassportMonths") ? { minPassportMonths: Math.max(0, Math.min(24, Math.round(n("minPassportMonths")) || 0)) } : {}),
      ...(fd.has("visaExpiryRemindDays") ? { visaExpiryRemindDays: Math.max(0, Math.min(60, Math.round(n("visaExpiryRemindDays")) || 0)) } : {}),
      directCancelBeforeSupplier: fd.get("directCancelBeforeSupplier") === "on",
      manualDelivery: fd.get("manualDelivery") === "on",
      customerInvoiceOn: fd.get("customerInvoiceOn") === "on",
      agencyInvoiceOn: fd.get("agencyInvoiceOn") === "on",
      sdgLockHours: n("sdgLockHours") || 6,
      sdgStaleHours: n("sdgStaleHours") || 30,
      accountsWhatsapp: str(fd.get("accountsWhatsapp")),
      defaultOccupation: str(fd.get("defaultOccupation")).slice(0, 80),
      defaultMaritalStatus: MARITAL.includes(str(fd.get("defaultMaritalStatus"))) ? str(fd.get("defaultMaritalStatus")) : "",
    };
    await setSettings(patch);
    return "حُفظت الإعدادات.";
  });
}

/** فتح/إيقاف استقبال المعتمرين */
export async function pilgrimsAction(fd: FormData) {
  await admin();
  await run("/admin/settings", async () => {
    const open = fd.get("pilgrimsOpen") === "on";
    const msg = str(fd.get("pilgrimsClosedMsg")).slice(0, 300);
    await setSettings({ pilgrimsOpen: open, registerOpen: fd.get("registerOpen") === "on", joinOpen: fd.get("joinOpen") === "on", homeMode: str(fd.get("homeMode")) === "landing" ? "landing" : "login", ...(msg ? { pilgrimsClosedMsg: msg } : {}) });
    return "حُفظت إعدادات التسجيل والاستقبال.";
  });
}

/** الخدمات: فتح وقفل كل خدمة للمنصة، وتفعيلها أو قفلها لكل الوكلاء دفعة واحدة */
export async function servicesAction(fd: FormData) {
  const { actor } = await admin();
  await run("/admin/settings", async () => {
    const op = str(fd.get("op"));
    if (op === "residence") {
      await setSettings({ minResidenceMonths: Math.max(0, Math.min(24, Math.round(Number(str(fd.get("minResidenceMonths")))) || 0)) });
      return "حُفظت مدة الإقامة.";
    }
    const k = str(fd.get("service"));
    if (!isService(k)) throw new RuleError("خدمة غير معروفة.");
    const label = SERVICES[k].label;
    if (op === "platform") {
      const s = await getSettings();
      const on = !serviceOn(s, k);
      await setSettings({ servicesOn: { ...s.servicesOn, [k]: on } });
      return on ? `فُتحت «${label}» للمنصة. تظهر للوكلاء المفعّلة لهم.` : `قُفلت «${label}» للمنصة كلها. الطلبات القائمة تكمل عادي.`;
    }
    if (op === "agents_on" || op === "agents_off") {
      const on = op === "agents_on";
      const ids = (await db.account.findMany({ where: { kind: "AGENCY", ...(on ? { NOT: { services: { has: k } } } : { services: { has: k } }) }, select: { id: true, services: true } }));
      for (const a of ids) {
        await db.account.update({ where: { id: a.id }, data: { services: on ? [...a.services, k] : a.services.filter((x) => x !== k) } });
        await db.accountEvent.create({ data: { accountId: a.id, action: "services", reason: `${on ? "فُعّلت" : "قُفلت"} «${label}» (لكل الوكلاء)`, actorName: actor.name } });
      }
      return `${on ? "فُعّلت" : "قُفلت"} «${label}» لـ ${ids.length} وكيل.`;
    }
    throw new RuleError("عملية غير معروفة.");
  });
}

export async function nationalityAction(fd: FormData) {
  await admin();
  await run("/admin/settings", async () => {
    const code = str(fd.get("code")).toUpperCase();
    if (str(fd.get("op")) === "toggle") {
      const service = serviceOf(fd.get("service"));
      const n = await db.nationality.findUniqueOrThrow({ where: { code } });
      const on = service === "AE" ? n.enabledAe : n.enabled;
      if (!on) {
        // لا تظهر للعملاء قبل ما يكون لها سعر شراء وسعر بيع في نفس الخدمة
        const [buy, sell] = await Promise.all([db.purchasePrice.count({ where: { nationality: code, service, active: true } }), db.salePrice.count({ where: { nationality: code, service, active: true } })]);
        if (!buy || !sell) throw new RuleError(`أضف سعر شراء وسعر بيع لهذه الجنسية في خدمة «${SERVICES[service].label}» قبل تفعيلها.`);
      }
      await db.nationality.update({ where: { code }, data: service === "AE" ? { enabledAe: !on } : { enabled: !on } });
      return `${on ? "أُوقفت" : "فُعّلت"} الجنسية في «${SERVICES[service].label}».`;
    }
    const nameAr = str(fd.get("nameAr"));
    if (!/^[A-Z]{2,3}$/.test(code) || !nameAr) throw new RuleError("الرمز (حرفان أو ثلاثة) والاسم مطلوبان.");
    await db.nationality.upsert({ where: { code }, create: { code, nameAr }, update: { nameAr } });
    return "حُفظت الجنسية (غير مفعّلة).";
  });
}

export async function adminUserAction(fd: FormData) {
  const { u } = await admin();
  await run("/admin/settings", async () => {
    if (str(fd.get("op")) === "toggle") {
      const id = str(fd.get("id"));
      if (id === u.id) throw new RuleError("لا تعطّل حسابك.");
      const a = await db.user.findFirstOrThrow({ where: { id, role: "ADMIN" } });
      await db.user.update({ where: { id }, data: { active: !a.active } });
      if (a.active) await db.session.deleteMany({ where: { userId: id } });
      return a.active ? "عُطّل المشرف." : "فُعّل المشرف.";
    }
    const email = str(fd.get("email")).toLowerCase();
    const name = str(fd.get("name"));
    if (!email || !name) throw new RuleError("الاسم والبريد مطلوبان.");
    if (await db.user.findUnique({ where: { email } })) throw new RuleError("البريد مستخدم.");
    const pw = randomPassword();
    const nu = await db.user.create({ data: { email, name, role: "ADMIN", passwordHash: await hashPassword(pw) } });
    return `أُضيف المشرف. ${accessNote(await sendAccessEmail(nu.id, "welcome"), email, pw)}`;
  });
}

export async function markAdminNotificationsAction() {
  await admin();
  await db.notification.updateMany({ where: { accountId: null, read: false }, data: { read: true } });
  await run("/admin", async () => "");
}

export async function adminPasswordAction(fd: FormData) {
  const { u } = await admin();
  await run("/admin/settings", async () => {
    const pw = str(fd.get("password"));
    if (pw.length < 10) throw new RuleError("كلمة مرور المشرف 10 أحرف على الأقل.");
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw) } });
    return "تغيّرت كلمة المرور.";
  });
}

export type _ = Prisma.Decimal;

// ─── الإعدادات المتقدمة: واتساب، البريد، n8n، الإشعارات ─────

const ADV = "/admin/settings/advanced";

export async function advancedAction(fd: FormData) {
  const { u } = await admin();
  const { getIntegrations, saveIntegration, ADMIN_EVENTS, ADMIN_CHANNELS, CHANNELS, CUSTOMER_EVENTS } = await import("@/lib/integrations");
  const { mailSend, hookSend } = await import("@/lib/channels");
  const op = str(fd.get("op"));
  const on = (k: string) => fd.get(k) === "on";
  const tab = op === "outbox_retry" ? "log" : op === "admin_alerts" ? "notify" : op.split("_")[0];
  await run(`${ADV}?tab=${tab}`, async () => {
    const c = await getIntegrations();
    const url = (k: string) => {
      const v = str(fd.get(k)).replace(/\/+$/, "");
      if (v && !/^https?:\/\/[^\s]+$/i.test(v)) throw new RuleError("الرابط لازم يبدأ بـ https://");
      return v;
    };
    switch (op) {
      case "whatsapp": {
        const instance = str(fd.get("instance")).replace(/[^\w-]/g, "") || "nuskak";
        // الخادم الداخلي الجاهز: لا نخزن رابطه ومفتاحه (يبقيان من بيئة النشر)
        const keep = c.whatsapp.preset && url("url") === c.whatsapp.url && !str(fd.get("apiKey"));
        await saveIntegration("int.whatsapp", { enabled: on("enabled"), url: keep ? "" : url("url"), apiKey: keep ? "" : str(fd.get("apiKey")) || c.whatsapp.apiKey, instance });
        return "حُفظ إعداد واتساب.";
      }
      case "email": {
        const port = Number(str(fd.get("port"))) || 465;
        await saveIntegration("int.email", {
          enabled: on("enabled"), host: str(fd.get("host")), port, secure: on("secure"), user: str(fd.get("user")),
          pass: str(fd.get("pass")) || c.email.pass, fromEmail: str(fd.get("fromEmail")), fromName: str(fd.get("fromName")) || "زائرون",
          replyTo: str(fd.get("replyTo")), senders: c.email.senders,
        });
        return "حُفظ إعداد البريد.";
      }
      case "email_test": {
        const to = str(fd.get("to"));
        await mailSend(c.email, to, "رسالة تجربة من زائرون", "إعداد البريد يعمل بنجاح. هكذا ستظهر رسائل المنصة لعملائك.", { kicker: "تجربة", tone: "success", facts: [["أرسلها", u.name], ["المرسِل", c.email.fromEmail || c.email.user]] }).catch((e) => { throw new RuleError(e.message); });
        return `أُرسلت رسالة تجربة إلى ${to}.`;
      }
      case "webhook": {
        const keepHook = c.webhook.preset && url("url") === c.webhook.url && !str(fd.get("secret"));
        await saveIntegration("int.webhook", { enabled: on("enabled"), url: keepHook ? "" : url("url"), secret: keepHook ? "" : str(fd.get("secret")) || c.webhook.secret });
        return "حُفظ ربط n8n.";
      }
      case "google": {
        const clientId = str(fd.get("clientId"));
        if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId)) throw new RuleError("Client ID لازم ينتهي بـ .apps.googleusercontent.com");
        const next = { enabled: on("enabled"), clientId, clientSecret: str(fd.get("clientSecret")) || c.google.clientSecret };
        if (!next.clientSecret) throw new RuleError("أدخل Client secret.");
        const { checkGoogleKeys } = await import("@/lib/google");
        const bad = next.enabled ? await checkGoogleKeys(next) : null;
        if (bad) throw new RuleError(bad);
        await saveIntegration("int.google", next);
        return next.enabled ? "المفتاحان سليمان، والدخول بـ Google شغّال." : "حُفظ، والدخول بـ Google موقوف.";
      }
      case "webhook_test": {
        await hookSend(c.webhook, { event: "test", label: "تجربة", at: new Date().toISOString(), by: u.name }).catch((e) => { throw new RuleError(e.message); });
        return "وصل n8n حدث التجربة ✓";
      }
      case "notify": {
        const matrix = Object.fromEntries(CUSTOMER_EVENTS.map((e) => [e.key, CHANNELS.map((ch) => ch.key).filter((ch) => on(`cm_${e.key}_${ch}`))]));
        await saveIntegration("int.notify", {
          mode: str(fd.get("mode")) === "all" ? "all" : "custom", matrix,
          // events: الأحداث اللي يقدر العميل يشترك فيها (حدث بدون أي قناة = مقفول)
          events: Object.fromEntries(CUSTOMER_EVENTS.map((e) => [e.key, matrix[e.key].length > 0])),
          attachVisa: on("attachVisa"),
        });
        return "حُفظت إشعارات العملاء.";
      }
      case "admin_alerts": {
        const email = str(fd.get("email")).toLowerCase();
        const whatsapp = str(fd.get("whatsapp"));
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError("بريد المدير غير صحيح.");
        if (whatsapp) readPhone(whatsapp, false, "واتساب المدير");
        await saveIntegration("int.admin", {
          email, whatsapp: whatsapp ? readPhone(whatsapp, false, "واتساب المدير") ?? "" : "",
          mode: str(fd.get("mode")) === "all" ? "all" : "custom",
          matrix: Object.fromEntries(ADMIN_EVENTS.map((e) => [e.key, ADMIN_CHANNELS.map((ch) => ch.key).filter((ch) => on(`am_${e.key}_${ch}`))])),
          channels: ["email", "whatsapp"].filter((k) => ADMIN_EVENTS.some((e) => on(`am_${e.key}_${k}`))),
          events: Object.fromEntries(ADMIN_EVENTS.map((e) => [e.key, ADMIN_CHANNELS.some((ch) => on(`am_${e.key}_${ch.key}`))])),
        });
        return "حُفظت تنبيهات الإدارة.";
      }
      case "outbox_retry": {
        const id = str(fd.get("id"));
        await db.outboxMessage.update({ where: { id }, data: { status: "pending", nextAt: new Date(), error: null } });
        const { kickOutbox } = await import("@/lib/notify");
        kickOutbox(200);
        return "أُعيدت للإرسال.";
      }
      default:
        throw new RuleError("عملية غير معروفة.");
    }
  });
}

// ─── الإشعارات المخصصة ─────────────────────────

export async function broadcastAction(fd: FormData) {
  const { u } = await admin();
  const { sendBroadcast, AUDIENCES } = await import("@/lib/broadcast");
  await run("/admin/notifications", async () => {
    const audience = str(fd.get("audience"));
    if (!AUDIENCES.some((a) => a.key === audience)) throw new RuleError("اختر المستلمين.");
    const r = await sendBroadcast({
      title: str(fd.get("title")).slice(0, 120),
      body: str(fd.get("body")).slice(0, 2000),
      link: str(fd.get("link")),
      audience: audience as never,
      accountId: str(fd.get("accountId")) || null,
      channels: fd.getAll("channels").map(String),
      fromEmail: str(fd.get("fromEmail")) || null,
      actorName: actorName(u),
    });
    return `أُرسل الإعلان لـ ${r.accounts} حساب${r.messages ? ` — ${r.messages} رسالة في طريقها` : ""}${r.skipped ? ` (${r.skipped} بدون رقم أو بريد صالح)` : ""}.`;
  });
}

// ─── الخصوصية: الحذف التلقائي (يحتاج كلمة المرور + رمز البريد) ───

export async function privacyCodeAction() {
  const { u } = await admin();
  await run("/admin/privacy", async () => {
    const { getIntegrations, activeChannels } = await import("@/lib/integrations");
    const cfg = await getIntegrations();
    if (!activeChannels(cfg).includes("email")) throw new RuleError("فعّل البريد من الإعدادات المتقدمة أولاً — الرمز يصل على بريدك.");
    const code = await issueOtp(u.id);
    await mailSend(cfg.email, u.email, "رمز تأكيد إعدادات الخصوصية — زائرون", [
      `رمز التأكيد: ${code}`, "", "طُلب هذا الرمز لتغيير إعداد «الحذف التلقائي للمستندات» في زائرون.", "صالح 10 دقائق. لو ما طلبته أنت، غيّر كلمة المرور فوراً.",
    ].join("\n"), { tone: "warning" });
    return { to: "/admin/privacy?sent=1#confirm", ok: `أرسلنا رمزاً من 6 أرقام إلى ${u.email.replace(/^(.{2}).*(@.*)$/, "$1•••$2")}.` };
  });
}

export async function privacySaveAction(fd: FormData) {
  const { u, actor } = await admin();
  await run("/admin/privacy?sent=1#confirm", async () => {
    const months = Math.round(Number(str(fd.get("months"))));
    if (!(months >= 1 && months <= 60)) throw new RuleError("المدة بين 1 و 60 شهراً.");
    if (!(await checkPassword(str(fd.get("password")), u.passwordHash))) throw new RuleError("كلمة المرور غير صحيحة.");
    const bad = await checkOtp(u.id, str(fd.get("code")));
    if (bad) throw new RuleError(bad);
    const enabled = fd.get("enabled") === "on";
    await savePrivacy({ enabled, months, includeVisa: fd.get("includeVisa") === "on", includeExtra: fd.get("includeExtra") === "on" }, actor.name);
    await notifyAdmin("privacy", enabled ? "تفعيل الحذف التلقائي للمستندات" : "إيقاف الحذف التلقائي للمستندات", [`بواسطة: ${actor.name}`, `المدة: ${months} شهر`], "/admin/privacy").catch(() => {});
    return { to: "/admin/privacy", ok: enabled ? "فُعّل الحذف التلقائي. أول تشغيل خلال ساعة." : "أُوقف الحذف التلقائي." };
  });
}

/** إظهار إهداء العمرة للعملاء أو إخفاؤه (المدفوع يبقى شغالاً) */
export async function giftsOnAction(fd: FormData) {
  await admin();
  await run("/admin/gifts", async () => {
    const on = fd.get("on") === "1";
    await setSettings({ giftsOn: on });
    return on ? "الإهداء مفتوح للعملاء." : "أُخفي الإهداء.";
  });
}
