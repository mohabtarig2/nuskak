import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryLabel } from "@/lib/articles";
import { dateOnly } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "المقالات" };

export default async function AdminArticles({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const rows = await db.article.findMany({ orderBy: [{ publishedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 500, select: { id: true, slug: true, title: true, category: true, published: true, updatedAt: true } });
  return (
    <>
      <PageHead title="المقالات" sub="اكتب مقال وانشره، ويظهر طوالي في صفحة المقالات وفي الصفحة التعريفية.">
        <Button href="/blog">شوف المدونة</Button><Button variant="primary" href="/admin/articles/new">أضف مقال</Button>
      </PageHead>
      <Flash sp={sp} />
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>المقال</th><th>القسم</th><th>الحالة</th><th>آخر تعديل</th><th><span className="sr">روابط</span></th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td><Link href={`/admin/articles/${a.id}`}>{a.title}</Link></td>
                <td>{categoryLabel(a.category)}</td>
                <td><span className={`nk-badge nk-badge-${a.published ? "success" : "neutral"}`}><span className="nk-dot" />{a.published ? "منشور" : "مسودة"}</span></td>
                <td className="num">{dateOnly(a.updatedAt)}</td>
                <td><a href={`/blog/${encodeURIComponent(a.slug)}`} target="_blank" rel="noreferrer">افتحه</a></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما في مقالات لسه. أول مقال بياخد دقايق: سؤال بيتكرر عليك، وجوابه.</Empty>}
      </section>
    </>
  );
}
