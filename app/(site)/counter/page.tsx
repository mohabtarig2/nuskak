import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { RoundCounter } from "@/components/site/round-counter";

export const dynamic = "force-dynamic";
const title = "عدّاد أشواط الطواف والسعي", description = "زر واحد كبير تضغطه مع كل شوط في الطواف أو السعي، والعدد محفوظ في جهازك.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/counter` }, openGraph: { title, description, url: `${siteBase()}/counter`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default function CounterPage() {
  return (
    <div className="zs-count-page"><div className="zs-wrap">
      <h1>عدّاد الأشواط</h1>
      <RoundCounter />
      <p>العدد محفوظ في جهازك حتى لو الشاشة قفلت. شكّيت في العدد؟ ابنِ على الأقل وكمّل.</p>
      <p><Link href="/duas">أدعية تقولها وأنت تطوف</Link></p>
    </div></div>
  );
}
