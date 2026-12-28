import type { MetadataRoute } from "next";
import { publicTrips } from "@/lib/trips-store";
import { getSettings } from "@/lib/settings";
import { imagesIn } from "@/lib/articles";
import { publicArticles, siteBase } from "@/lib/articles-store";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBase(), gifts = (await getSettings()).giftsOn;
  return [
    ...["/", "/umrah", "/duas", "/counter", "/tools", "/contests", "/my-umrah", "/wasaya", "/dua-card", "/passport-check", "/miqat", "/miqat/dhul-hulaifa", "/miqat/juhfa", "/miqat/qarn", "/miqat/yalamlam", "/miqat/dhat-irq", "/blog", "/offers", "/ferry", ...(gifts ? ["/gift"] : [])].map((p) => ({ url: base + p })),
    ...(await publicArticles()).map((a) => {
      const images = [...new Set([a.cover, ...imagesIn(a.body).map((i) => i.url)].filter(Boolean))].map((x) => base + x);
      return { url: `${base}/blog/${encodeURIComponent(a.slug)}`, lastModified: a.updatedAt, ...(images.length ? { images } : {}) };
    }),
    ...(await publicTrips(null)).map((t) => ({ url: `${base}/offers/${encodeURIComponent(t.slug)}`, lastModified: t.updatedAt })),
    ...(await db.contest.findMany({ where: { published: true }, select: { slug: true, updatedAt: true }, orderBy: { createdAt: "desc" }, take: 50 })).map((c) => ({ url: `${base}/contests/${encodeURIComponent(c.slug)}`, lastModified: c.updatedAt })),
  ];
}
