import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { landingPrice } from "@/lib/landing-store";
import { PageHead } from "@/components/shell";
import { ArticleEditor } from "@/components/article-editor";

export const metadata = { title: "تعديل مقال" };

export default async function EditArticle({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const [a, price] = await Promise.all([db.article.findUnique({ where: { id: (await params).id } }), landingPrice()]);
  if (!a) notFound();
  const { id, slug, title, excerpt, category, body, cover, coverAlt, published } = a;
  return <><PageHead title="تعديل مقال" /><ArticleEditor key={id} price={price} initial={{ id, slug, title, excerpt, category, body, cover, coverAlt, published }} /></>;
}
