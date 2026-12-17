"use server";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { cleanArticle, imagesIn } from "@/lib/articles";
import { db } from "@/lib/db";

export type ArticleResult = { ok: true; id: string; slug: string; message: string } | { ok: false; message: string };

export async function saveArticleAction(input: unknown): Promise<ArticleResult> {
  await requireAdmin();
  const a = cleanArticle(input);
  if (!a.title) return { ok: false, message: "اكتب عنوان المقال." };
  if (!a.slug) return { ok: false, message: "الرابط محتاج حروف أو أرقام." };
  if (a.published && (!a.body || !a.excerpt)) return { ok: false, message: "قبل النشر اكتب نص المقال والملخص." };
  if (a.published && ((a.cover && !a.coverAlt) || imagesIn(a.body).some((i) => !i.alt))) return { ok: false, message: "في صورة بدون وصف. اكتب وصفها عشان تظهر في قوقل." };
  const { id, ...data } = a;
  try {
    const old = id ? await db.article.findUnique({ where: { id } }) : null;
    if (id && !old) return { ok: false, message: "المقال ده اتحذف. انسخ كلامك واعمل مقال جديد." };
    const full = { ...data, publishedAt: a.published ? old?.publishedAt ?? new Date() : old?.publishedAt ?? null };
    const row = old ? await db.article.update({ where: { id: old.id }, data: full }) : await db.article.create({ data: full });
    return { ok: true, id: row.id, slug: row.slug, message: a.published ? "المقال منشور." : "اتحفظ كمسودة، وما ظاهر للناس." };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, message: "في مقال تاني بنفس الرابط. غيّر الرابط." };
    throw e;
  }
}

export async function deleteArticleAction(id: string): Promise<never> {
  await requireAdmin();
  await db.article.deleteMany({ where: { id: String(id) } });
  redirect(`/admin/articles?ok=${encodeURIComponent("اتحذف المقال.")}`);
}
