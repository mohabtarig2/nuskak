import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { siteBase } from "@/lib/articles-store";
import { MIQATS, MIQAT_KEYS, SA_CITIES, countriesOf, mapUrl, type MiqatKey } from "@/lib/miqat";
import { CopyButton } from "@/components/site/copy";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };
const get = async (p: P["params"]) => { const { slug } = await p; return MIQAT_KEYS.includes(slug as MiqatKey) ? (slug as MiqatKey) : null; };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const k = await get(params);
  if (!k) return {};
  const m = MIQATS[k], url = `${siteBase()}/miqat/${k}`;
  const title = `ميقات ${m.name} (${m.now}): مكانه ومنو بيحرم منه`, description = `${m.name} ميقات ${m.who}. حوالي ${m.km} كيلو من مكة. مكانه في الخريطة، والدول البتحرم منه، وتحرم كيف.`;
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

export default async function MiqatInfo({ params }: P) {
  const k = await get(params);
  if (!k) notFound();
  const m = MIQATS[k], list = countriesOf(k), cities = SA_CITIES.filter((c) => c.miqat === k || c.alt === k), url = `${siteBase()}/miqat/${k}`;
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <p className="zs-miqat-crumb"><Link href="/miqat">ميقاتك وين؟</Link> · المواقيت الخمسة</p>
      <h1 className="zs-gift-h">ميقات {m.name}</h1>
      <p className="zs-gift-lead">اسمه اليوم <b>{m.now}</b>، وبعده من مكة حوالي <b>{m.km} كيلو</b>. ميقات {m.who}.</p>
      <div className="zs-dua-acts" style={{ marginBottom: 24 }}>
        <a className="zs-btn gold sm" href={mapUrl(m.map)} target="_blank" rel="noopener"><MapPin size={17} aria-hidden /> المكان في الخريطة</a>
        <CopyButton text={url} label="انسخ الرابط" />
      </div>

      <div className="zs-tool-box">
        <h2>عن الميقات</h2>
        <p>{m.about}</p>
        {k === "dhat-irq" ? <p className="zs-tool-hint">وقّته عمر بن الخطاب رضي الله عنه لأهل العراق لما فُتحت (صحيح البخاري 1531).</p>
          : <p className="zs-tool-hint">من حديث ابن عباس رضي الله عنهما: «وَقَّتَ رَسُولُ اللَّهِ ﷺ لِأَهْلِ الْمَدِينَةِ ذَا الْحُلَيْفَةِ، وَلِأَهْلِ الشَّامِ الْجُحْفَةَ، وَلِأَهْلِ نَجْدٍ قَرْنَ الْمَنَازِلِ، وَلِأَهْلِ الْيَمَنِ يَلَمْلَمَ، هُنَّ لَهُنَّ وَلِمَنْ أَتَى عَلَيْهِنَّ مِنْ غَيْرِ أَهْلِهِنَّ» (متفق عليه).</p>}
      </div>

      {list.length ? (
        <div className="zs-tool-box">
          <h2>دول ميقاتها غالباً {m.name}</h2>
          <p className="zs-tool-hint">بالطيارة الميقات بيعتمد على مسار الرحلة، فاعتمد على إعلان الطيار. اختار بلدك عشان تشوف التفاصيل.</p>
          <div className="zs-miqat-quick">{list.map((c) => <Link key={c.code} href={`/miqat?c=${c.code}`}><span aria-hidden>{c.flag}</span> {c.name}</Link>)}</div>
        </div>
      ) : null}

      {cities.length ? (
        <div className="zs-tool-box">
          <h2>من داخل السعودية</h2>
          <ul className="zs-miqat-cities">{cities.map((c) => <li key={c.key}><b>{c.name}:</b> {c.via ?? `ميقاتك ${m.name}`}</li>)}</ul>
        </div>
      ) : null}

      <div className="zs-tool-box">
        <h2>تحرم كيف؟</h2>
        <ol className="zs-miqat-steps">
          <li>اغتسل والبس الإحرام: إزار ورداء أبيض للرجال، وملابس ساترة عادية للنساء.</li>
          <li>انوِ في الميقات أو قبله: «لَبَّيْكَ اللَّهُمَّ عُمْرَةً».</li>
          <li>ابدأ التلبية وواصل لحدي ما تبدأ الطواف.</li>
          <li>من النية بتبدأ <Link href="/blog/ihram-prohibitions">محظورات الإحرام</Link>.</li>
        </ol>
        <p className="zs-tool-hint">لو تجاوزت الميقات بدون إحرام وانت ناوي عمرة، ارجع ليه وأحرم. ولو ما رجعت، اسأل عالم عن الفدية.</p>
      </div>

      <div className="zs-dua-acts"><Link className="zs-btn gold" href="/miqat">اعرف ميقاتك من بلدك</Link><Link className="zs-mini" href="/umrah">المناسك خطوة بخطوة</Link></div>
    </div></section>
  );
}
