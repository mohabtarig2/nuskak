"use server";
import { Prisma } from "@prisma/client";
import { duplicateProblem } from "@/lib/reconcile";
import { fileMeta } from "@/lib/doc-checks";
import { db } from "@/lib/db";
import { actorName, can, hashPassword, randomPassword, requireCustomer } from "@/lib/auth";
import { addExtraFile, customerRequestCancel, customerResubmit, passportChecks, reopenAsDraft, RETURNABLE_FIELDS, RuleError, submitRequest } from "@/lib/requests";
import { saveUpload, takeFile } from "@/lib/files";
import { readApplicant, readElig, sources, toLatinDigits } from "@/lib/applicant";
import { parseDate, str } from "@/lib/format";
import { run } from "@/lib/run";
import { accessNote, sendAccessEmail } from "@/lib/password-reset";
import { getSettings, openServices, pilgrimsClosed } from "@/lib/settings";
import { isService } from "@/lib/services";
import { removeAccountLogo, setAccountLogo } from "@/lib/logo";
import { notifyAdmin } from "@/lib/notify";
import { currentRate, readLock } from "@/lib/rates";
import { readPhone } from "@/lib/phone-rule";
import { ALL_PERMISSIONS, type Permission } from "@/lib/permissions";
import { closeChanges } from "@/lib/contact-change";
import { cancelUnpaidGift, createGift, dropGiftDraft } from "@/lib/gifts";

const actor = async (u: Awaited<ReturnType<typeof requireCustomer>>) => ({ name: actorName(u), kind: "customer" as const });

/** إنشاء طلب جديد: مسودة، أو إرسال مباشر */
export async function createRequestAction(fd: FormData) {
  const u = await requireCustomer("submit");
  const intent = str(fd.get("intent"));
  const giftId = str(fd.get("giftId")) || null;
  await run(giftId ? `/portal/new?gift=${encodeURIComponent(giftId)}` : "/portal/new", async () => {
    if (u.account.kind === "PILGRIM") { const closed = await pilgrimsClosed(); if (closed) throw new RuleError(closed); }
    if (giftId && !(await db.gift.findFirst({ where: { id: giftId, claimedById: u.account.id, status: "CLAIMED" } }))) throw new RuleError("الإهداء غير موجود أو استُخدم.");
    const issues: string[] = [];
    const data = await readApplicant(fd, u.account.id, undefined, undefined, issues);
    if (isService(data.service) && !(await openServices(u.account)).includes(data.service)) throw new RuleError("هذه الخدمة غير مفعّلة لهذا الحساب.");
    if (!data.fullName || !data.passportNo || !data.nationality) throw new RuleError([...issues, "الاسم ورقم الجواز والجنسية مطلوبة حتى لحفظ المسودة."].join(" "));
    const r = await db.visaRequest.create({
      data: {
        ...(data as Prisma.VisaRequestUncheckedCreateInput),
        accountId: u.account.id, createdById: u.id, createdByName: u.name, giftId,
        fieldSources: sources(fd),
        ...readElig(fd, u.name, u.account.kind === "AGENCY" ? u.account.name : null),
      },
    });
    if (issues.length) return { to: `/portal/requests/${r.id}?error=${encodeURIComponent(issues.join(" ") + " (حُفظت باقي البيانات كمسودة — صحّح الحقل وأرسل)")}` };
    if (intent !== "submit") return { to: `/portal/requests/${r.id}`, ok: "حُفظت المسودة." };
    try {
      const to = await submitRequest(r.id, str(fd.get("currency")), await actor(u));
      return { to: `/portal/requests/${r.id}`, ok: to === "awaiting_balance" ? "أُرسل الطلب، وهو بانتظار شحن الرصيد." : "أُرسل الطلب وهو الآن قيد المراجعة." };
    } catch (e) {
      if (e instanceof RuleError) return { to: `/portal/requests/${r.id}?error=${encodeURIComponent(e.message + " (حُفظ كمسودة)")}` };
      throw e;
    }
  });
}

async function ownRequest(u: Awaited<ReturnType<typeof requireCustomer>>, id: string) {
  const r = await db.visaRequest.findFirst({ where: { id, accountId: u.account.id, ...(can(u, "all_requests") ? {} : { createdById: u.id }) } });
  if (!r) throw new RuleError("الطلب غير موجود.");
  return r;
}

/** تعديل مسودة أو طلب مُرجع (الحقول المحددة فقط) ثم إرسال / إعادة إرسال */
export async function updateRequestAction(fd: FormData) {
  const u = await requireCustomer("submit");
  const id = str(fd.get("id"));
  const intent = str(fd.get("intent"));
  const back = `/portal/requests/${id}`;
  await run(back, async () => {
    const r = await ownRequest(u, id);
    if (r.status !== "draft" && r.status !== "returned") throw new RuleError("لا يمكن تعديل الطلب في حالته الحالية.");
    const issues: string[] = [];
    const data = await readApplicant(fd, u.account.id, r.status === "returned" ? r.returnedFields : undefined, undefined, issues);
    const extra = r.status === "draft" ? readElig(fd, u.name, u.account.kind === "AGENCY" ? u.account.name : null) : {};
    await db.visaRequest.update({ where: { id }, data: { ...data, ...extra, fieldSources: sources(fd, r.fieldSources, Object.keys(data)) } });
    if (issues.length) return { to: `${back}?error=${encodeURIComponent(issues.join(" ") + " (حُفظت باقي التعديلات — صحّح الحقل وأرسل)")}` };
    if (intent === "submit" && r.status === "draft") {
      if (u.account.kind === "PILGRIM") { const closed = await pilgrimsClosed(); if (closed) throw new RuleError(closed + " (حُفظت التعديلات كمسودة)"); }
      const to = await submitRequest(id, str(fd.get("currency")), await actor(u));
      return to === "awaiting_balance" ? "أُرسل الطلب، وهو بانتظار شحن الرصيد." : "أُرسل الطلب وهو الآن قيد المراجعة.";
    }
    if (intent === "resubmit") {
      await customerResubmit(id, await actor(u));
      return "أُعيد إرسال الطلب للمراجعة.";
    }
    return "حُفظت التعديلات.";
  });
}

export async function requestCancelAction(fd: FormData) {
  const u = await requireCustomer("track");
  const id = str(fd.get("id"));
  await run(`/portal/requests/${id}`, async () => {
    const { giftId } = await ownRequest(u, id);
    const r = await customerRequestCancel(id, str(fd.get("reason")), await actor(u));
    if (r === "deleted") return { to: "/portal/requests", ok: "حُذفت المسودة." };
    return r === "cancelled" ? (giftId ? "أُلغي الطلب، والإهداء متاح لتقدّم به من جديد." : "أُلغي الطلب ورجع المبلغ لمحفظتك.") : "أُرسل طلب الإلغاء للإدارة.";
  });
}

/** العميل يرفع ملفاً إضافياً (مطلوب من الإدارة أو من عنده) */
export async function extraFileAction(fd: FormData) {
  const u = await requireCustomer("track");
  const id = str(fd.get("id"));
  await run(`/portal/requests/${id}#extra-files`, async () => {
    const r = await ownRequest(u, id);
    if (r.status === "cancelled") throw new RuleError("الطلب ملغي.");
    const fileId = await saveUpload(fd.get("file"), { ownerId: u.account.id, label: "الملف", pdf: true, required: true });
    await addExtraFile(id, fileId!, str(fd.get("label")), await actor(u), str(fd.get("slotId")) || null);
    return "رُفع الملف ووصل لزائرون.";
  });
}

/** علامة العميل على الطلب (لمن التأشيرة من عملاء الوكالة) */
export async function clientMarkAction(fd: FormData) {
  const u = await requireCustomer("track");
  const id = str(fd.get("id"));
  await run(`/portal/requests/${id}`, async () => {
    await ownRequest(u, id);
    await db.visaRequest.update({ where: { id }, data: { clientMark: str(fd.get("clientMark")).slice(0, 80) || null } });
    return "حُفظت العلامة.";
  });
}

/** فتح طلب ملغي/مرفوض كمسودة جديدة بنفس البيانات */
export async function reopenDraftAction(fd: FormData) {
  const u = await requireCustomer("submit");
  const id = str(fd.get("id"));
  await run(`/portal/requests/${id}`, async () => {
    await ownRequest(u, id);
    if (u.account.kind === "PILGRIM") { const closed = await pilgrimsClosed(); if (closed) throw new RuleError(closed); }
    const n = await reopenAsDraft(id, await actor(u));
    return { to: `/portal/requests/${n.id}`, ok: "فُتحت مسودة جديدة بنفس البيانات — راجعها ثم أرسل." };
  });
}

/** فحص سريع لرقم الجواز قبل الإرسال */
export async function checkPassportAction(passportNo: string) {
  await requireCustomer("submit");
  return passportChecks(db, passportNo.toUpperCase());
}

// ── الشحن ──

export async function topupAction(fd: FormData) {
  const u = await requireCustomer("topup");
  const currency = str(fd.get("currency"));
  const pay = str(fd.get("payCurrency"));
  const giftId = str(fd.get("gift")) || null;
  const back = `/portal/topup?${new URLSearchParams({ currency, pay, ...(giftId ? { gift: giftId } : {}), ...(Number(str(fd.get("amount"))) > 0 ? { amount: str(fd.get("amount")) } : {}) })}`;
  await run(back, async () => {
    if (!["SAR", "AED"].includes(currency)) throw new RuleError("اختر عملة المحفظة.");
    const amount = Number(str(fd.get("amount")));
    if (!(amount > 0)) throw new RuleError("اكتب المبلغ.");
    const recv = await db.receivingAccount.findFirst({ where: { id: str(fd.get("receivingAccountId")), active: true, currency: pay } });
    if (!recv) throw new RuleError("اختر الحساب اللي حوّلت عليه.");
    let payAmount = amount;
    let rateUsed: number | null = null;
    let rateLockedUntil: Date | null = null;
    let sdgConfirmedAt: Date | null = null;
    if (pay === "SDG") {
      if (fd.get("sdg_confirmed") !== "true") throw new RuleError("أكّد المبلغ بالجنيه قبل رفع الإشعار.");
      const s = await getSettings();
      const rate = await currentRate(currency, s);
      if (!rate.usable) throw new RuleError("الدفع بالجنيه مقفول مؤقتاً حتى يتحدّث سعر اليوم.");
      // السعر المثبّت: لو انتهت المدة أو أُلغي التثبيت يُعاد الحساب بالسعر الجديد
      const lock = await readLock(str(fd.get("lock")), u.account.id, s);
      rateUsed = lock ? lock.rate : rate.rate!;
      rateLockedUntil = lock ? lock.until : new Date(Date.now() + s.sdgLockHours * 36e5);
      payAmount = Math.round(amount * rateUsed);
      sdgConfirmedAt = new Date();
    } else if (pay !== currency) {
      throw new RuleError("حوّل بنفس عملة المحفظة، أو اختر الدفع بالجنيه.");
    }
    const receiptFileId = (await takeFile(fd, "receipt", { owner: u.account.id, label: "إشعار التحويل", pdf: true, required: true }))!;
    const transferRef = toLatinDigits(str(fd.get("transferRef"))).replace(/\s+/g, "").toUpperCase().slice(0, 60) || null;
    const dup = await duplicateProblem(receiptFileId, transferRef);
    if (dup) throw new RuleError(dup);
    await db.topUp.create({
      data: {
        accountId: u.account.id, currency, amount, payCurrency: pay, payAmount, rateUsed, rateLockedUntil, sdgConfirmedAt,
        receivingAccountId: recv.id, receiptFileId, createdByName: actorName(u), transferRef, payerName: str(fd.get("payerName")).slice(0, 120) || null,
      },
    });
    // قراءة الإيصال مسبقاً (للمطابقة في صفحة الاعتماد) — بدون انتظار
    fileMeta(receiptFileId, "receipt", true).catch(() => {});
    await notifyAdmin("topup_submitted", "إشعار شحن جديد (دفعية)", [
      `العميل: ${u.account.name}`, `المبلغ: ${amount} ${currency}`, ...(pay === "SDG" ? [`المحوَّل: ${payAmount} SDG بسعر ${rateUsed}`] : []),
      `حساب الاستلام: ${recv.bankName}`, `رفعه: ${actorName(u)}`,
    ], `/admin/topups?account=${u.account.id}`).catch((e) => console.error("[topup-notify]", e));
    if (giftId && (await db.gift.count({ where: { id: giftId, buyerId: u.account.id } }))) return { to: `/portal/gifts/${giftId}`, ok: "وصلنا إشعار التحويل. هديتك تجهز أول ما نعتمده." };
    return { to: "/portal/wallet", ok: "رُفع الإشعار. يزيد رصيدك بعد اعتماد الإدارة." };
  });
}

// ── إهداء العمرة ──

export async function createGiftAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/gifts/new", async () => {
    if (u.account.kind !== "PILGRIM") throw new RuleError("إهداء العمرة لحسابات المعتمرين.");
    if (fd.get("terms") !== "on") throw new RuleError("وافق على شرط الإهداء أولاً.");
    const one = (k: string, max: number) => str(fd.get(k)).replace(/\s+/g, " ").slice(0, max);
    const g = await createGift(u.account.id, {
      recipientName: one("recipientName", 80).toUpperCase(), greetName: one("greetName", 40), fromName: one("fromName", 40),
      message: str(fd.get("message")).replace(/\r\n/g, "\n").slice(0, 300), currency: str(fd.get("currency")),
    });
    await dropGiftDraft();
    return g.status === "READY" ? { to: `/portal/gifts/${g.id}`, ok: "الإهداء جاهز. أرسل الرابط لصاحبه." } : { to: `/portal/topup?currency=${g.currency}&gift=${g.id}`, ok: "حُفظت هديتك. باقي شحن الرصيد." };
  });
}

export async function cancelGiftAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/gifts", async () => {
    await cancelUnpaidGift(str(fd.get("id")), u.account.id);
    return "أُلغي الإهداء.";
  });
}

// ── الحساب البنكي للاسترجاع ──

export async function saveBankAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/bank", async () => {
    if (!u.isOwner && u.account.kind === "AGENCY") throw new RuleError("الحساب الرئيسي فقط يعدّل الحساب البنكي.");
    const bankName = str(fd.get("bankName"));
    const holderName = str(fd.get("holderName"));
    if (!bankName || !holderName) throw new RuleError("اسم البنك واسم صاحب الحساب مطلوبان.");
    await db.bankDetail.deleteMany({ where: { accountId: u.account.id } });
    await db.bankDetail.create({ data: { accountId: u.account.id, bankName, holderName, accountNumber: str(fd.get("accountNumber")) || null, iban: str(fd.get("iban")) || null, currency: str(fd.get("currency")) || "SAR" } });
    return "حُفظ الحساب البنكي.";
  });
}

// ── موظفو الوكيل ──

function readPerms(fd: FormData, u: Awaited<ReturnType<typeof requireCustomer>>) {
  // الموظف لا يقدر يعطي صلاحية أعلى من صلاحياته
  return ALL_PERMISSIONS.filter((p) => fd.get(`perm_${p}`) === "on" && can(u, p)) as Permission[];
}

export async function addStaffAction(fd: FormData) {
  const u = await requireCustomer("staff");
  await run("/portal/staff", async () => {
    if (u.account.kind !== "AGENCY") throw new RuleError("غير متاح.");
    const email = str(fd.get("email")).toLowerCase();
    const name = str(fd.get("name"));
    if (!email || !name) throw new RuleError("الاسم والبريد مطلوبان.");
    if (await db.user.findUnique({ where: { email } })) throw new RuleError("هذا البريد مستخدم.");
    const pw = randomPassword();
    const nu = await db.user.create({ data: { email, name, phone: readPhone(fd.get("phone")), accountId: u.account.id, permissions: readPerms(fd, u), passwordHash: await hashPassword(pw) } });
    return `أُضيف الموظف. ${accessNote(await sendAccessEmail(nu.id, "welcome", `${u.name} — ${u.account.name}`), email, pw)}`;
  });
}

export async function updateStaffAction(fd: FormData) {
  const u = await requireCustomer("staff");
  const id = str(fd.get("id"));
  await run("/portal/staff", async () => {
    const s = await db.user.findFirst({ where: { id, accountId: u.account.id, isOwner: false } });
    if (!s) throw new RuleError("الموظف غير موجود.");
    if (s.id === u.id) throw new RuleError("لا تعدّل صلاحياتك بنفسك.");
    const op = str(fd.get("op"));
    if (op === "toggle") {
      await db.user.update({ where: { id }, data: { active: !s.active } });
      if (s.active) await db.session.deleteMany({ where: { userId: id } });
      return s.active ? "عُطّل الموظف." : "فُعّل الموظف.";
    }
    if (op === "reset") {
      const pw = randomPassword();
      await db.user.update({ where: { id }, data: { passwordHash: await hashPassword(pw) } });
      await db.session.deleteMany({ where: { userId: id } });
      return accessNote(await sendAccessEmail(id, "reset"), s.email, pw, "reset");
    }
    await db.user.update({ where: { id }, data: { permissions: readPerms(fd, u) } });
    return "حُفظت الصلاحيات.";
  });
}

/** الوكيل (الحساب الرئيسي) يرفع شعار وكالته */
export async function logoAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/account", async () => {
    if (u.account.kind !== "AGENCY" || !u.isOwner) throw new RuleError("الحساب الرئيسي للوكالة فقط يغيّر الشعار.");
    if (str(fd.get("op")) === "remove") { await removeAccountLogo(u.account.id); return "حُذف الشعار."; }
    await setAccountLogo(u.account.id, fd.get("logoFile"));
    return "حُفظ شعار وكالتك.";
  });
}

/** بيانات فاتورة الوكيل لعملائه (اسم الشركة، التواصل، الهامش) */
export async function agencyInvoiceAction(fd: FormData) {
  const u = await requireCustomer();
  const { cleanColor } = await import("@/lib/agency-invoice");
  await run("/portal/account", async () => {
    if (u.account.kind !== "AGENCY" || !u.isOwner) throw new RuleError("الحساب الرئيسي للوكالة فقط يعدّل بيانات الفاتورة.");
    const name = str(fd.get("name"));
    if (!name) throw new RuleError("اكتب اسم الشركة كما يظهر في الفاتورة.");
    const email = str(fd.get("email")).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError("البريد غير صحيح.");
    const marginType = str(fd.get("marginType")) === "fixed" ? "fixed" : "pct";
    const margin = Number(toLatinDigits(str(fd.get("margin")) || "0"));
    if (!Number.isFinite(margin) || margin < 0) throw new RuleError("الهامش لازم يكون رقم موجب أو صفر.");
    if (marginType === "pct" && margin > 500) throw new RuleError("نسبة الهامش كبيرة جداً. راجعها.");
    const cfg = { name, phone: str(fd.get("phone")), email, address: str(fd.get("address")), taxNo: str(fd.get("taxNo")), note: str(fd.get("note")).slice(0, 300), marginType, margin, color: cleanColor(str(fd.get("color"))) };
    await db.account.update({ where: { id: u.account.id }, data: { invoiceCfg: cfg } });
    return "حُفظت بيانات فاتورة شركتك.";
  });
}

export async function changePasswordAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/account", async () => {
    const { checkPassword } = await import("@/lib/auth");
    const pw = str(fd.get("password"));
    if (u.passwordHash && !(await checkPassword(str(fd.get("current")), u.passwordHash))) throw new RuleError("كلمة المرور الحالية غير صحيحة.");
    if (pw.length < 8) throw new RuleError("كلمة المرور 8 أحرف على الأقل.");
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw) } });
    await closeChanges(u.id);
    return "تغيّرت كلمة المرور.";
  });
}

export async function markNotificationsReadAction() {
  const u = await requireCustomer();
  await db.notification.updateMany({ where: { accountId: u.account.id, read: false }, data: { read: true } });
  await run("/portal", async () => "");
}

// ─── الإشعارات ومتابعة الجوازات ──────────────────

const backTo = (fd: FormData, def: string) => {
  const b = str(fd.get("back"));
  return b.startsWith("/portal") ? b : def;
};

export async function notifySettingsAction(fd: FormData) {
  const u = await requireCustomer();
  if (!u.isOwner && u.account.kind !== "PILGRIM") throw new Error("forbidden");
  const { normPassport } = await import("@/lib/notify");
  const { waNumber } = await import("@/lib/channels");
  await run("/portal/notifications", async () => {
    const scope = str(fd.get("scope"));
    // الأحداث المعروضة في الصفحة: غير المعلَّم منها يتوقف
    const shown = str(fd.get("evs")).split(",").filter(Boolean);
    const muted = shown.filter((k) => fd.get(`ev_${k}`) !== "on");
    const channels = ["whatsapp", "email"].filter((c) => fd.get(`ch_${c}`) === "on");
    const em = str(fd.get("notifyEmail")).toLowerCase();
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) throw new RuleError("البريد غير صحيح.");
    if (scope !== "none" && !channels.length) throw new RuleError("اختر قناة واحدة على الأقل: واتساب أو البريد.");
    if (channels.includes("whatsapp") && !waNumber(u.account.phone)) throw new RuleError("رقم الحساب المسجّل غير صالح لواتساب. تواصل مع الإدارة لتحديثه بالصيغة الدولية.");
    if (channels.includes("email") && !(em || u.account.email)) throw new RuleError("اكتب البريد لاستلام الإشعارات.");
    await db.account.update({
      where: { id: u.account.id },
      data: {
        notifyScope: scope === "all" || scope === "selected" ? scope : "none",
        notifyLevel: "every",
        notifyMuted: muted,
        notifyChannels: channels,
        notifyWhatsapp: null,
        notifyEmail: em || null,
      },
    });
    const add = str(fd.get("add")).split(/[\s,،;]+/).map(normPassport).filter((p) => p.length >= 5);
    for (const p of add) await db.watchedPassport.upsert({ where: { accountId_passportNo: { accountId: u.account.id, passportNo: p } }, create: { accountId: u.account.id, passportNo: p }, update: {} });
    return add.length ? `حُفظت الإعدادات وأُضيف ${add.length} جواز للمتابعة.` : "حُفظت إعدادات الإشعارات.";
  });
}

/** متابعة جواز معيّن (زر الجرس) أو إلغاء متابعته */
export async function watchAction(fd: FormData) {
  const u = await requireCustomer("track");
  const { normPassport } = await import("@/lib/notify");
  await run(backTo(fd, "/portal/notifications"), async () => {
    const p = normPassport(str(fd.get("passportNo")));
    if (p.length < 5) throw new RuleError("رقم جواز غير صحيح.");
    const key = { accountId_passportNo: { accountId: u.account.id, passportNo: p } };
    if (str(fd.get("op")) === "remove") {
      await db.watchedPassport.deleteMany({ where: { accountId: u.account.id, passportNo: p } });
      return `أُوقفت متابعة الجواز ${p}.`;
    }
    await db.watchedPassport.upsert({ where: key, create: { accountId: u.account.id, passportNo: p }, update: {} });
    const acc = await db.account.findUnique({ where: { id: u.account.id }, select: { notifyScope: true } });
    return acc?.notifyScope === "none" ? `أُضيف ${p} للمتابعة. فعّل الإشعارات من صفحة «الإشعارات» عشان توصلك الرسائل.` : `تتابع الجواز ${p} الآن.`;
  });
}
