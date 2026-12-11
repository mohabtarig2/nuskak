"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { currentUser } from "@/lib/auth";

/** إشعارات المستخدم الحالي: الإدارة = إشعارات بدون حساب، غيرها = إشعارات حسابه */
async function scope() {
  const u = await currentUser();
  if (!u) return null;
  if (u.role === "ADMIN") return { accountId: null };
  if (!u.account) return null;
  return { accountId: u.account.id };
}

export async function setNotificationRead(id: string | null, read: boolean) {
  const s = await scope();
  if (!s) return { ok: false };
  await db.notification.updateMany({ where: { ...s, ...(id ? { id } : { read: !read }) }, data: { read } });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** إشعارات إضافية للوحة الرئيسية (زر «الكل»): تبدأ من offset */
export async function loadNotifications(offset: number, take = 20) {
  const s = await scope();
  if (!s) return [];
  const rows = await db.notification.findMany({ where: s, orderBy: { createdAt: "desc" }, skip: Math.max(0, offset | 0), take: Math.min(50, Math.max(1, take | 0)) });
  const { noteSources } = await import("@/lib/logo");
  const from = s.accountId === null ? await noteSources(rows) : {};
  return rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt.toISOString(), from: from[n.id] ?? null, kind: n.kind }));
}
