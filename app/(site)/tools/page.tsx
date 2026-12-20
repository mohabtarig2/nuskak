import Link from "next/link";
import { BookOpen, HandHeart, ListChecks, NotebookPen, MapPin, Repeat, ScrollText, ShieldCheck } from "lucide-react";
import { siteBase } from "@/lib/articles-store";

export const dynamic = "force-dynamic";
const title = "أدوات المعتمر", description = "رحلتي في العمرة، ودفتر الوصايا، وعدّاد الأشواط، وكرت أدعو لي، وفحص صلاحية الجواز، وميقاتك وين، والأدعية. أدوات مجانية بتساعدك من التجهيز لحدي الحرم.";
export const metadata = { title, description, alternates: { canonical: `${siteBase()}/tools` }, openGraph: { title, description, url: `${siteBase()}/tools`, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };

/** الأدوات مقسومة حسب وقت استعمالها: قبل السفر، وجوه الحرم، ومع الأهل */
const GROUPS = [
  {
    id: "before", h: "قبل ما تسافر", p: "جهّز أوراقك واعرف مناسكك من بيتك.",
    tools: [
      { href: "/passport-check", I: ShieldCheck, t: "جوازك صالح؟", d: "اكتب تاريخ الانتهاء وتعرف إذا جوازك ساري المدة المطلوبة." },
      { href: "/miqat", I: MapPin, t: "ميقاتك وين؟", d: "بالطيارة ولا الباخرة؟ تعرف تحرم متين ومن وين." },
      { href: "/umrah", I: BookOpen, t: "دليل العمرة", d: "المناسك خطوة بخطوة بالرسوم المتحركة." },
      { href: "/my-umrah", I: ListChecks, t: "رحلتي في العمرة", d: "خطوات العمرة بالترتيب، وفي الآخر كرت «تقبّل الله» لأهلك." },
    ],
  },
  {
    id: "haram", h: "جوه الحرم", p: "افتحها من جوالك وأنت بتطوف وتسعى.",
    tools: [
      { href: "/counter", I: Repeat, t: "عدّاد الأشواط", d: "زر واحد كبير تضغطه مع كل شوط في الطواف والسعي." },
      { href: "/duas", I: ScrollText, t: "الأدعية", d: "أدعية الطواف والسعي والسفر، جاهزة في جوالك." },
    ],
  },
  {
    id: "family", h: "مع أهلك", p: "عشان ما تنسى زول وصّاك بالدعاء.",
    tools: [
      { href: "/dua-card", I: HandHeart, t: "كرت «أدعو لي»", d: "أرسل كرت لزول ماشي عمرة، عشان ما ينساك من دعواته." },
      { href: "/wasaya", I: NotebookPen, t: "دفتر الوصايا", d: "الناس الوصّوك بالدعاء في قائمة، تدعي ليهم وتعلّم عليهم." },
    ],
  },
];

export default function ToolsPage() {
  return (
    <>
      <section className="zs-phead"><div className="zs-wrap">
        <h1>أدوات المعتمر</h1>
        <p>مجانية، وبتشتغل من الجوال. شاركها مع أي زول ماشي عمرة.</p>
        <nav className="zs-phead-jump" aria-label="أقسام الأدوات">{GROUPS.map((g) => <a key={g.id} href={`#${g.id}`}>{g.h}</a>)}</nav>
      </div></section>
      <section className="zs-sec"><div className="zs-wrap">
        {GROUPS.map((g) => (
          <div key={g.id} id={g.id} className="zs-tgroup">
            <div className="zs-tgroup-h"><h2>{g.h}</h2><p>{g.p}</p></div>
            <div className="zs-tlist">
              {g.tools.map(({ href, I, t, d }) => (
                <Link key={href} href={href} className="zs-trow">
                  <span className="zs-trow-ic"><I size={24} aria-hidden /></span>
                  <span><b>{t}</b><span>{d}</span></span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </div></section>
    </>
  );
}
