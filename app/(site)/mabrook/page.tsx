import type { Metadata } from "next";
import Link from "next/link";
import { siteBase } from "@/lib/articles-store";
import { cleanName } from "@/lib/dua-card";
import { getSettings } from "@/lib/settings";
import { MabrookSeen } from "@/components/site/mabrook-seen";

export const dynamic = "force-dynamic";
type SP = { searchParams: Promise<Record<string, string>> };

export async function generateMetadata({ searchParams }: SP): Promise<Metadata> {
  const name = cleanName((await searchParams).n);
  const title = name ? `${name} كمّل عمرته، تقبّل الله` : "تقبّل الله عمرتك";
  const description = "افتح الكرت وبارك ليه، واعرف كيف تجهّز لعمرتك انت كمان.";
  return { title, description, robots: { index: false }, openGraph: { title, description, url: `${siteBase()}/mabrook`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

/** كرت التهنئة: المعتمر يرسله لأهله بعد ما يكمّل */
export default async function Mabrook({ searchParams }: SP) {
  const name = cleanName((await searchParams).n) || "المعتمر";
  const giftsOn = (await getSettings()).giftsOn;
  return (
    <div className="zs-dua-page"><div className="zs-wrap">
      <section className="zs-dua-in">
        <MabrookSeen />
        <h1><span>{name}</span> كمّل عمرته</h1>
        <div className="zs-dua">
          <svg width="72" height="72" viewBox="0 0 64 64" aria-hidden><path d="M10 18l22-8 22 8v32l-22 8-22-8z" fill="#0B0F0D" /><path d="M32 10v48" stroke="#2A302C" strokeWidth="1.2" /><path d="M10 25l22 8 22-8v5l-22 8-22-8z" fill="#D9A852" /><path d="M27 44h5v12l-5-1.8z" fill="#D9A852" opacity=".9" /></svg>
          <p className="zs-dua-pre">الحمد لله على التمام</p>
          <p className="zs-dua-msg">«تقبّل الله عمرتي، وما نسيتكم من الدعاء»</p>
          <p className="zs-dua-name">{name}</p>
        </div>
        <p>قول ليه «تقبّل الله منك». وانت كمان، متين عمرتك؟</p>
        <div className="zs-dua-acts">
          {giftsOn ? <Link className="zs-btn gold" href="/gift">أهدي عمرة لزول عزيز عليك</Link> : <Link className="zs-btn gold" href="/register">جهّز لعمرتك</Link>}
          <Link className="zs-btn line" href="/tools">أدوات المعتمر</Link>
        </div>
      </section>
    </div></div>
  );
}
