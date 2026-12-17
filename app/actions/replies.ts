"use server";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanReplies, type Reply } from "@/lib/replies";

export async function saveRepliesAction(input: unknown): Promise<Reply[]> {
  await requireAdmin();
  const value = cleanReplies(input);
  await db.setting.upsert({ where: { key: "replies" }, create: { key: "replies", value }, update: { value } });
  return value;
}
