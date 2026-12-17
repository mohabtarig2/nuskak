import type { MetadataRoute } from "next";
import { publicTrips } from "@/lib/trips-store";
import { publicArticles, siteBase } from "@/lib/articles-store";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBase();
  return [
    ...["/", "/umrah", "/duas", "/blog", "/offers"].map((p) => ({ url: base + p })),
    ...(await publicArticles()).map((a) => ({ url: `${base}/blog/${encodeURIComponent(a.slug)}`, lastModified: a.updatedAt })),
    ...(await publicTrips(null)).map((t) => ({ url: `${base}/offers/${encodeURIComponent(t.slug)}`, lastModified: t.updatedAt })),
  ];
}
