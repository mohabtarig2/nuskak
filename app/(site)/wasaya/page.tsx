import { siteBase } from "@/lib/articles-store";
import { WasayaBook } from "@/components/site/wasaya-book";

export const dynamic = "force-dynamic";
const title = "دفتر الوصايا: الناس الوصّوك بالدعاء", description = "كل زول وصّاك بالدعاء في عمرتك في قائمة واحدة. ادعُ ليهم قدام الكعبة، وعلّم عليهم، وقول ليهم «دعيت ليك».";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/wasaya` }, openGraph: { title, description, url: `${siteBase()}/wasaya`, locale: "ar", images: [`${siteBase()}/logo.png`] } };

export default function WasayaPage() {
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">دفتر الوصايا</h1>
      <p className="zs-gift-lead">الناس الوصّوك بالدعاء، كلهم هنا. افتحه قدام الكعبة، وادعُ لكل واحد باسمه وعلّم عليه، وبعدها قول ليه «دعيت ليك».</p>
      <WasayaBook />
    </div></section>
  );
}
