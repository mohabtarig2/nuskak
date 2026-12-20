import type { Metadata } from "next";
import { siteBase } from "@/lib/articles-store";
import { DUA_MSGS, cleanMsg, cleanName } from "@/lib/dua-card";
import { DuaCard } from "@/components/site/dua-card";

export const dynamic = "force-dynamic";
type SP = { searchParams: Promise<Record<string, string>> };

/** الرابط المرسَل فيه الاسم: المعاينة في واتساب بتظهر «فلان طالب دعواتك» */
export async function generateMetadata({ searchParams }: SP): Promise<Metadata> {
  const sp = await searchParams, name = cleanName(sp.n);
  const title = name ? `${name} طالب دعواتك في العمرة` : "كرت «أدعو لي»: اطلب الدعاء من المسافرين عمرة";
  const description = name ? `«${DUA_MSGS[cleanMsg(sp.m)]}». افتح الكرت، واعمل كرتك انت كمان.` : "اكتب اسمك واختار دعوتك، وأرسل الكرت لأهلك وأصحابك الماشين عمرة عشان ما ينسوك عند الكعبة.";
  return { title, description, alternates: { canonical: `${siteBase()}/dua-card` }, robots: name ? { index: false } : undefined, openGraph: { title, description, url: `${siteBase()}/dua-card`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

export default async function DuaCardPage({ searchParams }: SP) {
  const sp = await searchParams, name = cleanName(sp.n);
  return <div className="zs-dua-page"><div className="zs-wrap"><DuaCard base={siteBase()} received={name ? { name, m: cleanMsg(sp.m) } : null} /></div></div>;
}
