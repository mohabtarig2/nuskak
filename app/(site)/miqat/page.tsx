import Link from "next/link";
import { MapPin } from "lucide-react";
import { siteBase } from "@/lib/articles-store";
import { MiqatFinder } from "@/components/site/miqat-finder";
import { MIQATS, MIQAT_KEYS } from "@/lib/miqat";

export const dynamic = "force-dynamic";
const title = "ميقاتك وين؟ ميقات العمرة من كل دول العالم", description = "اختار بلدك أو مدينتك وطريقة سفرك، وتعرف ميقاتك من المواقيت الخمسة: ذو الحليفة والجحفة وقرن المنازل ويلملم وذات عرق، وتحرم متين وكيف.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/miqat` }, openGraph: { title, description, url: `${siteBase()}/miqat`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

export default function MiqatPage() {
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">ميقاتك وين؟</h1>
      <p className="zs-gift-lead">من أي بلد في العالم: اختار بلدك وطريقة سفرك، وتعرف تحرم من وين ومتين، وتعمل شنو قبل النية.</p>
      <MiqatFinder base={siteBase()} />
      <h2 className="zs-miqat-h2">المواقيت الخمسة</h2>
      <div className="zs-tools">{MIQAT_KEYS.map((k) => <Link key={k} href={`/miqat/${k}`} className="zs-tool"><span className="zs-tool-ic"><MapPin size={24} aria-hidden /></span><span><b>{MIQATS[k].name}</b><span>{MIQATS[k].now} · لـ{MIQATS[k].who}</span></span></Link>)}</div>
      <p className="zs-tool-hint" style={{ marginTop: 20 }}>الميقات في الطيارة بيعتمد على مسار الرحلة، فاعتمد على إعلان الطيار. والقادم من السودان فيه خلاف بين العلماء، اقرا <Link href="/blog/miqat-from-sudan">ميقات القادم من السودان</Link>. ولو عندك حالة خاصة اسأل عالم بتثق فيه.</p>
    </div></section>
  );
}
