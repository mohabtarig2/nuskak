"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Check, Copy, MapPin, RotateCcw, Search } from "lucide-react";
import { hit } from "@/lib/hits";
import { COUNTRIES, MIQATS, REDSEA_NOTE, SA_CITIES, countryBy, mapUrl, type Country, type MiqatKey } from "@/lib/miqat";
import { waShare } from "./copy";

type Mode = "air" | "land" | "sea";
type First = "makkah" | "madinah";
type Res = { title: string; key?: MiqatKey; when: string; steps: string[]; map?: string; note?: string; likely?: boolean };

const AIR_STEPS = ["البس الإحرام في البيت أو المطار قبل ما تركب، أسهل من حمّام الطيارة.", "ما تنوي لسه. النية لما الطيار أو الطاقم يعلنوا قرب الميقات.", "لو خايف تنوم أو ما تسمع الإعلان، انوِ قبله بشوية، أحسن من إنك تتجاوزه بدون إحرام.", "بعد النية ابدأ التلبية، والمحظورات بتبدأ من هنا."];
const LAND_STEPS = (k: MiqatKey) => [`وقّف في ميقات ${MIQATS[k].name} (${MIQATS[k].now})، فيه مسجد وحمّامات.`, "اغتسل والبس الإحرام، وصلِّ لو وقت صلاة.", "انوِ هناك وابدأ التلبية، وواصل لمكة."];
const SEA_STEPS = ["خلي ملابس الإحرام في شنطة اليد، ما في الشنطة الكبيرة.", "اسأل الطاقم من بدري: الباخرة بتحاذي الميقات متين؟", "البس الإحرام قبل الوقت ده، وانوِ لما يعلنوا أو تقرّب.", "لو خايف يفوتك الإعلان، انوِ قبله بشوية."];

function resolve(c: Country | null, city: string, mode: Mode | null, first: First | null): Res | null {
  if (!c) return null;
  if (c.code === "SA") {
    const ct = SA_CITIES.find((x) => x.key === city);
    if (!ct) return null;
    if (ct.miqat === "makkah") return { title: "الحِلّ: التنعيم (مسجد عائشة) أو الجعرانة", when: "تطلع من حدود الحرم وتحرم من هناك، وبعدها ترجع تطوف.", map: mapUrl("مسجد عائشة التنعيم مكة"), steps: ["امشِ لمسجد عائشة في التنعيم، وهو أقرب حلّ لمكة.", "اغتسل والبس الإحرام، وانوِ هناك.", "ارجع للحرم وكمّل الطواف والسعي والحلق أو التقصير."] };
    if (ct.miqat === "home") return { title: "من مكانك", when: "انت جوه المواقيت، فبتحرم من بيتك أو سكنك قبل ما تطلع لمكة.", steps: ["اغتسل والبس الإحرام في البيت.", "انوِ قبل ما تتحرك لمكة.", "التلبية طول الطريق لحدي ما تبدأ الطواف."], note: "قال النبي ﷺ عن المواقيت: «وَمَنْ كَانَ دُونَ ذَلِكَ فَمِنْ حَيْثُ أَنْشَأَ» (متفق عليه)." };
    const k = ct.miqat;
    return { title: `${MIQATS[k].name} (${MIQATS[k].now})`, key: k, when: ct.via ? `${ct.via}.` : `في طريقك من ${ct.name} لمكة.`, map: mapUrl(MIQATS[k].map), steps: k === "dhul-hulaifa" && ct.key === "madinah" ? ["البس الإحرام في سكنك أو في مسجد الميقات.", "انوِ في الميقات، أو في القطار أو الباص قبل ما يتجاوزه.", "قطار الحرمين ما بيقيف في الميقات، فانوِ قبل ما تركب أو لما يعلنوا."] : LAND_STEPS(k) };
  }
  const modes = availableModes(c);
  const m = modes.length === 1 ? modes[0] : mode;
  if (!m || !first) return null;
  if (first === "madinah") return { title: "ما تحرم لما توصل: ميقاتك ذو الحُليفة بعد المدينة", key: "dhul-hulaifa", when: "زور المدينة أول، ولما تطلع لمكة أحرم من ذو الحليفة (أبيار علي).", map: mapUrl(MIQATS["dhul-hulaifa"].map), steps: ["لو نيتك من الأول تمشي المدينة قبل مكة، ما محتاج تحرم في الطريق.", "زور المسجد النبوي، واحجز الروضة من تطبيق نسك.", "لما تطلع لمكة، البس الإحرام وانوِ من ذو الحليفة."], note: "لو غيّرت رأيك ومشيت مكة طوالي، اسأل عالم قبل ما تتحرك." };
  const k = (m === "land" ? c.land : m === "sea" ? c.sea : c.air) ?? c.air;
  const alt = m === "air" && c.alt ? ` وممكن يكون ${MIQATS[c.alt].name} (${MIQATS[c.alt].now}) حسب مسار الرحلة، فاعتمد على إعلان الطيار.` : "";
  const note = [c.redsea ? REDSEA_NOTE : "", m === "air" ? `الميقات في الطيارة بيعتمد على مسار الرحلة.${alt}` : ""].filter(Boolean).join(" ");
  if (m === "air") return { title: `${MIQATS[k].name} (${MIQATS[k].now})`, key: k, likely: true, when: "غالباً بتحاذيه في الجو قبل ما تهبط. الطيار أو الطاقم بينبّه قبل الميقات بشوية.", steps: AIR_STEPS, note };
  if (m === "sea") return { title: `${MIQATS[k].name} (${MIQATS[k].now}) لما الباخرة تحاذيه`, key: k, when: "قبل ما الباخرة تصل جدة، لما تكون محاذي الميقات.", steps: SEA_STEPS, note };
  return { title: `${MIQATS[k].name} (${MIQATS[k].now})`, key: k, when: "في طريقك بالبر، قبل ما تتجاوزه.", map: mapUrl(MIQATS[k].map), steps: LAND_STEPS(k), note: note || undefined };
}
const availableModes = (c: Country): Mode[] => ["air", ...(c.land ? ["land" as const] : []), ...(c.sea ? ["sea" as const] : [])];
const MODE_LABEL: Record<Mode, [string, string]> = { air: ["بالطيارة", "رحلة لجدة أو المدينة"], land: ["بالبر", "بالعربية أو الباص"], sea: ["بالباخرة", "عن طريق البحر"] };

/** ميقاتك وين؟ البلد وطريقة السفر، وتعرف تحرم متين ومن وين. الاختيارات في الرابط عشان يتشارك */
export function MiqatFinder({ base }: { base: string }) {
  const [code, setCode] = useState("");
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [mode, setMode] = useState<Mode | null>(null);
  const [first, setFirst] = useState<First | null>(null);
  const [copied, setCopied] = useState(false);

  // من الرابط أو من لغة الجهاز
  useEffect(() => {
    const sp = new URLSearchParams(location.search);
    const c = sp.get("c")?.toUpperCase() ?? "";
    if (countryBy(c)) {
      setCode(c); setCity(sp.get("city") ?? "");
      const m = sp.get("m"); if (m === "air" || m === "land" || m === "sea") setMode(m);
      const f = sp.get("f"); if (f === "makkah" || f === "madinah") setFirst(f);
    } else {
      const reg = (navigator.language.split("-")[1] ?? "").toUpperCase();
      if (countryBy(reg)) setCode(reg);
    }
  }, []);
  const c = countryBy(code);
  const res = resolve(c, city, mode, first);
  const link = useMemo(() => {
    const sp = new URLSearchParams();
    if (code) sp.set("c", code);
    if (city) sp.set("city", city);
    if (mode) sp.set("m", mode);
    if (first) sp.set("f", first);
    const s = sp.toString();
    return `${base}/miqat${s ? `?${s}` : ""}`;
  }, [base, code, city, mode, first]);
  useEffect(() => { if (res) { history.replaceState(null, "", link.replace(base, "")); hit("#miqat"); } }, [res?.title, link]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (k: string) => { setCode(k); setQ(""); setCity(""); setMode(null); setFirst(null); };
  const reset = () => { pick(""); history.replaceState(null, "", "/miqat"); };
  const copy = async () => { setCopied(await navigator.clipboard.writeText(link).then(() => true, () => false)); setTimeout(() => setCopied(false), 2000); };
  const found = q.trim() ? COUNTRIES.filter((x) => x.name.includes(q.trim()) || x.code === q.trim().toUpperCase()).slice(0, 8) : [];
  const modes = c && c.code !== "SA" ? availableModes(c) : [];

  return (
    <div className="zs-tool-box">
      <fieldset className="zs-miqat-q">
        <legend>جاي من وين؟</legend>
        {c ? (
          <div className="zs-miqat-chosen"><span className="zs-flag" aria-hidden>{c.flag}</span><b>{c.name}</b><button type="button" className="zs-mini" onClick={() => pick("")}>غيّر البلد</button></div>
        ) : (
          <div className="zs-miqat-search">
            <Search size={18} aria-hidden />
            <input className="nk-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="اكتب اسم بلدك" aria-label="ابحث عن بلدك" autoComplete="off" />
            {found.length ? <div className="zs-miqat-found">{found.map((x) => <button key={x.code} type="button" onClick={() => pick(x.code)}><span aria-hidden>{x.flag}</span> {x.name}</button>)}</div> : q.trim() ? <p className="zs-tool-hint">ما لقينا البلد. جرّب اسم تاني.</p> : null}
            {!q.trim() ? <div className="zs-miqat-quick">{["SD", "SA", "EG", "AE", "QA", "KW", "OM", "GB"].map((k) => { const x = countryBy(k)!; return <button key={k} type="button" onClick={() => pick(k)}><span aria-hidden>{x.flag}</span> {x.name}</button>; })}</div> : null}
          </div>
        )}
      </fieldset>

      {c?.code === "SA" ? (
        <fieldset className="zs-miqat-q">
          <legend>انت في ياتو مدينة؟</legend>
          <div className="zs-miqat-opts">{SA_CITIES.map((x) => <button key={x.key} type="button" aria-pressed={city === x.key} onClick={() => setCity(x.key)}><b>{x.name}</b></button>)}</div>
        </fieldset>
      ) : null}

      {modes.length > 1 ? (
        <fieldset className="zs-miqat-q">
          <legend>مسافر كيف؟</legend>
          <div className="zs-miqat-opts two">{modes.map((k) => <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}><b>{MODE_LABEL[k][0]}</b><span>{MODE_LABEL[k][1]}</span></button>)}</div>
        </fieldset>
      ) : null}

      {c && c.code !== "SA" && (modes.length === 1 || mode) ? (
        <fieldset className="zs-miqat-q">
          <legend>بتمشي وين أول؟</legend>
          <div className="zs-miqat-opts two">
            {([["makkah", "مكة طوالي", "أعمل العمرة أول"], ["madinah", "المدينة أول", "وبعدها مكة"]] as const).map(([k, t, s]) => <button key={k} type="button" aria-pressed={first === k} onClick={() => setFirst(k)}><b>{t}</b><span>{s}</span></button>)}
          </div>
        </fieldset>
      ) : null}

      {res ? (
        <div className="zs-miqat-res" role="status">
          <span className="zs-miqat-k"><MapPin size={18} aria-hidden /> {res.likely ? "ميقاتك غالباً" : "ميقاتك"}</span>
          <h2>{res.title}</h2>
          <p className="zs-miqat-when">{res.when}</p>
          {res.key ? <p className="zs-miqat-km">حوالي {MIQATS[res.key].km} كيلو من مكة. <Link href={`/miqat/${res.key}`}>كل شي عن ميقات {MIQATS[res.key].name}</Link></p> : null}
          <ol>{res.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          <p className="zs-miqat-talb">النية: «لَبَّيْكَ اللَّهُمَّ عُمْرَةً»، وبعدها التلبية: «لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ»</p>
          {res.note ? <p className="zs-tool-hint">{res.note}</p> : null}
          <div className="zs-miqat-share">
            <span>شارك النتيجة مع رفقاء السفر:</span>
            <div className="zs-dua-acts">
              <button type="button" className="zs-btn gold sm" onClick={copy}>{copied ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />} {copied ? "اتنسخ الرابط" : "انسخ الرابط"}</button>
              <a className="zs-btn line sm" href={waShare(`ميقاتي للعمرة: ${res.title}\n${link}`)} target="_blank" rel="noopener">أرسل في واتساب</a>
            </div>
            <code dir="ltr">{link.replace(/^https?:\/\//, "")}</code>
          </div>
          <div className="zs-dua-acts">
            {res.map ? <a className="zs-mini" href={res.map} target="_blank" rel="noopener"><MapPin size={16} aria-hidden /> المكان في الخريطة</a> : null}
            <Link className="zs-mini" href="/blog/ihram-prohibitions">محظورات الإحرام</Link>
            <Link className="zs-mini" href="/umrah">المناسك خطوة بخطوة</Link>
            <button type="button" className="zs-mini" onClick={reset}><RotateCcw size={16} aria-hidden /> من جديد</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
