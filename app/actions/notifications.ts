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
