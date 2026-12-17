import { requireAdmin } from "@/lib/auth";
import { landingPrice } from "@/lib/landing-store";
import { PageHead } from "@/components/shell";
import { ArticleEditor } from "@/components/article-editor";

export const metadata = { title: "مقال جديد" };

export default async function NewArticle() {
  await requireAdmin();
  return <><PageHead title="مقال جديد" sub="المعاينة بتتغير معاك وأنت بتكتب." /><ArticleEditor price={await landingPrice()} /></>;
}
