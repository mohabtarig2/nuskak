import "server-only";
import { db } from "./db";

const card = { slug: true, title: true, excerpt: true, category: true, cover: true, coverAlt: true } as const;

export const latestArticles = (take = 3) => db.article.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take, select: card });
export const publicArticles = () => db.article.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" }, take: 500, select: { ...card, body: true, publishedAt: true, updatedAt: true } });
export const articleBySlug = (slug: string) => db.article.findUnique({ where: { slug } });

/** عنوان الموقع بدون شرطة في الآخر (للروابط المطلقة: قوقل والمشاركة) */
export const siteBase = () => (process.env.APP_PUBLIC_URL ?? "https://zairoon.com").replace(/\/+$/, "");
