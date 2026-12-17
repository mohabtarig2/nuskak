"use server";
import { db } from "@/lib/db";
import { checkPassword, currentUser, requireCustomer } from "@/lib/auth";
import { cancelChange, closeChanges, confirmChange, requestChange } from "@/lib/contact-change";
import { logActivity } from "@/lib/activity";
import { readPhone } from "@/lib/phone-rule";
import { RuleError } from "@/lib/requests";
import { intlPhone } from "@/lib/phone";
import { str } from "@/lib/format";
import { run } from "@/lib/run";

const BACK = "/portal/account";

/** الاسم يتغير مباشرة بكلمة المرور، والبريد والهاتف ينتظروا التأكيد بالبريد */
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
    if (newEmail || newPhone) {
      await requestChange(u, { email: newEmail, phone: newPhone });
      await logActivity(u.id, "contact_request");
    }
    if (newName) {
      await db.user.update({ where: { id: u.id }, data: { name } });
      if (u.account.kind === "PILGRIM") await db.account.update({ where: { id: u.account.id }, data: { name } });
    }
    return newEmail || newPhone ? `${newName ? "حُفظ الاسم. " : ""}أرسلنا رابط التأكيد إلى ${u.email}.` : "حُفظ الاسم.";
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
    await logActivity(r.user.id, r.done === "email" ? "email_changed" : "phone_changed");
    if (r.done === "phone") return (await currentUser())?.id === r.user.id ? { to: BACK, ok: "تغيّر رقم الهاتف." } : { to: "/confirm?done=phone" };
    return { to: "/login", ok: r.user.passwordHash ? "تغيّر بريدك. ادخل بالبريد الجديد وكلمة المرور نفسها." : "تغيّر بريدك. ادخل بحساب Google لو بريدك الجديد Gmail، أو اضغط «نسيت كلمة المرور؟» وعيّن واحدة." };
  });
}
