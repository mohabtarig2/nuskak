/** المدونة: ما يُشترك بين الخادم والمتصفح */
export const CATEGORIES = [
  { key: "apply", label: "التقديم والمستندات" },
  { key: "money", label: "السعر والدفع" },
  { key: "travel", label: "السفر والصحة" },
  { key: "rites", label: "المناسك" },
  { key: "general", label: "عام" },
] as const;
export type Category = (typeof CATEGORIES)[number]["key"];
export const categoryLabel = (k: string) => CATEGORIES.find((c) => c.key === k)?.label ?? "عام";

export type ArticleCard = { slug: string; title: string; excerpt: string; category: string; cover: string; coverAlt: string };
export type ArticleInput = { id: string | null; slug: string; title: string; excerpt: string; category: string; body: string; cover: string; coverAlt: string; published: boolean };
export const ARTICLE_LIMITS = { title: 140, excerpt: 300, slug: 80, body: 40000 };
export const IMAGE_LIMITS = { alt: 160, caption: 200 };

/** صورة في سطر وحدها داخل نص المقال: ![الوصف](/media/…) أو ![الوصف](/media/… "تعليق"). صور الموقع فقط */
const MEDIA = /^\/media\/[a-z0-9]+\/[^\s"()<>]+-(\d+)x(\d+)\.webp$/i;
export const IMAGE_LINE = /^!\[([^\]]*)\]\((\/media\/[^\s"()]+)(?:\s+"([^"]*)")?\)$/;
/** المقاس مكتوب في اسم الملف، فالمتصفح يحجز مكان الصورة قبل ما تنزل */
export const mediaSize = (url: string) => { const m = MEDIA.exec(url); return m ? { width: +m[1], height: +m[2] } : null; };
export const ogImage = (url: string) => url.replace(/[^/]+$/, "og.jpg");
export const imagesIn = (body: string) => body.split("\n").map((l) => IMAGE_LINE.exec(l.trim())).filter((m) => m !== null).map((m) => ({ alt: m[1].trim(), url: m[2] })).filter((i) => mediaSize(i.url));

/** رابط المقال: حروف عربية أو إنجليزية وأرقام وشرطات */
export const slugify = (s: string) =>
  s.normalize("NFKC").toLowerCase().replace(/[ً-ْٰـ]/g, "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, ARTICLE_LIMITS.slug).replace(/-+$/, "");

export function cleanArticle(v: unknown): ArticleInput {
  const r = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const one = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
  const title = one(r.title, ARTICLE_LIMITS.title);
  return {
    id: typeof r.id === "string" && r.id ? r.id : null,
    title,
    slug: slugify(one(r.slug, 200) || title),
    excerpt: one(r.excerpt, ARTICLE_LIMITS.excerpt),
    category: CATEGORIES.some((c) => c.key === r.category) ? String(r.category) : "general",
    body: typeof r.body === "string" ? r.body.replace(/\r\n/g, "\n").trim().slice(0, ARTICLE_LIMITS.body) : "",
    cover: mediaSize(String(r.cover)) ? String(r.cover) : "",
    coverAlt: one(r.coverAlt, IMAGE_LIMITS.alt),
    published: r.published === true,
  };
}

export const minutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 180));
export const arDigits = (n: number | string) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
