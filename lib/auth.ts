import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { ALL_PERMISSIONS, type Permission } from "./permissions";
import type { Account, User } from "@prisma/client";

const COOKIE = "nk_session";
const DAYS = 14;

const hash = (t: string) => createHash("sha256").update(t + (process.env.SESSION_SECRET ?? "")).digest("hex");

export async function hashPassword(p: string) {
  return bcrypt.hash(p, 10);
}
export async function checkPassword(p: string, h?: string | null) {
  return !!h && bcrypt.compare(p, h);
}
export function randomPassword() {
  return randomBytes(6).toString("base64url").replace(/[-_]/g, "x");
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.session.create({ data: { id: hash(token), userId, expiresAt } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const c = await cookies();
  const t = c.get(COOKIE)?.value;
  if (t) await db.session.deleteMany({ where: { id: hash(t) } });
  c.delete(COOKIE);
}

export type SessionUser = User & { account: Account | null };

export async function currentUser(): Promise<SessionUser | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const s = await db.session.findUnique({ where: { id: hash(t) }, include: { user: { include: { account: true } } } });
  if (!s || s.expiresAt < new Date()) return null;
  const u = s.user;
  // الحساب أو المستخدم المعطّل لا يقدر يدخل
  if (!u.active || (u.account && !u.account.active)) return null;
  return u;
}

export function homeFor(u: SessionUser) {
  if (u.role === "ADMIN") return "/admin";
  if (u.account?.kind === "SUPPLIER") return "/supplier";
  return "/portal";
}

export async function requireAdmin() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role !== "ADMIN") redirect(homeFor(u));
  return u;
}

export async function requireSupplier() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.account?.kind !== "SUPPLIER") redirect(homeFor(u));
  return u as SessionUser & { account: Account };
}

/** وكيل (أو موظفه) أو معتمر */
export async function requireCustomer(perm?: Permission) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (!u.account || u.account.kind === "SUPPLIER") redirect(homeFor(u));
  if (perm && !can(u, perm)) redirect("/portal?denied=1");
  return u as SessionUser & { account: Account };
}

/** الحساب الرئيسي والمعتمر عندهم كل الصلاحيات دائماً */
export function can(u: SessionUser, perm: Permission) {
  if (u.role === "ADMIN") return true;
  if (u.isOwner || u.account?.kind === "PILGRIM") return true;
  return u.permissions.includes(perm);
}

export function permsOf(u: SessionUser): Permission[] {
  return ALL_PERMISSIONS.filter((p) => can(u, p));
}

export function actorName(u: SessionUser) {
  if (u.role === "ADMIN") return `${u.name} (الإدارة)`;
  if (u.account && u.account.kind === "AGENCY" && !u.isOwner) return `${u.name} — ${u.account.name}`;
  return u.name;
}
