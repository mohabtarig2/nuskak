import Link from "next/link";
import { BookOpen, HandHeart, ListChecks, NotebookPen, MapPin, Repeat, ScrollText, ShieldCheck } from "lucide-react";
import { siteBase } from "@/lib/articles-store";

export const dynamic = "force-dynamic";
const title = "أدوات المعتمر", description = "رحلتي في العمرة، ودفتر الوصايا، وعدّاد الأشواط، وكرت أدعو لي، وفحص صلاحية الجواز، وميقاتك وين، والأدعية. أدوات مجانية بتساعدك من التجهيز لحدي الحرم.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/tools` }, openGraph: { title, description, url: `${siteBase()}/tools`, locale: "ar", images: [`${siteBase()}/logo.png`] } };

const TOOLS = [
  { href: "/counter", I: Repeat, t: "عدّاد الأشواط", d: "زر واحد كبير تضغطه مع كل شوط في الطواف والسعي." },
  { href: "/my-umrah", I: ListChecks, t: "رحلتي في العمرة", d: "خطوات العمرة بالترتيب، وفي الآخر كرت «تقبّل الله» لأهلك." },
  { href: "/wasaya", I: NotebookPen, t: "دفتر الوصايا", d: "الناس الوصّوك بالدعاء في قائمة، تدعي ليهم وتعلّم عليهم." },
  { href: "/dua-card", I: HandHeart, t: "كرت «أدعو لي»", d: "أرسل كرت لزول ماشي عمرة، عشان ما ينساك من دعواته." },
  { href: "/passport-check", I: ShieldCheck, t: "جوازك صالح؟", d: "اكتب تاريخ الانتهاء وتعرف إذا جوازك ساري المدة المطلوبة." },
  { href: "/miqat", I: MapPin, t: "ميقاتك وين؟", d: "بالطيارة ولا الباخرة؟ تعرف تحرم متين ومن وين." },
  { href: "/duas", I: ScrollText, t: "الأدعية", d: "أدعية الطواف والسعي والسفر، جاهزة في جوالك." },
  { href: "/umrah", I: BookOpen, t: "دليل العمرة", d: "المناسك خطوة بخطوة بالرسوم المتحركة." },
];

export default function ToolsPage() {
  return (
    <section className="zs-sec"><div className="zs-wrap">
      <h1 className="zs-gift-h">أدوات المعتمر</h1>
      <p className="zs-gift-lead">مجانية، وبتشتغل من الجوال. شاركها مع أي زول ماشي عمرة.</p>
      <div className="zs-tools">
        {TOOLS.map(({ href, I, t, d }) => (
          <Link key={href} href={href} className="zs-tool">
            <span className="zs-tool-ic"><I size={26} aria-hidden /></span>
            <span><b>{t}</b><span>{d}</span></span>
          </Link>
        ))}
      </div>
    </div></section>
  );
}
