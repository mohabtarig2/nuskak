"use server";
import { db } from "@/lib/db";
import { checkPassword, currentUser, requireCustomer } from "@/lib/auth";
import { cancelChange, closeChanges, confirmChange, confirmPhoneCode, pendingChanges, requestChange, sendPhoneCode } from "@/lib/contact-change";
import { logActivity } from "@/lib/activity";
import { readPhone } from "@/lib/phone-rule";
import { RuleError } from "@/lib/requests";
import { intlPhone } from "@/lib/phone";
import { toLatinDigits } from "@/lib/applicant";
import { str } from "@/lib/format";
import { run } from "@/lib/run";

const BACK = "/portal/account";

/** الاسم يتغير مباشرة بكلمة المرور، والهاتف بكود واتساب، والبريد برابطين */
export async function saveProfileAction(fd: FormData) {
  const u = await requireCustomer();
  await run(BACK, async () => {
    const name = str(fd.get("name")).replace(/\s+/g, " ").slice(0, 80);
    const email = str(fd.get("email")).toLowerCase();
    const phone = readPhone(fd.get("phone"));
    if (!name) throw new RuleError("اكتب اسمك.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) throw new RuleError("اكتب بريداً إلكترونياً صحيحاً.");
    const newEmail = email === u.email ? null : email;
    const newPhone = !phone || phone === (u.phone ? intlPhone(u.phone) : null) ? null : phone;
    const newName = name !== u.name;
    if (!newEmail && !newPhone && !newName) return "ما في شي اتغير.";
    if (u.passwordHash && !(await checkPassword(str(fd.get("current")), u.passwordHash))) throw new RuleError("كلمة المرور غير صحيحة، فما اتغير شي.");
    const said: string[] = [];
    // بدون كلمة مرور (Google): رابط البريد أولاً، والكود بعده
    const coded = newPhone && u.passwordHash ? await sendPhoneCode(u, newPhone) : false;
    if (coded) said.push("أرسلنا كود على واتساب الرقم الجديد، اكتبه تحت.");
    const viaMail = coded ? null : newPhone;
    if (newEmail || viaMail) {
      await requestChange(u, { email: newEmail, phone: viaMail });
      said.push(`أرسلنا رابط التأكيد إلى ${u.email}.`);
    }
    if (said.length) await logActivity(u.id, "contact_request");
    if (newName) {
      await db.user.update({ where: { id: u.id }, data: { name } });
      if (u.account.kind === "PILGRIM") await db.account.update({ where: { id: u.account.id }, data: { name } });
    }
    return [...(newName ? ["حُفظ الاسم."] : []), ...said].join(" ");
  });
}

export async function phoneCodeAction(fd: FormData) {
  const u = await requireCustomer();
  await run(BACK, async () => {
    if (fd.get("op") === "resend") {
      const p = (await pendingChanges(u.id)).phone;
      if (!p?.phone) throw new RuleError("الطلب انتهى. اكتب الرقم من جديد واحفظ.");
      if (!(await sendPhoneCode(u, p.phone))) throw new RuleError("واتساب زائرون متوقف حالياً. جرّب لاحقاً.");
      return "أرسلنا كود جديد.";
    }
    await confirmPhoneCode(u, toLatinDigits(str(fd.get("code"))).replace(/\D/g, ""));
    await logActivity(u.id, "phone_changed");
    return "تأكد رقمك وتغيّر.";
  });
}

export async function dropChangeAction() {
  const u = await requireCustomer();
  await run(BACK, async () => {
    await closeChanges(u.id);
    return "أُلغي طلب التغيير.";
  });
}

/** من رابط البريد: الرابط نفسه هو الإثبات، فيشتغل من أي جهاز */
export async function confirmChangeAction(fd: FormData) {
  const token = str(fd.get("token"));
  const op = str(fd.get("op"));
  await run(`/confirm?token=${encodeURIComponent(token)}`, async () => {
    if (op === "cancel") {
      await cancelChange(token);
      return { to: "/confirm?done=cancel" };
    }
    const r = await confirmChange(token);
    if (r.done === "sent") return { to: "/confirm?done=sent" };
    if (r.done === "code") return (await currentUser())?.id === r.user.id ? { to: BACK, ok: "باقي خطوة: اكتب الكود الوصلك على واتساب الرقم الجديد." } : { to: "/confirm?done=code" };
    await logActivity(r.user.id, r.done === "email" ? "email_changed" : "phone_changed");
    if (r.done === "phone") return (await currentUser())?.id === r.user.id ? { to: BACK, ok: "تغيّر رقم الهاتف." } : { to: "/confirm?done=phone" };
    return { to: "/login", ok: r.user.passwordHash ? "تغيّر بريدك. ادخل بالبريد الجديد وكلمة المرور نفسها." : "تغيّر بريدك. ادخل بحساب Google لو بريدك الجديد Gmail، أو اضغط «نسيت كلمة المرور؟» وعيّن واحدة." };
  });
}
