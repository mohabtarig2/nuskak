import { LANDING_CSS, LANDING_SYMBOL, LANDING_TAWAF } from "./landing-art";
import { categoryLabel, type ArticleCard } from "./articles";
import type { TripCard } from "./trips";
import { HIT_JS } from "./hits";
import { SPLASH_BOOT, SPLASH_CSS, SPLASH_HTML } from "./splash";

/**
 * محتوى الصفحة التعريفية. يُكتب من الإدارة (الإعدادات ← الصفحة التعريفية) ويُحفظ في Setting بمفتاح "landing".
 * هذا الملف بدون أسرار وبدون قاعدة بيانات: يعمل في الخادم (الصفحة) وفي المتصفح (المعاينة الحية) بنفس النتيجة.
 */
export type LandingButton = { label: string; href: string };
export type FloatButton = LandingButton & { icon: string };
export type LandingItem = { title: string; text: string; icon?: string };
export type SectionType = "strip" | "steps" | "cards" | "list" | "faq" | "text" | "cta" | "guide" | "articles" | "trips" | "tools" | "contest" | "ferry";
/** عبّارة في الصفحة الرئيسية: أقرب رحلاتها وسعر المعتمر لو معروض */
export type FerryCard = { name: string; operator: string; note: string; route: string; dates: string[]; more: number; klasses: string[]; price: string | null };
/** بطاقة المسابقة المفتوحة في الصفحة التعريفية */
export type ContestCard = { title: string; prize: string; href: string; when: string };
export type LandingSection = {
  id: string;
  type: SectionType;
  on: boolean;
  menu: string; // اسمه في القائمة العلوية (فاضي = لا يظهر فيها)
  kick: string;
  title: string;
  text: string;
  note: string;
  items: LandingItem[];
  buttons: LandingButton[];
};
export type Landing = {
  seo: { title: string; description: string };
  whatsapp: string; // أرقام فقط، للأزرار التي رابطها WA
  nav: LandingButton;
  float: FloatButton[]; // أزرار ثابتة تبقى ظاهرة مع النزول
  hero: { kick: string; title: string; text: string; buttons: LandingButton[] };
  sections: LandingSection[];
  footer: { text: string; note: string };
};

/** رابط خاص: يفتح واتساب على الرقم المكتوب في «عام». بدون رقم لا يظهر الزر */
export const WA = "whatsapp";

/** يُكتب في أي نص ويتبدّل بسعر المعتمر الساري من صفحة الأسعار، فلا يختلف السعر المعلن عن المحسوب */
export const PRICE = "{السعر}";
export const NO_PRICE = "اسألنا على واتساب";
const withPrice = (c: Landing, price?: string | null): Landing => JSON.parse(JSON.stringify(c).split(PRICE).join(JSON.stringify(price || NO_PRICE).slice(1, -1)));

export const SECTION_TYPES: { key: SectionType; label: string; hint: string; item?: string }[] = [
  { key: "text", label: "نص حر", hint: "عنوان وفقرات وأزرار — لأي كلام تريده" },
  { key: "cards", label: "بطاقات", hint: "مميزات أو خدمات أو باقات", item: "بطاقة" },
  { key: "steps", label: "خطوات مرقّمة", hint: "بطاقات بأرقام بالترتيب", item: "خطوة" },
  { key: "list", label: "قائمة بأيقونات", hint: "مثل المستندات المطلوبة", item: "بند" },
  { key: "faq", label: "أسئلة وأجوبة", hint: "السؤال يفتح جوابه بالضغط", item: "سؤال" },
  { key: "strip", label: "شريط ذهبي", hint: "جمل قصيرة في سطر واحد", item: "جملة" },
  { key: "cta", label: "دعوة للتواصل", hint: "خلفية خضراء ونص وأزرار" },
  { key: "guide", label: "دليل العمرة المتحرك", hint: "رسم الطواف المتحرك ونص وأزرار" },
  { key: "articles", label: "آخر المقالات", hint: "آخر 3 مقالات منشورة، تتحدث براها" },
  { key: "trips", label: "العروض والأفواج", hint: "أول 3 عروض حجزها مفتوح، والمميز قبل" },
  { key: "tools", label: "أدوات المعتمر", hint: "رحلتي في العمرة، دفتر الوصايا، العدّاد، كرت أدعو لي، الجواز، الميقات" },
  { key: "ferry", label: "تذاكر البواخر", hint: "العبّارات بأقرب رحلاتها (سواكن ← جدة)، تتحدث براها من جدول الرحلات" },
  { key: "contest", label: "المسابقة المفتوحة", hint: "بتظهر براها لما تكون في مسابقة مفتوحة، وتختفي لما تتقفل" },
];

export const ICON_PATHS: Record<string, { label: string; svg: string }> = {
  check: { label: "علامة صح", svg: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16 9.5"/>' },
  no: { label: "غير شامل", svg: '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>' },
  passport: { label: "جواز", svg: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M9 17h6"/>' },
  person: { label: "صورة شخصية", svg: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' },
  file: { label: "مستند", svg: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M9 14h6M9 17h4"/>' },
  phone: { label: "هاتف", svg: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>' },
  clock: { label: "وقت", svg: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>' },
  money: { label: "دفع", svg: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.8"/><path d="M6 12h.01M18 12h.01"/>' },
  whatsapp: { label: "واتساب", svg: '<path d="M3 21l1.7-5A8.5 8.5 0 1 1 8 19.3z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.6-2-1-1 .8c-.8-.4-1.4-1-1.8-1.8l.8-1-1-2z"/>' },
  tawaf: { label: "الطواف", svg: '<path d="M8.5 9.5 12 8l3.5 1.5v5L12 16l-3.5-1.5z"/><path d="M8.5 11.3 12 12.6l3.5-1.3"/><path class="orb" d="M20.5 9A9 9 0 1 0 21 12M21 5v4h-4"/>' },
  plane: { label: "طيران", svg: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.500 1.500L13 8 4.800 6.200c-.5-.1-.9.1-1.100.5l-.3.5c-.2.5-.1 1 .3 1.300L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.500 5.300c.3.4.8.5 1.300.3l.5-.2c.4-.3.6-.7.5-1.200z"/>' },
  gift: { label: "هدية", svg: '<rect x="3.5" y="8" width="17" height="4.500" rx="1"/><path d="M5 12.500V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.500M12 8v13"/><path d="M12 8C9 8 7 7 7 5a2 2 0 0 1 2-2c2 0 3 2.500 3 5zM12 8c3 0 5-1 5-3a2 2 0 0 0-2-2c-2 0-3 2.500-3 5z"/>' },
  pin: { label: "موقع", svg: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>' },
  shield: { label: "أمان", svg: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/>' },
};

export function newSection(type: SectionType): LandingSection {
  const has = !!SECTION_TYPES.find((t) => t.key === type)?.item;
  return {
    id: `s${Math.random().toString(36).slice(2, 8)}`, type, on: true, menu: "", kick: "", title: "", text: "", note: "",
    items: has ? [{ title: "", text: "", ...(type === "list" ? { icon: "check" } : {}) }] : [], buttons: [],
  };
}

const sec = (s: Partial<LandingSection> & Pick<LandingSection, "id" | "type">): LandingSection => ({ on: true, menu: "", kick: "", title: "", text: "", note: "", items: [], buttons: [], ...s });
const LOGIN = { label: "تسجيل الدخول", href: "/login" };
const GIFT = { label: "أهدِ عمرة", href: "/gift" };
export const DEFAULT_FLOAT: FloatButton[] = [{ label: "واتساب", href: WA, icon: "whatsapp" }, { label: "عدّ الأشواط", href: "/counter", icon: "tawaf" }];

/** قسما الدليل والمقالات. prisma/seed.ts يضيفهما مرة واحدة لصفحة محفوظة قبل وجودهما */
export const GUIDE_SECTION = sec({
  id: "guide", type: "guide", menu: "دليل العمرة", kick: "اتعلم المناسك قبل ما تسافر", title: "عمرتك خطوة بخطوة، بالرسم المتحرك",
  text: "من الإحرام إلى الحلق، وعدّاد أشواط تستعمله وأنت في الحرم، وأدعية بمصادرها تنسخها بضغطة.",
  buttons: [{ label: "افتح الدليل", href: "/umrah" }, { label: "الأدعية", href: "/duas" }],
});
export const ARTICLES_SECTION = sec({
  id: "articles", type: "articles", menu: "المقالات", title: "اقرا واستعد",
  buttons: [{ label: "كل المقالات", href: "/blog" }],
});
export const TRIPS_SECTION = sec({
  id: "trips", type: "trips", menu: "العروض", title: "أفواج وعروض العمرة",
  buttons: [{ label: "كل العروض", href: "/offers" }],
});
export const FERRY_SECTION = sec({
  id: "ferry", type: "ferry", menu: "البواخر", kick: "سواكن ← جدة", title: "تذاكر البواخر للعمرة",
  text: "اختار العبّارة والتاريخ من الجدول، وأرسل جوازك وإشعار التحويل، وتستلم تذكرتك PDF.",
  buttons: [{ label: "شوف الجدول واحجز", href: "/ferry" }],
});
/** يضيف قسم البواخر بعد العروض (أو بعد السعر)، ولا يكرره. يختفي لو ما في رحلات */
export function withFerry(c: Landing): Landing {
  if (c.sections.some((s) => s.type === "ferry")) return c;
  let at = c.sections.findIndex((s) => s.type === "trips") + 1;
  if (!at) at = Math.max(c.sections.findIndex((s) => s.id === "price"), c.sections.findIndex((s) => s.type === "strip")) + 1;
  return { ...c, sections: [...c.sections.slice(0, at), FERRY_SECTION, ...c.sections.slice(at)] };
}
export const TOOLS_SECTION = sec({
  id: "tools", type: "tools", menu: "الأدوات", title: "أدوات المعتمر",
  text: "من التجهيز لحدي ما تكمّل عمرتك: تعرف ميقاتك، وتفحص جوازك، وتعدّ أشواطك، وتشيل وصايا أهلك بالدعاء.",
  buttons: [{ label: "كل الأدوات", href: "/tools" }],
});
export const CONTEST_SECTION = sec({ id: "contest", type: "contest", menu: "المسابقات", kick: "مسابقة مفتوحة الآن", title: "", text: "المشاركة مجانية. جاوب على أسئلة بسيطة عن العمرة وادخل القرعة، وادعُ أهلك برابطك الخاص." });
/** يضيف المسابقة بعد الشريط، والأدوات قبل الدليل (أو قبل الأسئلة)، ولا يكرر الموجود */
export function withTools(c: Landing): Landing {
  let s = c.sections;
  if (!s.some((x) => x.type === "contest")) { const at = s.findIndex((x) => x.type === "strip") + 1; s = [...s.slice(0, at), CONTEST_SECTION, ...s.slice(at)]; }
  if (!s.some((x) => x.type === "tools")) { let at = s.findIndex((x) => x.type === "guide"); if (at < 0) at = s.findIndex((x) => x.type === "faq" || x.type === "cta"); if (at < 0) at = s.length; s = [...s.slice(0, at), TOOLS_SECTION, ...s.slice(at)]; }
  return s === c.sections ? c : { ...c, sections: s };
}
/** يضيف قسم العروض بعد السعر (أو بعد الشريط)، ولا يكرره. القسم لا يظهر لو ما في عرض منشور */
export function withTrips(c: Landing): Landing {
  if (c.sections.some((s) => s.type === "trips")) return c;
  const at = Math.max(c.sections.findIndex((s) => s.id === "price"), c.sections.findIndex((s) => s.type === "strip")) + 1;
  return { ...c, sections: [...c.sections.slice(0, at), TRIPS_SECTION, ...c.sections.slice(at)] };
}
const swapTop = (c: Landing, from: string, to: LandingButton): Landing => {
  const sw = (b: LandingButton) => (b.href === from ? to : b);
  return { ...c, nav: sw(c.nav), hero: { ...c.hero, buttons: c.hero.buttons.map(sw) } };
};
/** زر الدخول أعلى الصفحة وفي الواجهة يصير «أهدِ عمرة»، والعكس لو الإهداء مقفول */
export const withGift = (c: Landing) => swapTop(c, "/login", GIFT);
export const withoutGift = (c: Landing) => swapTop(c, "/gift", LOGIN);
/** يضيف القسمين قبل الأسئلة (أو في الآخر)، ولا يكرر الموجود */
export function withGuide(c: Landing): Landing {
  const add = [GUIDE_SECTION, ARTICLES_SECTION].filter((n) => !c.sections.some((s) => s.type === n.type));
  if (!add.length) return c;
  const at = c.sections.findIndex((s) => s.type === "faq" || s.type === "cta");
  const i = at < 0 ? c.sections.length : at;
  return { ...c, sections: [...c.sections.slice(0, i), ...add, ...c.sections.slice(i)] };
}

export const DEFAULT_LANDING: Landing = withFerry(withTools(withTrips(withGuide({
  seo: { title: "تأشيرة عمرة من السودان أونلاين | زائرون", description: "قدّم على تأشيرة العمرة من جوّالك: السعر معلن والمطلوبات واضحة، وتتابع طلبك حتى صدور التأشيرة. ومعاها دليل العمرة والأدعية وأدوات المعتمر مجاناً." },
  whatsapp: "",
  nav: GIFT,
  float: DEFAULT_FLOAT,
  hero: {
    kick: "تأشيرات العمرة",
    title: "تأشيرة عمرتك تبدأ من هنا",
    text: "خطوات سهلة، ومتابعة شخصية من لحظة اختيار باقتك حتى موعد سفرك. أرسل مستنداتك ونتولّى الباقي.",
    buttons: [GIFT, { label: "كيف نعمل؟", href: "#steps" }],
  },
  sections: [
    sec({ id: "strip", type: "strip", on: false, items: ["تقديم إلكتروني بالكامل", "متابعة حتى موعد السفر", "رد سريع على واتساب"].map((title) => ({ title, text: "" })) }),
    sec({
      id: "steps", type: "steps", menu: "الخطوات", title: "تأشيرة العمرة في ٣ خطوات",
      items: [
        { title: "اختر باقتك", text: "حدّد موعد السفر وعدد المعتمرين، ونقترح عليك الباقة المناسبة." },
        { title: "أرسل مستنداتك", text: "صورة الجواز والصورة الشخصية فقط، ونراجعها قبل التقديم." },
        { title: "استلم تأشيرتك", text: "تصلك التأشيرة، ونرافقك حتى موعد رحلتك." },
      ],
    }),
    sec({
      id: "docs", type: "list", menu: "المستندات", title: "المستندات المطلوبة",
      text: "قائمة قصيرة، ونخبرك فوراً إن احتجنا شيئاً إضافياً حسب جنسيتك.", note: "أرسل مستنداتك ونتولّى الباقي",
      items: [
        { icon: "passport", title: "جواز سفر ساري المفعول", text: "صالح لمدة ٦ أشهر على الأقل" },
        { icon: "person", title: "صورة شخصية حديثة", text: "بخلفية بيضاء وإضاءة واضحة" },
        { icon: "file", title: "مستندات إضافية", text: "تختلف حسب الجنسية — اسألنا" },
      ],
    }),
    sec({
      id: "faq", type: "faq", menu: "أسئلة شائعة", title: "أسئلة شائعة",
      items: [
        { title: "كم تستغرق التأشيرة؟", text: "تختلف المدة حسب الموسم والجنسية. نخبرك بالمدة المتوقعة عند استلام مستنداتك، ونبقيك على اطلاع حتى صدورها." },
        { title: "هل أحتاج لزيارة مكتب؟", text: "لا، كل الخطوات تتم عن بُعد: ترسل المستندات وتستلم التأشيرة إلكترونياً." },
        { title: "هل يمكن التقديم لعائلة كاملة؟", text: "نعم، حدّد عدد المعتمرين عند اختيار الباقة وأرسل مستندات كل فرد، ونجهّز الطلبات معاً." },
        { title: "كيف أتابع حالة طلبي؟", text: "نتابع معك مباشرة على واتساب في كل مرحلة، من المراجعة إلى صدور التأشيرة." },
      ],
    }),
    sec({
      id: "contact", type: "cta", kick: "لبّيك اللهمّ عمرة", title: "عندك حساب في زائرون؟",
      text: "ادخل لحسابك وقدّم طلبك أونلاين، وتابعه لحظة بلحظة.",
      buttons: [LOGIN, { label: "راسلنا على واتساب", href: WA }],
    }),
  ],
  footer: { text: "زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.", note: "© زائرون" },
}))));

/**
 * نص مقترح: تأشيرة بدون خدمات بسعر معلن. الأقسام المخفية جاهزة لوقتها:
 * الباقات (لما يتوفر شريك الخدمات)، الإهداء، الإثباتات (لما تصدر تأشيرات ويأذن أصحابها).
 */
const APPLY = { label: "قدّم الآن", href: "/register" };
const ASK = { label: "اسألنا على واتساب", href: WA };
export const SUGGESTED_LANDING: Landing = withFerry(withTools(withTrips({
  seo: { title: "زائرون | تأشيرة عمرة من السودان بسعر معلن", description: "تأشيرة عمرة بدون خدمات: السعر والمطلوبات قدامك من البداية، وتتابع طلبك أونلاين حتى صدور التأشيرة." },
  whatsapp: "",
  nav: GIFT,
  float: DEFAULT_FLOAT,
  hero: {
    kick: "تأشيرة عمرة من السودان",
    title: "تأشيرة عمرتك بسعر واضح",
    text: "السعر والمطلوبات قدامك من البداية. قدّم من جوالك، وتابع طلبك حتى تصدر التأشيرة.",
    buttons: [APPLY, { label: "شوف السعر", href: "#price" }],
  },
  sections: [
    sec({ id: "strip", type: "strip", on: false, items: ["سعر معلن", "تقديم أونلاين", "متابعة حتى صدور التأشيرة"].map((title) => ({ title, text: "" })) }),
    sec({
      id: "price", type: "list", menu: "السعر", kick: "تأشيرة عمرة بدون خدمات", title: `السعر: ${PRICE}`,
      text: "للشخص الواحد بالجواز السوداني. السعر للتأشيرة والمتابعة فقط، والباقي ترتّبه بنفسك.",
      items: [
        { icon: "check", title: "رسوم التأشيرة", text: "" },
        { icon: "check", title: "مراجعة مستنداتك قبل التقديم", text: "عشان ما يتأخر طلبك بسبب صورة أو بيان ناقص" },
        { icon: "check", title: "متابعة حتى صدور التأشيرة", text: "الحالة تظهر في حسابك" },
        { icon: "no", title: "غير شامل: السفر والسكن", text: "ولا المواصلات والوجبات" },
      ],
      buttons: [APPLY, ASK],
    }),
    sec({
      id: "docs", type: "list", menu: "المطلوبات", title: "المطلوبات كاملة",
      text: "لو جاهزة عندك، تقديمك ما بياخد وقت.",
      items: [
        { icon: "passport", title: "صورة صفحة بيانات الجواز", text: "ساري ٦ أشهر على الأقل. صوّر الصفحة كاملة، بإضاءة واضحة وبدون لمعة" },
        { icon: "person", title: "صورة شخصية", text: "بخلفية بيضاء" },
        { icon: "file", title: "صورة هوية الضامن", text: "مواطن سعودي أو مقيم في السعودية" },
        { icon: "phone", title: "جوال الضامن المسجّل في أبشر", text: "تأكد إنه جاهز يوافق على الاستضافة" },
      ],
    }),
    sec({
      id: "steps", type: "steps", menu: "الخطوات", title: "من جوازك حتى التأشيرة",
      items: [
        { title: "افتح حسابك", text: "وقدّم لنفسك أو لأي شخص من أسرتك." },
        { title: "ارفع المطلوبات", text: "نراجعها، ولو في حاجة ناقصة نوضّح ليك شنو بالضبط." },
        { title: "ادفع وتابع", text: "تابع حالة الطلب من حسابك، ونزّل التأشيرة أول ما تصدر." },
      ],
      buttons: [APPLY],
    }),
    sec({
      id: "gift", type: "cta", on: false, menu: "أهدِ عمرة", kick: "أهدِ عمرة لمن تحب", title: "أمك نفسها في عمرة؟ خليها مفاجأة منك",
      text: "ادفع تأشيرة العمرة عن شخص عزيز عليك، ونجهّز ليك بطاقة إهداء باسمه. هو يقدّم مستنداته ويختار الوقت المناسب ليه.\n\nالإهداء لشخص واحد، وما بيتحول ولا بيُسترد.",
      buttons: [{ label: "جهّز الهدية", href: "/gift" }, ASK],
    }),
    sec({
      id: "packages", type: "cards", on: false, menu: "الباقات", kick: "تأشيرة مع الخدمات", title: "باقات العمرة الكاملة",
      text: "التأشيرة والسفر والسكن والمواصلات في باقة واحدة.",
      items: [
        { title: "باقة البحر", text: "عدد الليالي:\nفندق مكة وبُعده عن الحرم:\nفندق المدينة:\nالسعر للشخص:" },
        { title: "باقة الطيران", text: "عدد الليالي:\nفندق مكة وبُعده عن الحرم:\nفندق المدينة:\nالسعر للشخص:" },
      ],
      buttons: [{ label: "احجز على واتساب", href: WA }],
    }),
    sec({
      id: "proof", type: "cards", on: false, kick: "من عملائنا", title: "تأشيرات صدرت، وكلام أصحابها",
      items: [{ title: "اسم العميل (بإذنه)", text: "اكتب كلامه هنا كما قاله." }],
    }),
    GUIDE_SECTION,
    ARTICLES_SECTION,
    sec({
      id: "faq", type: "faq", menu: "أسئلة شائعة", title: "أسئلة شائعة",
      items: [
        { title: "«بدون خدمات» يعني شنو؟", text: "يعني السعر للتأشيرة ومتابعتها فقط. تذاكر السفر والسكن والمواصلات والوجبات عليك، وترتّبها بالطريقة التناسبك." },
        { title: "مين هو الضامن؟", text: "شخص في السعودية، مواطن أو مقيم، يستضيفك. محتاجين صورة هويته ورقم جواله المسجّل في أبشر. **كلّمه من البداية**: بيصله طلب موافقة، وبدون موافقته عمرتك ممكن تتعطل، فما تحجز تذكرتك قبلها." },
        { title: "أصوّر الجواز كيف؟", text: "صوّر صفحة البيانات كاملة من فوق، بدون قص وبدون لمعة، وكل الحروف والأرقام مقروءة. لو الصورة ما واضحة بنطلب منك تعيدها قبل ما نقدّم." },
        { title: "كم تستغرق التأشيرة؟", text: "المدة تختلف حسب الموسم. اسألنا عن المدة الحالية قبل ما تقدّم، وتابع حالة طلبك من حسابك." },
        { title: "بنت أو ولد عمره أقل من 18 ومسافر لوحده؟", text: "الشروط بتختلف حسب العمر وحالة السفر. اسألنا قبل ما تدفع أو تحجز، ونأكد ليك المطلوب لحالتك." },
        { title: "أقدر أقدّم لأهلي؟", text: "نعم. من حساب واحد تقدّم لأكثر من شخص، وكل شخص بمستنداته." },
        { title: "لو ألغيت الطلب أو ما اتقبل؟", text: "لو ألغيته أو رفضناه في المراجعة قبل ما يتقدّم، يرجع المبلغ كامل لرصيدك في المنصة. بعد التقديم يعتمد على مرحلة الطلب، ونوضّحها ليك قبل الإلغاء." },
        { title: "كيف أدفع؟", text: "بتحويل بنكي بالريال أو بالجنيه السوداني، للحساب الظاهر ليك في المنصة، وترفع صورة الإيصال. الأقساط ما متوفرة حالياً." },
        { title: "عندكم باقات بالفندق والسفر؟", text: "حالياً بنقدّم التأشيرة فقط." },
      ],
    }),
    sec({
      id: "contact", type: "cta", kick: "لبّيك اللهمّ عمرة", title: "عندك سؤال قبل ما تقدّم؟",
      text: "اسألنا، أو افتح حسابك وابدأ طلبك.",
      buttons: [APPLY, ASK],
    }),
  ],
  footer: { text: "زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.", note: "© زائرون" },
})));

// ── التنظيف قبل الحفظ (والقراءة): حدود للطول والعدد، وروابط آمنة فقط ──
export const LIMITS = { short: 160, text: 3000, sections: 30, items: 40, buttons: 4, float: 2 };
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const arr = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);
const one = (v: unknown, max = LIMITS.short) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const many = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").trim().slice(0, LIMITS.text) : "");

/** يقبل: واتساب، مسار داخلي، مرساة، https، mailto، tel. غير ذلك يرجع فاضي */
export function cleanHref(v: unknown): string {
  const s = typeof v === "string" ? v.trim().slice(0, 500) : "";
  if (!s || s === WA) return s;
  if (/[\s<>"'\\]/.test(s)) return "";
  if (/^#[\w-]+$/.test(s) || /^\/(?!\/)/.test(s) || /^https?:\/\/[^/]/i.test(s) || /^(mailto|tel):\S+$/i.test(s)) return s;
  return /^[\w-]+(\.[\w-]+)+([/?#]\S*)?$/.test(s) ? `https://${s}` : "";
}
const button = (v: unknown): LandingButton => ({ label: one(obj(v).label, 60), href: cleanHref(obj(v).href) });
const buttons = (v: unknown) => arr(v, LIMITS.buttons).map(button).filter((b) => b.label || b.href);

export function cleanLanding(input: unknown): Landing {
  const r = obj(input), seo = obj(r.seo), hero = obj(r.hero), footer = obj(r.footer);
  const seen = new Set<string>();
  return {
    seo: { title: one(seo.title), description: one(seo.description, 300) },
    whatsapp: one(r.whatsapp, 30).replace(/\D/g, "").replace(/^00/, ""),
    nav: button(r.nav),
    // صفحة محفوظة قبل وجود الأزرار الثابتة تأخذ الافتراضي، والمحذوفة من المحرر تبقى محذوفة
    float: Array.isArray(r.float) ? arr(r.float, LIMITS.float).map((b) => ({ ...button(b), icon: Object.hasOwn(ICON_PATHS, String(obj(b).icon)) ? String(obj(b).icon) : "check" })).filter((b) => b.label || b.href) : DEFAULT_FLOAT,
    hero: { kick: one(hero.kick), title: one(hero.title), text: many(hero.text), buttons: buttons(hero.buttons) },
    sections: arr(r.sections, LIMITS.sections).map(obj).filter((s) => SECTION_TYPES.some((t) => t.key === s.type)).map((s) => {
      const type = s.type as SectionType;
      let id = /^[a-z][\w-]{0,30}$/i.test(String(s.id)) ? String(s.id) : newSection(type).id;
      while (seen.has(id) || id === "top" || id === "mark") id = newSection(type).id;
      seen.add(id);
      return {
        id, type, on: s.on !== false, menu: one(s.menu, 40), kick: one(s.kick), title: one(s.title), text: many(s.text), note: one(s.note),
        items: arr(s.items, LIMITS.items).map(obj).map((i) => ({ title: one(i.title), text: many(i.text), ...(type === "list" ? { icon: Object.hasOwn(ICON_PATHS, String(i.icon)) ? String(i.icon) : "check" } : {}) })).filter((i) => i.title || i.text),
        buttons: buttons(s.buttons),
      };
    }),
    footer: { text: one(footer.text, 300), note: one(footer.note) },
  };
}

// ── العرض ──
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
/** **عريض** وسطر جديد. كل النص يُهرَّب أولاً */
const rich = (s: string) => esc(s).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");
const paras = (s: string) => s.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p>${rich(p)}</p>`).join("");
const arDigits = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);

/** me: رابط حساب الزول المسجّل دخول، يظهر «حسابي» بدل «دخول» */
/** أدوات المعتمر في الصفحة التعريفية: الرابط، الاسم، الوصف، أيقونة */
const FOOT_LINKS: [string, string][] = [["/ferry", "تذاكر البواخر"], ["/umrah", "دليل العمرة المتحرك"], ["/duas", "الأدعية"], ["/blog", "المقالات"], ["/offers", "العروض والأفواج"], ["/gift", "أهدِ عمرة"], ["/contests", "المسابقات"]];
const TOOL_CARDS: [string, string, string, string][] = [
  ["/my-umrah", "رحلتي في العمرة", "خطوات العمرة بالترتيب، وفي الآخر كرت «تقبّل الله» لأهلك.", '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'],
  ["/wasaya", "دفتر الوصايا", "الناس الوصّوك بالدعاء في قائمة، تدعي ليهم قدام الكعبة.", '<path d="M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z"/><path d="M6 3a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2M10 8h5M10 12h5"/>'],
  ["/counter", "عدّاد الأشواط", "زر واحد كبير مع كل شوط في الطواف والسعي.", ICON_PATHS.tawaf.svg],
  ["/dua-card", "كرت «أدعو لي»", "أرسل كرت لزول ماشي عمرة، عشان ما ينساك من دعواته.", '<path d="M12 20s-7-4.4-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.7C19 15.6 12 20 12 20z"/>'],
  ["/passport-check", "جوازك صالح؟", "تعرف إذا جوازك ساري المدة المطلوبة للعمرة.", ICON_PATHS.passport.svg],
  ["/miqat", "ميقاتك وين؟", "من أي بلد في العالم، بالطيارة أو البر أو البحر.", ICON_PATHS.pin.svg],
];

export function renderLandingBody(raw: Landing, price?: string | null, articles: ArticleCard[] = [], trips: TripCard[] = [], me?: string, contest?: ContestCard | null, ferries: FerryCard[] = []): string {
  const c = withPrice(raw, price);
  const link = (b: LandingButton, cls: string, style = "") => {
    const href = b.href === WA ? (c.whatsapp ? `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(`السلام عليكم، من موقع زائرون: ${b.label}`)}` : "") : cleanHref(b.href);
    if (!b.label || !href) return "";
    const ext = /^https?:/i.test(href) ? ' target="_blank" rel="noopener"' : "";
    return `<a class="btn ${cls}"${style} href="${esc(href)}"${ext}>${esc(b.label)}</a>`;
  };
  // زر واتساب بدون رقم مكتوب: يأخذ مكانه زر أعلى الصفحة، عشان المكان ما يفضى
  const floats = c.float.map((b) => (b.href === WA && !c.whatsapp ? { ...c.nav, icon: c.nav.href === "/gift" ? "gift" : "person" } : b)).map((b, i) => link(b, `fl ${i ? "fl-b" : "fl-a"}`).replace(/^(<a[^>]*>)/, `$1<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[b.icon]?.svg ?? ""}</svg>`)).join("");
  const row = (bs: LandingButton[], first: string, rest: string) => bs.map((b, i) => link(b, i ? rest : first)).join("");
  const head = (s: LandingSection) =>
    s.kick || s.title || s.text ? `<div class="head">${s.kick ? `<p class="kick">${esc(s.kick)}</p>` : ""}${s.title ? `<h2>${esc(s.title)}</h2>` : ""}${s.text ? `<p style="color:var(--mut);margin:8px 0 0">${rich(s.text)}</p>` : ""}</div>` : "";
  const mark = (w: number, h: number) => `<svg width="${w}" height="${h}" viewBox="0 0 112 120" aria-hidden="true"><use href="#mark" fill="#F3EBDD"/></svg>`;
  const note = (s: LandingSection) => (s.note ? `<div class="note">${mark(30, 32)}${esc(s.note)}</div>` : "");

  let plain = 0; // الأقسام الفاتحة تتبادل خلفيتين
  const section = (s: LandingSection) => {
    const at = `id="${esc(s.id)}" data-s="${esc(s.id)}"`;
    const acts = row(s.buttons, "b-dark", "b-line");
    const foot = note(s) + (acts ? `<div class="cta acts">${acts}</div>` : "");
    if (s.type === "contest") {
      if (!contest) return "";
      return `<section class="band contest" ${at}><div class="wrap"><div class="ct-in"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#D9A852" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/></svg><div>${s.kick ? `<p class="kick">${esc(s.kick)}</p>` : ""}<h2>${esc(s.title || contest.title)}</h2>${contest.prize ? `<p class="ct-prize">الجائزة: <b>${esc(contest.prize)}</b></p>` : ""}${s.text ? `<p>${rich(s.text)}</p>` : ""}${contest.when ? `<p class="ct-when">${esc(contest.when)}</p>` : ""}</div><a class="btn b-gold" href="${esc(contest.href)}">شارك مجاناً</a></div></div></section>`;
    }
    if (s.type === "strip") return `<div class="strip" role="note" ${at}><div class="wrap">${s.items.map((i) => `<span>${esc(i.title)}</span>`).join("")}</div></div>`;
    if (s.type === "cta") {
      return `<section class="band contact" ${at}><div class="wrap"><div>${s.kick ? `<div class="ruqaa">${esc(s.kick)}</div>` : ""}${s.title ? `<h2 style="margin-top:12px">${esc(s.title)}</h2>` : ""}${paras(s.text)}</div><div class="col">${row(s.buttons, "b-gold", "b-line")}</div></div></section>`;
    }
    if (s.type === "guide") {
      return `<section class="band guide" ${at}><div class="wrap"><div>${s.kick ? `<p class="kick">${esc(s.kick)}</p>` : ""}${s.title ? `<h2>${esc(s.title)}</h2>` : ""}${paras(s.text)}${s.buttons.length ? `<div class="cta">${row(s.buttons, "b-gold", "b-line")}</div>` : ""}</div>${LANDING_TAWAF}</div></section>`;
    }
    const alt = plain++ % 2 ? " alt" : "";
    if (s.type === "articles") {
      const fill = (t: string) => esc(t.split(PRICE).join(price || NO_PRICE));
      return `<section class="band${alt}" ${at}><div class="wrap">${head(s)}<div class="posts">${articles.map((a) => `<a class="post" href="/blog/${encodeURIComponent(a.slug)}">${a.cover ? `<img src="${esc(a.cover)}?w=800" alt="${esc(a.coverAlt)}" loading="lazy" decoding="async">` : ""}<small>${esc(categoryLabel(a.category))}</small><h3>${fill(a.title)}</h3><p>${fill(a.excerpt)}</p><span>اقرا المقال</span></a>`).join("")}</div>${foot}</div></section>`;
    }
    if (s.type === "trips") {
      return `<section class="band${alt}" ${at}><div class="wrap">${head(s)}<div class="trips">${trips.map((t) => `<a class="trip" href="/offers/${encodeURIComponent(t.slug)}"><small>${esc(t.when)}</small><h3>${esc(t.title)}</h3>${t.excerpt ? `<p>${esc(t.excerpt)}</p>` : ""}<div><b>${esc(t.price)}</b>${t.oldPrice ? ` <s>${esc(t.oldPrice)}</s>` : ""}<span>${esc(t.seats)}</span></div></a>`).join("")}</div>${foot}</div></section>`;
    }
    if (s.type === "ferry") {
      const ship = `<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1s1.2 1 2.5 1c2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M19.4 17.5 21 12H3l1.8 5.5"/><path d="M19 12V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v5"/><path d="M12 5V2M10 9h4"/></svg>`;
      return `<section class="band ferry${alt}" ${at}><div class="wrap">${head(s)}<div class="ferries">${ferries.map((x) => `<a class="fer" href="/ferry"><div class="fer-top">${ship}<div><h3>${esc(x.name)}</h3>${x.operator ? `<small>${esc(x.operator)}</small>` : ""}</div><span class="fer-route">${esc(x.route)}</span></div>${x.klasses.length ? `<p class="fer-k">${x.klasses.map((k) => `<span>${esc(k)}</span>`).join("")}</p>` : ""}<ul class="fer-d">${x.dates.map((d) => `<li>${esc(d)}</li>`).join("")}${x.more ? `<li class="more">+${x.more} رحلة</li>` : ""}</ul><div class="fer-foot">${x.price ? `<span>من <b>${esc(x.price)}</b></span>` : `<span class="fer-ask">السعر عند الحجز</span>`}<em>احجز</em></div></a>`).join("")}</div>${foot}</div></section>`;
    }
    if (s.type === "tools") {
      return `<section class="band${alt}" ${at}><div class="wrap">${head(s)}<div class="tools">${TOOL_CARDS.map(([href, t, d, svg]) => `<a class="tool" href="${href}"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#14231C" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${svg}</svg><span><h3>${t}</h3><p>${d}</p></span></a>`).join("")}</div>${foot}</div></section>`;
    }
    if (s.type === "steps" || s.type === "cards") {
      const last = s.items.length - 1;
      return `<section class="band${alt}" ${at}><div class="wrap">${head(s)}<div class="steps">${s.items.map((i, n) => `<article class="step${s.type === "steps" && n === last && n ? " last" : ""}">${s.type === "steps" ? `<div class="num">${arDigits(n + 1)}</div>` : ""}${i.title ? `<h3>${esc(i.title)}</h3>` : ""}${i.text ? `<p>${rich(i.text)}</p>` : ""}</article>`).join("")}</div>${foot}</div></section>`;
    }
    if (s.type === "list") {
      const li = s.items.map((i) => `<li><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#14231C" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(ICON_PATHS[i.icon ?? ""] ?? ICON_PATHS.check).svg}</svg><div><b>${esc(i.title)}</b>${i.text ? `<span>${rich(i.text)}</span>` : ""}</div></li>`).join("");
      return `<section class="band docs" style="background:var(${alt ? "--p" : "--c"})" ${at}><div class="wrap">${head(s) || "<div></div>"}<div><ul class="list">${li}</ul>${foot}</div></div></section>`;
    }
    if (s.type === "faq") {
      return `<section class="band faq${alt}" ${at}><div class="wrap">${head(s)}${s.items.map((i) => `<details><summary>${esc(i.title)}</summary><p>${rich(i.text)}</p></details>`).join("")}${foot}</div></section>`;
    }
    return `<section class="band${alt}" ${at}><div class="wrap">${head({ ...s, text: "" })}<div class="prose">${paras(s.text)}${foot}</div></div></section>`;
  };

  const shown = c.sections.filter((s) => s.on && (s.type !== "articles" || articles.length) && (s.type !== "trips" || trips.length) && (s.type !== "ferry" || ferries.length) && (s.type !== "contest" || !!contest));
  // المسابقة في القائمة: تودّي لصفحة المسابقات، وعليها نقطة ذهبية تنبض عشان الزائر يعرف إن في مسابقة شغالة
  const menu = shown.filter((s) => s.menu).map((s) => (s.type === "contest" ? `<a class="hot" href="/contests"><i aria-hidden="true"></i>${esc(s.menu === "المسابقة" ? "المسابقات" : s.menu)}</a>` : `<a href="#${esc(s.id)}">${esc(s.menu)}</a>`)).join("");
  const heroActs = row(c.hero.buttons, "b-gold", "b-line");
  return `${LANDING_SYMBOL}
<nav aria-label="القائمة الرئيسية"><div class="wrap">
<a class="brand" href="#top" aria-label="زائرون — الرئيسية">${mark(26, 28)}زائرون</a>
${menu ? `<div class="links">${menu}</div>` : ""}
<div style="display:flex;gap:8px;align-items:center">${me
  ? `${c.nav.href === "/login" ? "" : `<a class="enter" href="${esc(c.nav.href)}">${esc(c.nav.label)}</a>`}<a class="btn b-gold" href="${esc(me)}" style="min-height:40px;padding:0 16px">حسابي</a>`
  : `${c.nav.href === "/login" ? "" : '<a class="enter" href="/login">دخول</a>'}${link(c.nav, "b-gold", ' style="min-height:40px;padding:0 16px"')}`}</div>
</div></nav>
<header class="hero band" id="top" data-s="hero">
<picture class="hero-bg"><source media="(max-width:820px)" srcset="/img/hero-kaaba-m.webp"><img src="/img/hero-kaaba.webp" alt="الكعبة المشرفة وقت الغروب، من داخل المسجد الحرام" fetchpriority="high" decoding="async"></picture>
<div class="wrap"><div class="hero-txt">
${c.hero.kick ? `<div class="kick">${esc(c.hero.kick)}</div>` : ""}
<h1>${esc(c.hero.title)}</h1>
${c.hero.text ? `<p>${rich(c.hero.text)}</p>` : ""}
${heroActs ? `<div class="cta">${heroActs}</div>` : ""}
</div></div></header>
${shown.map(section).join("\n")}
${floats ? `<div class="floats" role="group" aria-label="أزرار سريعة" data-s="general">${floats}</div>` : ""}
<footer data-s="footer"><div class="wrap ft">
<div class="ft-about"><a class="brand" href="#top">${mark(22, 24)}زائرون</a>${c.footer.text ? `<p>${esc(c.footer.text)}</p>` : ""}</div>
<div><h4>أدوات المعتمر</h4>${TOOL_CARDS.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>
<div><h4>العمرة</h4>${FOOT_LINKS.map(([href, t]) => `<a href="${href}">${t}</a>`).join("")}</div>
<div><h4>تواصل معنا</h4>${c.whatsapp ? `<a class="ft-wa" href="https://wa.me/${esc(c.whatsapp)}" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS.whatsapp.svg}</svg>واتساب</a>` : ""}<a href="/login">دخول لحسابك</a><a href="/join">انضم كوكالة</a></div>
</div><div class="ft-bot"><div class="wrap"><span dir="ltr">zairoon.com</span>${c.footer.note ? `<span>${esc(c.footer.note)}</span>` : ""}</div></div></footer>`;
}

/** الأزرار الثابتة تظهر بعد ما الزائر ينزل من الواجهة، عشان ما تغطي أزرار أول شاشة */
const FLOATS_JS = `document.documentElement.classList.add("fl-js");(function(){var f=function(){var e=document.querySelector(".floats");if(e)e.classList.toggle("on",scrollY>innerHeight*.55)};addEventListener("scroll",f,{passive:true});addEventListener("DOMContentLoaded",f)})();`;
/** الصفحة كاملة. preview: داخل محرر الإدارة (بدون شاشة البداية وبدون سكربت) */
/** بيانات منظّمة لجوجل: منو زائرون، والموقع، وخدمة التأشيرة وسعرها */
function siteLd(base: string, desc: string, price?: string | null): string {
  const amount = price ? Number((price.replace(/,/g, "").match(/[\d.]+/) || [""])[0]) : NaN;
  const org = { "@type": "Organization", "@id": `${base}/#org`, name: "زائرون", alternateName: "Zairoon", url: `${base}/`, logo: `${base}/logo.png` };
  const site = { "@type": "WebSite", "@id": `${base}/#site`, name: "زائرون", url: `${base}/`, inLanguage: "ar", publisher: { "@id": `${base}/#org` } };
  const service = { "@type": "Service", name: "تأشيرة عمرة إلكترونية", serviceType: "تأشيرة عمرة", description: desc, provider: { "@id": `${base}/#org` }, areaServed: { "@type": "Country", name: "السودان" }, url: `${base}/`,
    ...(amount > 0 ? { offers: { "@type": "Offer", price: amount, priceCurrency: "SAR", url: `${base}/`, availability: "https://schema.org/InStock" } } : {}) };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [org, site, service] }).replace(/</g, "\\u003c");
}

export function renderLanding(raw: Landing, opts: { base: string; price?: string | null; articles?: ArticleCard[]; trips?: TripCard[]; preview?: boolean; me?: string; contest?: ContestCard | null; ferries?: FerryCard[] }): string {
  const c = withPrice(raw, opts.price);
  const title = esc(c.seo.title || "زائرون"), desc = esc(c.seo.description);
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${desc ? `<meta name="description" content="${desc}">` : ""}
<meta property="og:type" content="website"><meta property="og:locale" content="ar"><meta property="og:title" content="${title}">${desc ? `<meta property="og:description" content="${desc}">` : ""}
<meta property="og:url" content="${esc(opts.base)}/"><meta property="og:site_name" content="زائرون"><meta property="og:image" content="${esc(opts.base)}/img/og.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${opts.preview ? "" : `<link rel="canonical" href="${esc(opts.base)}/">
<script type="application/ld+json">${siteLd(opts.base, c.seo.description, opts.price)}</script>`}
<meta name="theme-color" content="#14231C">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;700;800&family=IBM+Plex+Sans+Arabic:wght@400;500;600&family=Aref+Ruqaa:wght@700&display=swap">
<style>
${LANDING_CSS}${opts.preview ? "[data-s]{cursor:pointer}[data-s]:hover{outline:3px solid #D9A852;outline-offset:-3px}nav{position:static}" : SPLASH_CSS}
</style>
</head>
<body>
${opts.preview ? "" : `<script>${SPLASH_BOOT}${HIT_JS}zrHit("/");${FLOATS_JS}</script><div class="zr-splash" aria-hidden="true">${SPLASH_HTML}</div>`}
${renderLandingBody(c, opts.price, opts.articles, opts.trips, opts.me, opts.contest, opts.ferries)}
</body>
</html>`;
}
