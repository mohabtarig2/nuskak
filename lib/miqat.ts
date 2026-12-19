/**
 * المواقيت الخمسة، ودول العالم ومدن السعودية وميقات كل منها.
 * الأرض ثابتة. الجو يعتمد على مسار الرحلة، فالنتيجة «غالباً» والطيار بينبّه.
 * المصدر الأصلي: حديث ابن عباس في الصحيحين، وتوقيت عمر رضي الله عنه ذات عرق لأهل العراق (البخاري).
 */
export type MiqatKey = "dhul-hulaifa" | "juhfa" | "qarn" | "yalamlam" | "dhat-irq";

export const MIQATS: Record<MiqatKey, { name: string; now: string; km: number; map: string; who: string; about: string }> = {
  "dhul-hulaifa": { name: "ذو الحُليفة", now: "أبيار علي", km: 420, map: "مسجد ذو الحليفة أبيار علي", who: "أهل المدينة، وكل زول جاي لمكة عن طريق المدينة", about: "أبعد المواقيت عن مكة، جنوب المسجد النبوي بحوالي 13 كيلو. فيه مسجد كبير (مسجد الشجرة) فيه حمّامات وأماكن للاغتسال ولبس الإحرام." },
  juhfa: { name: "الجُحفة", now: "رابغ", km: 186, map: "ميقات الجحفة", who: "أهل الشام ومصر والمغرب، وكل الجايين من جهة الشمال والغرب", about: "قرية قديمة قريبة من رابغ على طريق الساحل. أغلب الناس اليوم بيحرموا من رابغ، وهي قبل الجحفة بشوية، والإحرام قبل الميقات صحيح. وفي مسجد في الجحفة نفسها." },
  qarn: { name: "قرن المنازل", now: "السيل الكبير، ووادي محرم", km: 75, map: "ميقات قرن المنازل السيل الكبير", who: "أهل نجد والرياض والطائف والخليج، وكل الجايين من جهة الشرق", about: "شرق مكة على طريق الطائف. ليه مكانين: السيل الكبير على الطريق السريع، ووادي محرم على طريق الهدا. الاتنين ميقات واحد." },
  yalamlam: { name: "يلملم", now: "السعدية", km: 100, map: "ميقات يلملم السعدية", who: "أهل اليمن وجنوب السعودية، وكتير من رحلات الهند وباكستان وشرق آسيا", about: "جنوب مكة على طريق الساحل. اسمه اليوم السعدية، وفيه مسجد ومرافق للمحرمين." },
  "dhat-irq": { name: "ذات عِرق", now: "الضريبة", km: 100, map: "ميقات ذات عرق الضريبة", who: "أهل العراق، وكل الجايين من جهة الشمال الشرقي", about: "شمال شرق مكة. وقّته عمر بن الخطاب رضي الله عنه لأهل العراق، والمكان اليوم اسمه الضريبة، وما بيمر بيه طريق رئيسي كتير، فأغلب الناس بيحاذوه في الجو." },
};
export const MIQAT_KEYS = Object.keys(MIQATS) as MiqatKey[];

/** المسألة المعروفة: القادم من غرب البحر الأحمر لجدة مباشرة */
export const REDSEA_NOTE = "قال الشيخ ابن باز إن أهل السودان ميقاتهم الجحفة لو حاذوها بحراً أو جواً، وإن جدة ما ميقات إلا لأهلها. ومن العلماء من يرى إن القادم لجدة مباشرة من جهة الغرب، وما حاذى ميقاتاً قبلها، يحرم من جدة. والأحوط تحرم قبل ما تتجاوز أول ميقات.";

type Region = {
  air: MiqatKey; alt?: MiqatKey; land?: MiqatKey; sea?: MiqatKey;
  /** القادم من غرب البحر الأحمر: فيه خلاف جدة */
  redsea?: boolean;
};
const R: Record<string, Region> = {
  sudan: { air: "juhfa", sea: "juhfa", redsea: true },
  westAfrica: { air: "juhfa", alt: "yalamlam", redsea: true },
  horn: { air: "yalamlam", alt: "juhfa", sea: "yalamlam", redsea: true },
  eastAfrica: { air: "yalamlam", alt: "juhfa" },
  egypt: { air: "juhfa", sea: "juhfa" },
  north: { air: "juhfa" },
  levant: { air: "juhfa", land: "juhfa" },
  gulf: { air: "qarn", land: "qarn" },
  iraq: { air: "dhat-irq", alt: "qarn", land: "dhat-irq" },
  iran: { air: "dhat-irq", alt: "qarn" },
  yemen: { air: "yalamlam", land: "yalamlam" },
  southAsia: { air: "yalamlam", alt: "qarn" },
  central: { air: "dhat-irq", alt: "qarn" },
  russia: { air: "juhfa", alt: "dhat-irq" },
  east: { air: "yalamlam", alt: "qarn" },
};

/** الدول: رمز ISO واسمها، مقسّمة حسب الجهة */
const LIST: [keyof typeof R, string][] = [
  ["sudan", "SD:السودان,SS:جنوب السودان"],
  ["westAfrica", "TD:تشاد,NG:نيجيريا,NE:النيجر,ML:مالي,SN:السنغال,GM:غامبيا,GN:غينيا,GW:غينيا بيساو,SL:سيراليون,LR:ليبيريا,CI:ساحل العاج,GH:غانا,TG:توغو,BJ:بنين,BF:بوركينا فاسو,CM:الكاميرون,CF:أفريقيا الوسطى,GA:الغابون,CG:الكونغو,CD:الكونغو الديمقراطية,GQ:غينيا الاستوائية,AO:أنغولا,CV:الرأس الأخضر,ST:ساو تومي وبرينسيب"],
  ["horn", "ER:إريتريا,ET:إثيوبيا,DJ:جيبوتي,SO:الصومال"],
  ["eastAfrica", "KE:كينيا,UG:أوغندا,TZ:تنزانيا,RW:رواندا,BI:بوروندي,MZ:موزمبيق,MW:مالاوي,ZM:زامبيا,ZW:زيمبابوي,ZA:جنوب أفريقيا,NA:ناميبيا,BW:بوتسوانا,LS:ليسوتو,SZ:إسواتيني,MG:مدغشقر,MU:موريشيوس,KM:جزر القمر,SC:سيشل"],
  ["egypt", "EG:مصر"],
  ["north", "LY:ليبيا,TN:تونس,DZ:الجزائر,MA:المغرب,MR:موريتانيا,TR:تركيا,GB:بريطانيا,IE:أيرلندا,FR:فرنسا,DE:ألمانيا,NL:هولندا,BE:بلجيكا,LU:لوكسمبورغ,CH:سويسرا,AT:النمسا,IT:إيطاليا,ES:إسبانيا,PT:البرتغال,GR:اليونان,CY:قبرص,MT:مالطا,SE:السويد,NO:النرويج,DK:الدنمارك,FI:فنلندا,IS:آيسلندا,PL:بولندا,CZ:التشيك,SK:سلوفاكيا,HU:المجر,RO:رومانيا,BG:بلغاريا,RS:صربيا,HR:كرواتيا,SI:سلوفينيا,BA:البوسنة والهرسك,ME:الجبل الأسود,MK:مقدونيا الشمالية,AL:ألبانيا,XK:كوسوفو,UA:أوكرانيا,MD:مولدوفا,BY:بيلاروسيا,LT:ليتوانيا,LV:لاتفيا,EE:إستونيا,GE:جورجيا,AM:أرمينيا,US:أمريكا,CA:كندا,MX:المكسيك,BR:البرازيل,AR:الأرجنتين,CO:كولومبيا,VE:فنزويلا,PE:بيرو,CL:تشيلي,EC:الإكوادور,BO:بوليفيا,PY:باراغواي,UY:الأوروغواي,GY:غيانا,SR:سورينام,TT:ترينيداد وتوباغو,JM:جامايكا,CU:كوبا,DO:الدومينيكان,HT:هايتي,PA:بنما,CR:كوستاريكا,GT:غواتيمالا,HN:هندوراس,SV:السلفادور,NI:نيكاراغوا"],
  ["levant", "JO:الأردن,SY:سوريا,LB:لبنان,PS:فلسطين"],
  ["gulf", "KW:الكويت,BH:البحرين,QA:قطر,AE:الإمارات,OM:عُمان"],
  ["iraq", "IQ:العراق"],
  ["iran", "IR:إيران"],
  ["yemen", "YE:اليمن"],
  ["southAsia", "IN:الهند,PK:باكستان,BD:بنغلاديش,LK:سريلانكا,NP:نيبال,BT:بوتان,MV:جزر المالديف"],
  ["central", "AF:أفغانستان,AZ:أذربيجان,UZ:أوزبكستان,KZ:كازاخستان,TJ:طاجيكستان,TM:تركمانستان,KG:قيرغيزستان"],
  ["russia", "RU:روسيا"],
  ["east", "CN:الصين,JP:اليابان,KR:كوريا الجنوبية,MN:منغوليا,TW:تايوان,HK:هونغ كونغ,ID:إندونيسيا,MY:ماليزيا,SG:سنغافورة,BN:بروناي,TH:تايلاند,PH:الفلبين,VN:فيتنام,KH:كمبوديا,LA:لاوس,MM:ميانمار,AU:أستراليا,NZ:نيوزيلندا,FJ:فيجي,PG:بابوا غينيا الجديدة"],
];

export type Country = { code: string; name: string; flag: string } & Region;
const flag = (c: string) => String.fromCodePoint(...[...c].map((x) => 0x1f1a5 + x.charCodeAt(0)));
export const COUNTRIES: Country[] = [
  { code: "SA", name: "السعودية", flag: flag("SA"), air: "qarn" },
  ...LIST.flatMap(([r, s]) => s.split(",").map((p) => { const [code, name] = p.split(":"); return { code, name, flag: flag(code), ...R[r] }; })),
];
export const countryBy = (code: string) => COUNTRIES.find((c) => c.code === code) ?? null;

/** مدن السعودية: الساكن برّه المواقيت ميقاته اللي في طريقه، والساكن جواها يحرم من مكانه */
export type City = { key: string; name: string; miqat: MiqatKey | "home" | "makkah"; alt?: MiqatKey; via?: string };
export const SA_CITIES: City[] = [
  { key: "makkah", name: "مكة", miqat: "makkah" },
  { key: "jeddah", name: "جدة", miqat: "home" },
  { key: "inside", name: "مكان بين الميقات ومكة (بحرة، الشرائع…)", miqat: "home" },
  { key: "madinah", name: "المدينة", miqat: "dhul-hulaifa" },
  { key: "riyadh", name: "الرياض", miqat: "qarn" },
  { key: "east", name: "الدمام والخبر والأحساء", miqat: "qarn" },
  { key: "taif", name: "الطائف", miqat: "qarn", via: "السيل الكبير لو جاي بالطريق السريع، أو وادي محرم لو جاي بطريق الهدا" },
  { key: "qassim", name: "القصيم", miqat: "qarn", alt: "dhul-hulaifa", via: "قرن المنازل لو جاي بطريق الرياض أو الطائف، وذو الحليفة لو جاي عن طريق المدينة" },
  { key: "tabuk", name: "تبوك والشمال", miqat: "juhfa", alt: "dhul-hulaifa", via: "الجحفة (رابغ) لو جاي بطريق الساحل، وذو الحليفة لو جاي عن طريق المدينة" },
  { key: "yanbu", name: "ينبع ورابغ", miqat: "juhfa" },
  { key: "jizan", name: "جيزان", miqat: "yalamlam" },
  { key: "abha", name: "أبها وخميس مشيط والباحة", miqat: "qarn", alt: "yalamlam", via: "قرن المنازل لو جاي بطريق الطائف، ويلملم لو جاي بطريق الساحل" },
  { key: "najran", name: "نجران", miqat: "qarn", alt: "yalamlam", via: "أول ميقات بتمر عليه في طريقك: قرن المنازل أو يلملم" },
];

export const mapUrl = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
/** الدول اللي ميقاتها الأساسي ده (للصفحة الخاصة بكل ميقات) */
export const countriesOf = (k: MiqatKey) => COUNTRIES.filter((c) => c.code !== "SA" && (c.air === k || c.land === k || c.sea === k));
