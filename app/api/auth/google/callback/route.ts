import { NextResponse } from "next/server";
import { signupSource } from "@/lib/sources-server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession, homeFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { registerClosed } from "@/lib/settings";
import { draftPath, pendingGift } from "@/lib/gifts";
import { appUrl, googleConfig, googleProfile } from "@/lib/google";
import { contestNext } from "@/lib/contests";

const go = (path: string) => NextResponse.redirect(new URL(path, appUrl()));
const deny = (msg: string) => go("/login?error=" + encodeURIComponent(msg));

/** الدخول بحساب Google للمعتمر فقط — ينشئ حساب معتمر في أول دخول */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const c = await cookies();
  const state = c.get("g_state")?.value;
  c.delete("g_state");
  const next = contestNext(c.get("g_next")?.value);
  if (next) c.delete("g_next");
  if (q.get("error") === "access_denied") return go(next ?? (await draftPath()) ? "/gift/ready" : "/login"); // ضغط «إلغاء» في Google
  const code = q.get("code");
  const cfg = await googleConfig();
  if (!cfg || !code || !state || state !== q.get("state")) return go("/login?google=fail");
  const info = await googleProfile(cfg, code);
  if (!info) return go("/login?google=fail");

  const include = { account: true } as const;
  let user = (await db.user.findUnique({ where: { googleId: info.sub }, include })) ?? (await db.user.findUnique({ where: { email: info.email }, include }));
  if (user && (user.role === "ADMIN" || user.account?.kind !== "PILGRIM")) return deny("الدخول بـ Google للمعتمرين فقط. حسابك يدخل بالبريد وكلمة المرور.");
  if (user && (!user.active || !user.account?.active)) return deny("هذا الحساب معطّل. تواصل مع زائرون.");
  if (user?.googleId && user.googleId !== info.sub) return deny("هذا البريد مربوط بحساب Google آخر. تواصل مع زائرون.");

  if (user && !user.googleId) {
    // أول ربط لحساب موجود: بريد التسجيل لم يكن موثّقاً، و Google أثبتت صاحبه الآن.
    // فنلغي كلمة المرور والجلسات القديمة، حتى لا يبقى داخلاً من سجّل ببريد غيره.
    const id = user.id;
    [user] = await db.$transaction([
      db.user.update({ where: { id }, data: { googleId: info.sub, passwordHash: null }, include }),
      db.session.deleteMany({ where: { userId: id } }),
      db.passwordReset.deleteMany({ where: { userId: id } }),
    ]);
  }
  if (!user) {
    // المسابقة والهدية بيفتحوا حساب حتى لو التسجيل العام مقفول
    const closed = next || (await pendingGift()) ? null : await registerClosed();
    if (closed) return deny(closed);
    const name = info.name?.trim() || info.email;
    const acc = await db.account.create({
      data: { kind: "PILGRIM", name, email: info.email, source: await signupSource(), users: { create: { email: info.email, name, googleId: info.sub, isOwner: true } } },
      include: { users: { include } },
    });
    user = acc.users[0];
  }
  await createSession(user.id);
  await logActivity(user.id, "login_google");
  if (next) return go(next);
  return go(user.phone ? (await pendingGift()) ?? (await draftPath()) ?? homeFor(user) : "/portal/phone");
}
