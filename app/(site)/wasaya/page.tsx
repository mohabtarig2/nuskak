import { siteBase } from "@/lib/articles-store";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { googleConfig } from "@/lib/google";
import { bookOf, toRow } from "@/lib/wasaya-store";
import { WasayaBook } from "@/components/site/wasaya-book";

export const dynamic = "force-dynamic";
const title = "دفتر الوصايا: الناس الوصّوك بالدعاء", description = "كل زول وصّاك بالدعاء في عمرتك في قائمة واحدة. أرسل رابط دفترك لأهلك يكتبوا وصاياهم، وادعُ ليهم قدام الكعبة.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/wasaya` }, openGraph: { title, description, url: `${siteBase()}/wasaya`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default async function WasayaPage() {
  const u = await currentUser();
  let mine = null;
  if (u) {
    const book = await bookOf(u.id);
    const items = await db.wasayaItem.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "desc" } });
    mine = { link: `${siteBase()}/w/${book.code}`, name: u.name || u.email, items: items.map(toRow) };
  }
  const google = !u && !!(await googleConfig());
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">دفتر الوصايا</h1>
      <p className="zs-gift-lead">الناس الوصّوك بالدعاء، كلهم هنا. أرسل رابطك لأهلك يكتبوا وصاياهم، وافتح الدفتر قدام الكعبة وادعُ لكل واحد باسمه.</p>
      <WasayaBook mine={mine} google={google} />
    </div></section>
  );
}
