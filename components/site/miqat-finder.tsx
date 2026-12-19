"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, RotateCcw } from "lucide-react";
import { hit } from "@/lib/hits";

type From = "air" | "sea" | "jeddah" | "makkah" | "madinah";
type First = "makkah" | "madinah";
const FROM: [From, string, string][] = [
  ["air", "جاي بالطيارة", "من السودان أو أي دولة تانية"],
  ["sea", "جاي بالباخرة", "من سواكن لجدة"],
  ["jeddah", "ساكن في جدة", "أو جوه حدود المواقيت"],
  ["madinah", "أنا في المدينة", "وماشي مكة"],
  ["makkah", "أنا في مكة", "وعايز أعمل عمرة تانية"],
];
const map = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
type Res = { name: string; when: string; steps: string[]; map?: string; note?: string };

function result(from: From, first: First | null): Res | null {
  if (from === "makkah") return { name: "الحِلّ: التنعيم (مسجد عائشة) أو الجعرانة", when: "تطلع من حدود الحرم وتحرم من هناك، وبعدها ترجع تطوف.", map: map("مسجد عائشة التنعيم مكة"), steps: ["امشِ لمسجد عائشة في التنعيم، وهو أقرب حلّ لمكة (تاكسي أو باص).", "اغتسل والبس الإحرام، وانوِ هناك.", "ارجع للحرم وكمّل الطواف والسعي والحلق أو التقصير."] };
  if (from === "madinah") return { name: "ذو الحُليفة (أبيار علي)", when: "لما تطلع من المدينة لمكة، قبل ما تتجاوزه.", map: map("مسجد ذو الحليفة أبيار علي"), steps: ["البس الإحرام في سكنك أو في مسجد الميقات.", "انوِ في الميقات، أو في القطار أو الباص قبل ما يتجاوزه.", "لو ماشي بقطار الحرمين، انوِ قبل ما تركب أو لما يعلنوا، لأن القطار ما بيقيف في الميقات."], note: "ده ميقات أهل المدينة، ومسجده واضح وقريب من المدينة." };
  if (from === "jeddah") return { name: "من مكانك في جدة", when: "من بيتك أو سكنك قبل ما تطلع لمكة.", steps: ["اغتسل والبس الإحرام في البيت.", "انوِ قبل ما تتحرك لمكة.", "التلبية طول الطريق لحدي ما تبدأ الطواف."] };
  if (!first) return null;
  if (first === "madinah") return { name: "ما تحرم لما توصل: ميقاتك ذو الحُليفة بعد المدينة", when: "زور المدينة أول، ولما تطلع لمكة أحرم من ذو الحليفة (أبيار علي).", map: map("مسجد ذو الحليفة أبيار علي"), steps: ["لو نيتك من الأول تمشي المدينة قبل مكة، ما محتاج تحرم في الطيارة أو الباخرة.", "زور المسجد النبوي، واحجز الروضة من تطبيق نسك.", "لما تطلع لمكة، البس الإحرام وانوِ من ذو الحليفة."], note: "لو غيّرت رأيك ومشيت مكة طوالي من جدة، اسأل عالم قبل ما تتحرك." };
  if (from === "sea") return { name: "الجُحفة (رابغ) لما الباخرة تحاذيها", when: "قبل ما الباخرة تصل جدة، لما تكون محاذي الميقات.", steps: ["خلي ملابس الإحرام في شنطة اليد، ما في الشنطة الكبيرة.", "اسأل الطاقم من بدري: الباخرة بتحاذي الميقات متين؟", "البس الإحرام قبل الوقت ده، وانوِ لما يعلنوا أو تقرّب.", "لو خايف تنوم أو يفوتك الإعلان، تقدر تنوي قبله بشوية."], note: "قال الشيخ ابن باز إن ميقات أهل السودان الجحفة لو حاذوها بحراً أو جواً، وإن جدة ما ميقات إلا لأهلها. ومن العلماء من يرى إن القادم لجدة مباشرة يحرم منها." };
  return { name: "الجُحفة (رابغ) لما الطيارة تحاذيها", when: "في الجو قبل جدة. الطيار أو الطاقم بينبّه قبل الميقات بشوية.", steps: ["البس الإحرام في البيت أو المطار قبل ما تركب، أسهل من الحمّام الضيق في الطيارة.", "ما تنوي لسه. النية لما يعلنوا قرب الميقات.", "لو خايف تنوم أو ما تسمع الإعلان، تقدر تنوي قبله بشوية، أحسن من إنك تتجاوزه.", "بعد النية ابدأ التلبية، والمحظورات بتبدأ من هنا."], note: "قال الشيخ ابن باز إن ميقات أهل السودان الجحفة لو حاذوها جواً، وإن جدة ما ميقات إلا لأهلها. ومن العلماء من يرى إن القادم لجدة مباشرة يحرم منها. الأحوط تحرم قبل ما تتجاوز أول ميقات." };
}

/** ميقاتك وين؟ سؤالين وتعرف تحرم متين ووين */
export function MiqatFinder() {
  const [from, setFrom] = useState<From | null>(null);
  const [first, setFirst] = useState<First | null>(null);
  const needFirst = from === "air" || from === "sea";
  const res = from ? result(from, first) : null;
  useEffect(() => { if (res) hit("#miqat"); }, [res?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  const reset = () => { setFrom(null); setFirst(null); };

  return (
    <div className="zs-tool-box">
      <fieldset className="zs-miqat-q">
        <legend>جاي من وين؟</legend>
        <div className="zs-miqat-opts">
          {FROM.map(([k, t, s]) => <button key={k} type="button" aria-pressed={from === k} onClick={() => { setFrom(k); setFirst(null); }}><b>{t}</b><span>{s}</span></button>)}
        </div>
      </fieldset>
      {needFirst ? (
        <fieldset className="zs-miqat-q">
          <legend>بتمشي وين أول؟</legend>
          <div className="zs-miqat-opts two">
            {([["makkah", "مكة طوالي", "أعمل العمرة أول"], ["madinah", "المدينة أول", "وبعدها مكة"]] as const).map(([k, t, s]) => <button key={k} type="button" aria-pressed={first === k} onClick={() => setFirst(k)}><b>{t}</b><span>{s}</span></button>)}
          </div>
        </fieldset>
      ) : null}
      {res ? (
        <div className="zs-miqat-res" role="status">
          <span className="zs-miqat-k"><MapPin size={18} aria-hidden /> ميقاتك</span>
          <h2>{res.name}</h2>
          <p className="zs-miqat-when">{res.when}</p>
          <ol>{res.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="zs-miqat-talb">النية: «لَبَّيْكَ اللَّهُمَّ عُمْرَةً»، وبعدها التلبية: «لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ»</p>
          {res.note ? <p className="zs-tool-hint">{res.note}</p> : null}
          <div className="zs-dua-acts">
            {res.map ? <a className="zs-btn gold sm" href={res.map} target="_blank" rel="noopener"><MapPin size={17} aria-hidden /> المكان في الخريطة</a> : null}
            <Link className="zs-mini" href="/blog/ihram-prohibitions">محظورات الإحرام</Link>
            <Link className="zs-mini" href="/umrah">المناسك خطوة بخطوة</Link>
            <button type="button" className="zs-mini" onClick={reset}><RotateCcw size={16} aria-hidden /> من جديد</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
