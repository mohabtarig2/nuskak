/** المسابقات: المشاركة مجانية دائماً (الجائزة من زائرون، والمشارك ما بيدفع شي) */
export type Question = { id: string; q: string; options: string[]; answer: number; cat: string };
/** السؤال زي ما بيوصل للمتصفح: بدون الإجابة الصحيحة */
export type PublicQuestion = { id: string; q: string; options: string[]; cat: string };

/** الأسئلة الافتراضية لو الأدمن ما كتب أسئلة */
export const DEFAULT_QUESTIONS: Question[] = [
  { id: "d1", cat: "الطواف", q: "كم عدد أشواط الطواف؟", options: ["خمسة", "سبعة", "ثلاثة"], answer: 1 },
  { id: "d2", cat: "الطواف", q: "الطواف بيبدأ من وين؟", options: ["مقام إبراهيم", "الحجر الأسود", "باب السلام"], answer: 1 },
  { id: "d3", cat: "الطواف", q: "أثناء الطواف، الكعبة بتكون على وين؟", options: ["على يمينك", "قدامك", "على يسارك"], answer: 2 },
  { id: "d4", cat: "الطواف", q: "بعد الطواف، الركعتين بنصليهم خلف شنو؟", options: ["مقام إبراهيم", "الحجر الأسود", "بئر زمزم"], answer: 0 },
  { id: "d5", cat: "السعي", q: "كم عدد أشواط السعي؟", options: ["سبعة", "ستة", "أربعة"], answer: 0 },
  { id: "d6", cat: "السعي", q: "السعي بيبدأ من وين؟", options: ["المروة", "الصفا", "الحجر الأسود"], answer: 1 },
  { id: "d7", cat: "الميقات", q: "ميقات أهل المدينة اسمه شنو؟", options: ["الجحفة", "يلملم", "ذو الحليفة (أبيار علي)"], answer: 2 },
  { id: "d8", cat: "المناسك", q: "شنو آخر عمل في العمرة؟", options: ["الحلق أو التقصير", "السعي", "شرب زمزم"], answer: 0 },
  { id: "d9", cat: "المناسك", q: "بئر زمزم في أي مدينة؟", options: ["المدينة المنورة", "جدة", "مكة المكرمة"], answer: 2 },
  { id: "d10", cat: "المناسك", q: "العمرة بتبدأ بشنو؟", options: ["الطواف", "الإحرام والنية من الميقات", "السعي"], answer: 1 },
];

const one = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** ينظّف أسئلة الأدمن: كل سؤال محتاج نص وخيارين على الأقل وإجابة صحيحة من الخيارات */
export function cleanQuestions(raw: unknown): Question[] {
  if (!Array.isArray(raw)) return [];
  const out: Question[] = [];
  for (const r of raw.slice(0, 100)) {
    if (!r || typeof r !== "object") continue;
    const x = r as Record<string, unknown>;
    const q = one(x.q, 300);
    const options = (Array.isArray(x.options) ? x.options : []).map((o) => one(o, 120)).filter(Boolean).slice(0, 6);
    const answer = Number(x.answer);
    if (!q || options.length < 2 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) continue;
    const id = one(x.id, 20).replace(/[^\w-]/g, "") || Math.random().toString(36).slice(2, 10);
    out.push({ id, q, options, answer, cat: one(x.cat, 40) });
  }
  return out;
}

export const bankOf = (c: { questions: unknown }) => {
  const own = cleanQuestions(c.questions);
  return own.length ? own : DEFAULT_QUESTIONS;
};

/** يختار n سؤال عشوائي، بدون الإجابات */
export function pickQuestions(bank: Question[], n: number): PublicQuestion[] {
  const a = [...bank];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, Math.max(1, Math.min(n, a.length))).map(({ id, q, options, cat }) => ({ id, q, options, cat }));
}

type C = { published: boolean; endsAt: Date | null; winnerId: string | null; paused: boolean; maxEntries: number | null };
export type ContestState = "draft" | "won" | "ended" | "paused" | "full" | "open";
/** حالة المسابقة. count = عدد المشاركين الحالي */
export function contestState(c: C, count: number): ContestState {
  if (!c.published) return "draft";
  if (c.winnerId) return "won";
  if (c.endsAt && c.endsAt <= new Date()) return "ended";
  if (c.paused) return "paused";
  if (c.maxEntries && count >= c.maxEntries) return "full";
  return "open";
}
export const STATE_LABEL: Record<ContestState, [string, string]> = {
  draft: ["مسودة", "neutral"], won: ["انتهت باختيار فائز", "info"], ended: ["انتهى وقتها", "warning"], paused: ["موقوفة مؤقتاً", "warning"], full: ["اكتمل العدد", "info"], open: ["مفتوحة", "success"],
};
/** للصفحة العامة: رسالة لما المسابقة ما مفتوحة للتسجيل */
export const CLOSED_MSG: Partial<Record<ContestState, string>> = {
  paused: "المسابقة موقوفة مؤقتاً. ارجع لينا قريب إن شاء الله.", full: "اكتمل عدد المشاركين في المسابقة دي.", ended: "المسابقة انتهت.", won: "المسابقة انتهت.",
};

/** اسم مختصر للفائز في الصفحة العامة: «أحمد محمد ع.» */
export const shortName = (e: { first: string; father: string; grand: string }) => `${e.first} ${e.father}${e.grand ? ` ${e.grand[0]}.` : ""}`;

export const cleanText = (v: unknown, max = 40) => one(v, max).replace(/[^\p{L}\s'-]/gu, "").trim();
export const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i;

/** صفحة يرجع ليها بعد التسجيل: صفحات المسابقات بس */
/** بعد الدخول بـ Google أو التسجيل: يرجع لصفحة المسابقة أو لدفتر الوصايا بس (ما أي رابط) */
export const contestNext = (p: unknown) => (typeof p === "string" && /^\/(contests\/[^/\\]{1,200}|wasaya|portal\/ferry\/book\/[a-z0-9]{10,40})$/.test(p) ? p : null);
