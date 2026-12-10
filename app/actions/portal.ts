"use server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { actorName, can, hashPassword, randomPassword, requireCustomer } from "@/lib/auth";
import { customerRequestCancel, customerResubmit, passportChecks, reopenAsDraft, RETURNABLE_FIELDS, RuleError, submitRequest } from "@/lib/requests";
import { takeFile } from "@/lib/files";
import { parseDate, str } from "@/lib/format";
import { run } from "@/lib/run";
import { accessNote, sendAccessEmail } from "@/lib/password-reset";
import { getSettings, pilgrimsClosed } from "@/lib/settings";
import { removeAccountLogo, setAccountLogo } from "@/lib/logo";
import { notifyAdmin } from "@/lib/notify";
import { currentRate, readLock } from "@/lib/rates";
import { ALL_PERMISSIONS, type Permission } from "@/lib/permissions";

const actor = async (u: Awaited<ReturnType<typeof requireCustomer>>) => ({ name: actorName(u), kind: "customer" as const });

/** يقرأ بيانات المتقدم من الفورم. allowed = الحقول المسموح تعديلها (عند الإرجاع) */
async function readApplicant(fd: FormData, ownerId: string, allowed?: string[]) {
  const ok = (k: string) => !allowed || allowed.includes(k);
  const data: Prisma.VisaRequestUpdateInput = {};
  const text = (k: "fullName" | "passportNo" | "birthPlace" | "issuer" | "occupation" | "maritalStatus" | "email" | "phone" | "gender") => {
    if (!ok(k) || !fd.has(k)) return;
    let v = str(fd.get(k));
    if (k === "fullName") v = v.toUpperCase().replace(/\s+/g, " ");
    if (k === "passportNo") v = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (k === "email") v = v.toLowerCase();
    (data as Record<string, unknown>)[k] = v;
  };
  (["fullName", "passportNo", "birthPlace", "issuer", "occupation", "maritalStatus", "email", "phone", "gender"] as const).forEach(text);
  for (const k of ["birthDate", "passportIssuedAt", "passportExpiry"] as const) if (ok(k) && fd.has(k)) (data as Record<string, unknown>)[k] = parseDate(fd.get(k));
  if (!allowed && fd.has("nationality")) data.nationality = str(fd.get("nationality"));
  if (ok("passportFileId")) {
    const id = await takeFile(fd, "passportFileId", { owner: ownerId, label: "صورة صفحة الجواز", pdf: true });
    if (id) data.passportFileId = id;
  }
  if (ok("photoFileId")) {
    const id = await takeFile(fd, "photoFileId", { owner: ownerId, label: "الصورة الشخصية" });
    if (id) data.photoFileId = id;
  }
  if (data.passportNo !== undefined && data.passportNo && !/^[A-Z0-9]{5,15}$/.test(String(data.passportNo))) throw new RuleError("رقم الجواز: أحرف وأرقام لاتينية فقط.");
  if (data.fullName !== undefined && data.fullName && !/^[A-Z' -]+$/.test(String(data.fullName))) throw new RuleError("الاسم الكامل بالأحرف اللاتينية كما في الجواز.");
  return data;
}

/** مصدر البيانات: ocr للحقول المقروءة من الجواز (وأكّدها المستخدم)، manual للباقي */
function sources(fd: FormData, prev?: unknown, changed?: string[]) {
  const out: Record<string, string> = { ...((prev as Record<string, string>) ?? {}) };
  const ocr = fd.get("ocr_confirm") === "true" ? str(fd.get("ocrFields")).split(",").filter(Boolean) : [];
  for (const k of changed ?? Object.keys(RETURNABLE_FIELDS).concat("nationality")) out[k] = ocr.includes(k) ? "ocr" : "manual";
  for (const k of ocr) out[k] = "ocr";
  return out;
}

function readElig(fd: FormData, u: Awaited<ReturnType<typeof requireCustomer>>) {
  const b = (k: string) => (fd.get(k) === "true" ? true : fd.get(k) === "false" ? false : null);
  return {
    eligDeported: b("elig_deported"),
    eligActiveVisa: b("elig_activeVisa"),
    eligAck: fd.get("elig_ack") === "true",
    eligAt: new Date(),
    eligByName: u.name,
    eligAgencyName: u.account.kind === "AGENCY" ? u.account.name : null,
  };
}

/** إنشاء طلب جديد: مسودة، أو إرسال مباشر */
export async function createRequestAction(fd: FormData) {
  const u = await requireCustomer("submit");
  const intent = str(fd.get("intent"));
  await run("/portal/new", async () => {
    if (u.account.kind === "PILGRIM") { const closed = await pilgrimsClosed(); if (closed) throw new RuleError(closed); }
    const data = await readApplicant(fd, u.account.id);
    if (!data.fullName || !data.passportNo || !data.nationality) throw new RuleError("الاسم ورقم الجواز والجنسية مطلوبة حتى لحفظ المسودة.");
    const r = await db.visaRequest.create({
      data: {
        ...(data as Prisma.VisaRequestUncheckedCreateInput),
        accountId: u.account.id, createdById: u.id, createdByName: u.name,
        fieldSources: sources(fd),
        ...readElig(fd, u),
      },
    });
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
    const data = await readApplicant(fd, u.account.id, r.status === "returned" ? r.returnedFields : undefined);
    const extra = r.status === "draft" ? readElig(fd, u) : {};
    await db.visaRequest.update({ where: { id }, data: { ...data, ...extra, fieldSources: sources(fd, r.fieldSources, Object.keys(data)) } });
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
    await ownRequest(u, id);
    const r = await customerRequestCancel(id, str(fd.get("reason")), await actor(u));
    if (r === "deleted") return { to: "/portal/requests", ok: "حُذفت المسودة." };
    return r === "cancelled" ? "أُلغي الطلب ورجع المبلغ لمحفظتك." : "أُرسل طلب الإلغاء للإدارة.";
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
  const back = `/portal/topup?currency=${currency}&pay=${pay}`;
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
    await db.topUp.create({
      data: {
        accountId: u.account.id, currency, amount, payCurrency: pay, payAmount, rateUsed, rateLockedUntil, sdgConfirmedAt,
        receivingAccountId: recv.id, receiptFileId, createdByName: actorName(u),
      },
    });
    await notifyAdmin("topup_submitted", "إشعار شحن جديد (دفعية)", [
      `العميل: ${u.account.name}`, `المبلغ: ${amount} ${currency}`, ...(pay === "SDG" ? [`المحوَّل: ${payAmount} SDG بسعر ${rateUsed}`] : []),
      `حساب الاستلام: ${recv.bankName}`, `رفعه: ${actorName(u)}`,
    ], `/admin/topups?account=${u.account.id}`).catch((e) => console.error("[topup-notify]", e));
    return { to: "/portal/wallet", ok: "رُفع الإشعار. يزيد رصيدك بعد اعتماد الإدارة." };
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
    const nu = await db.user.create({ data: { email, name, phone: str(fd.get("phone")) || null, accountId: u.account.id, permissions: readPerms(fd, u), passwordHash: await hashPassword(pw) } });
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

export async function changePasswordAction(fd: FormData) {
  const u = await requireCustomer();
  await run("/portal/account", async () => {
    const { checkPassword } = await import("@/lib/auth");
    const pw = str(fd.get("password"));
    if (u.passwordHash && !(await checkPassword(str(fd.get("current")), u.passwordHash))) throw new RuleError("كلمة المرور الحالية غير صحيحة.");
    if (pw.length < 8) throw new RuleError("كلمة المرور 8 أحرف على الأقل.");
    await db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(pw) } });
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
    const level = str(fd.get("level"));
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
        notifyLevel: level === "every" ? "every" : "final",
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
