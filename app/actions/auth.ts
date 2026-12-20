"use server";
import { redirect } from "next/navigation";
import { signupSource } from "@/lib/sources-server";
import { db } from "@/lib/db";
import { checkPassword, createSession, currentUser, destroySession, hashPassword, homeFor } from "@/lib/auth";
import { RuleError } from "@/lib/requests";
import { run } from "@/lib/run";
import { takeFile } from "@/lib/files";
import { str } from "@/lib/format";
import { consumeReset, findValidReset, peekReset, requestPasswordReset } from "@/lib/password-reset";
import { joinClosed, registerClosed } from "@/lib/settings";
import { joinAck, notifyAdmin } from "@/lib/notify";
import { readPhone } from "@/lib/phone-rule";
import { intlPhone } from "@/lib/phone";
import { logActivity } from "@/lib/activity";
import { contestNext } from "@/lib/contests";
import { claimGift, draftPath, forgetGift, pendingGift, rememberGift, saveGiftDraft } from "@/lib/gifts";

/** مسار داخل الموقع فقط */
const inside = (p: string) => /^\/(?![/\\])/.test(p);

/** next: صفحة مسابقة يرجع ليها بعد الخروج (عشان يجرّب التسجيل بـ Gmail) */
export async function logoutAction(fd?: FormData) {
  await destroySession();
  redirect(contestNext(fd instanceof FormData ? fd.get("next") : null) ?? "/login");
}

export async function loginAction(fd: FormData) {
  const email = str(fd.get("email")).toLowerCase();
  const password = str(fd.get("password"));
  const next = str(fd.get("next"));
  await run("/login", async () => {
    const u = await db.user.findUnique({ where: { email }, include: { account: true } });
    if (!u || !(await checkPassword(password, u.passwordHash))) {
      if (u) await logActivity(u.id, "login_failed");
      throw new RuleError("البريد أو كلمة المرور غير صحيحة.");
    }
    if (!u.active || (u.account && !u.account.active)) throw new RuleError("هذا الحساب معطّل. تواصل مع زائرون.");
    await createSession(u.id);
    await logActivity(u.id, "login");
    const pilgrim = u.account?.kind === "PILGRIM";
    const gift = pilgrim ? await pendingGift() : null;
    return { to: gift ?? (inside(next) ? next : (pilgrim ? await draftPath() : null) ?? homeFor(u)) };
  });
}

/** تسجيل ذاتي للمعتمر (B2C) */
export async function registerAction(fd: FormData) {
  const name = str(fd.get("name"));
  const email = str(fd.get("email")).toLowerCase();
  const phone = str(fd.get("phone"));
  const password = str(fd.get("password"));
  const next = str(fd.get("next"));
  await run(inside(next) ? `/register?next=${encodeURIComponent(next)}` : "/register", async () => {
    // من عنده هدية مدفوعة يفتح حساباً حتى لو التسجيل العام مقفول
    const gift = await pendingGift();
    const closed = gift || contestNext(next) ? null : await registerClosed();
    if (closed) throw new RuleError(closed);
    if (!name || !email || !phone) throw new RuleError("الاسم والبريد ورقم الهاتف مطلوبة.");
    const ph = readPhone(phone, true);
    if (password.length < 8) throw new RuleError("كلمة المرور 8 أحرف على الأقل.");
    if (await db.user.findUnique({ where: { email } })) throw new RuleError("هذا البريد مسجّل. سجّل الدخول.");
    const acc = await db.account.create({
      data: { kind: "PILGRIM", name, email, phone: ph, source: await signupSource(), users: { create: { email, name, phone: ph, passwordHash: await hashPassword(password), isOwner: true } } },
      include: { users: true },
    });
    await createSession(acc.users[0].id);
    return { to: gift ?? (inside(next) ? next : (await draftPath()) ?? "/portal"), ok: "أهلاً بك في زائرون." };
  });
}

/** المعتمر المسجّل بـ Google يُطلب منه رقم الهاتف مرة واحدة */
export async function savePhoneAction(fd: FormData) {
  const u = await currentUser();
  if (!u) redirect("/login");
  const phone = str(fd.get("phone"));
  await run("/portal/phone", async () => {
    const ph = readPhone(phone, true);
    await db.user.update({ where: { id: u.id }, data: { phone: ph } });
    // رقم الحساب = رقم واتساب الإشعارات: يُحفظ هنا مرة واحدة من صاحب الحساب، وتغييره بعدها من «حسابي» بتأكيد البريد
    const owner = u.isOwner || u.account?.kind === "PILGRIM";
    // رقم قديم بدون رمز دولة يُستبدل كمان
    if (u.accountId && owner) {
      const acc = await db.account.findUnique({ where: { id: u.accountId }, select: { phone: true } });
      if (!acc?.phone || intlPhone(acc.phone) === false) await db.account.update({ where: { id: u.accountId }, data: { phone: ph } });
    }
    return { to: (u.account?.kind === "PILGRIM" ? (await pendingGift()) ?? (await draftPath()) : null) ?? "/portal" };
  });
}

/** الزائر جهّز بطاقة: نحفظها ونوريه هي، والدخول من الصفحة البعدها */
export async function giftDraftAction(fd: FormData) {
  const one = (k: string) => str(fd.get(k)).replace(/\s+/g, " ").slice(0, 40);
  await run("/gift", async () => {
    await saveGiftDraft({ greetName: one("greetName"), fromName: one("fromName"), message: str(fd.get("message")).replace(/\r\n/g, "\n").slice(0, 300) });
    return { to: "/gift/ready" };
  });
}

/** من صفحة الهدية: استلام مباشر لو داخل، وإلا نحفظ الرابط ونوجّهه للتسجيل أو الدخول */
export async function giftStartAction(fd: FormData) {
  const code = str(fd.get("code"));
  const u = await currentUser();
  if (!u) {
    await rememberGift(code);
    redirect(str(fd.get("go")) === "login" ? "/login" : "/register");
  }
  await run(`/gift/${encodeURIComponent(code)}`, async () => {
    if (!u.account) throw new RuleError("الهدية تُستلم بحساب معتمر.");
    const g = await claimGift(code, u.account);
    await forgetGift();
    return { to: `/portal/new?gift=${g.id}`, ok: "استلمت الهدية. كمّل بيانات المعتمر ومستنداته." };
  });
}

/** فورم طلب انضمام الوكيل — الوكيل لا يسجّل بنفسه */
export async function joinAction(fd: FormData) {
  const type = str(fd.get("agencyType")) === "COMPANY" ? "COMPANY" : "FREELANCER";
  const back = `/join?type=${type}`;
  await run(back, async () => {
    const closed = await joinClosed();
    if (closed) throw new RuleError(closed);
    const get = (k: string) => str(fd.get(k));
    const need = ["name", "phone", "email", "country", "city", "monthlyVolume", "currency", ...(type === "COMPANY" ? ["contactName", "address", "crNumber"] : [])];
    for (const k of need) if (!get(k)) throw new RuleError("أكمل الحقول المطلوبة.");
    const ph = readPhone(get("phone"), true);
    const idFileId = type === "FREELANCER" ? await takeFile(fd, "idFile", { owner: null, label: "صورة الهوية أو الجواز", pdf: true, required: true, maxAgeHours: 24 }) : null;
    const crFileId = type === "COMPANY" ? await takeFile(fd, "crFile", { owner: null, label: "صورة السجل التجاري", pdf: true, required: true, maxAgeHours: 24 }) : null;
    const licenseFileId = type === "COMPANY" ? await takeFile(fd, "licenseFile", { owner: null, label: "ترخيص السياحة", pdf: true, maxAgeHours: 24 }) : null;
    await db.joinRequest.create({
      data: {
        agencyType: type, name: get("name"), contactName: get("contactName") || null, phone: ph!, email: get("email").toLowerCase(),
        country: get("country"), city: get("city"), address: get("address") || null, crNumber: get("crNumber") || null,
        monthlyVolume: get("monthlyVolume"), currency: get("currency"), source: get("source") || null, idFileId, crFileId, licenseFileId,
      },
    });
    const j = await db.joinRequest.findFirst({ where: { email: get("email").toLowerCase() }, orderBy: { createdAt: "desc" }, select: { id: true } });
    await notifyAdmin("join_request", `طلب انضمام جديد: ${get("name")}`, [
      `الوكالة: ${get("name")} (${type === "COMPANY" ? "شركة" : "فري لانسر"})`,
      ...(get("contactName") ? [`المسؤول: ${get("contactName")}`] : []),
      `البريد: ${get("email").toLowerCase()}`, `الهاتف: ${ph}`, `الدولة / المدينة: ${get("country")} — ${get("city")}`,
      `الحجم الشهري: ${get("monthlyVolume")} · العملة: ${get("currency")}`,
    ], j ? `/admin/join?id=${j.id}` : "/admin/join").catch((e) => console.error("[join-notify]", e));
    await joinAck(get("email").toLowerCase(), get("contactName") || get("name")).catch((e) => console.error("[join-ack]", e));
    return { to: "/join/done" };
  });
}

// ─── استعادة كلمة المرور ─────────────────────────────

const FORGOT_OK = "لو البريد مسجّل عندنا، حيوصلك رابط لتعيين كلمة مرور جديدة خلال دقائق. راجع صندوق الوارد والرسائل غير المرغوبة.";

export async function forgotAction(fd: FormData) {
  const email = str(fd.get("email"));
  await run("/forgot", async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new RuleError("اكتب بريداً إلكترونياً صحيحاً.");
    await requestPasswordReset(email);
    return { to: "/forgot", ok: FORGOT_OK };
  });
}

export async function resetAction(fd: FormData) {
  const token = str(fd.get("token"));
  const password = str(fd.get("password"));
  const confirm = str(fd.get("confirm"));
  const welcome = str(fd.get("welcome")) === "1";
  const back = `/reset?token=${encodeURIComponent(token)}${welcome ? "&welcome=1" : ""}`;
  await run(back, async () => {
    const r = await findValidReset(token);
    if (!r) throw new RuleError("الرابط منتهي أو مستخدم من قبل. اطلب رابطاً جديداً.");
    if (password.length < 8) throw new RuleError("كلمة المرور 8 أحرف على الأقل.");
    if (password !== confirm) throw new RuleError("كلمتا المرور غير متطابقتين.");
    try {
      await consumeReset(r.id, r.userId, await hashPassword(password));
    } catch {
      throw new RuleError("الرابط منتهي أو مستخدم من قبل. اطلب رابطاً جديداً.");
    }
    await logActivity(r.userId, welcome ? "activated" : "password_reset");
    return { to: "/login", ok: welcome ? "فُعّل حسابك. ادخل الآن بالبريد وكلمة المرور الجديدة." : "تم تعيين كلمة المرور الجديدة. ادخل بها الآن." };
  });
}

/** يُستدعى من المتصفح لما صفحة الرابط تفتح فعلاً (فاحصات البريد ما بتشغّل JS) — مرة واحدة لكل رابط */
export async function trackLinkOpenAction(token: string) {
  const r = await peekReset(str(token));
  if (!r) return;
  const seen = await db.activity.findFirst({ where: { userId: r.userId, type: "link_opened", createdAt: { gte: r.createdAt } } });
  if (seen) return;
  const detail = r.usedAt ? "الرابط مستخدم من قبل" : r.expiresAt < new Date() ? "الرابط كان منتهي الصلاحية" : null;
  await logActivity(r.userId, "link_opened", detail);
}
