import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession, homeFor } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { registerClosed } from "@/lib/settings";

const base = () => process.env.APP_PUBLIC_URL ?? "http://localhost:3000";
const fail = () => NextResponse.redirect(new URL("/login?google=fail", base()));

/** الدخول بحساب Google للمعتمر — ينشئ حساب معتمر في أول دخول */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const c = await cookies();
  const state = c.get("g_state")?.value;
  c.delete("g_state");
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return fail();

  const tok = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${base()}/api/auth/google/callback`, grant_type: "authorization_code",
    }),
  }).then((r) => (r.ok ? r.json() : null));
  if (!tok?.access_token) return fail();
  const info = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` } }).then((r) => (r.ok ? r.json() : null));
  if (!info?.sub || !info.email || !info.email_verified) return fail();

  const email = String(info.email).toLowerCase();
  let user = await db.user.findFirst({ where: { OR: [{ googleId: info.sub }, { email }] }, include: { account: true } });
  if (user && !user.googleId) user = await db.user.update({ where: { id: user.id }, data: { googleId: info.sub }, include: { account: true } });
  if (!user) {
    const closed = await registerClosed();
    if (closed) return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent(closed), base()));
    const acc = await db.account.create({
      data: { kind: "PILGRIM", name: info.name ?? email, email, users: { create: { email, name: info.name ?? email, googleId: info.sub, isOwner: true } } },
      include: { users: { include: { account: true } } },
    });
    user = acc.users[0];
  }
  if (!user.active || (user.account && !user.account.active)) return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("هذا الحساب معطّل."), base()));
  await createSession(user.id);
  await logActivity(user.id, "login_google");
  const dest = user.account?.kind === "PILGRIM" && !user.phone ? "/portal/phone" : homeFor(user);
  return NextResponse.redirect(new URL(dest, base()));
}
