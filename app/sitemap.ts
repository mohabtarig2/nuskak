import type { MetadataRoute } from "next";
import { publicArticles, siteBase } from "@/lib/articles-store";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteBase();
  return [
    ...["/", "/umrah", "/duas", "/blog"].map((p) => ({ url: base + p })),
    ...(await publicArticles()).map((a) => ({ url: `${base}/blog/${encodeURIComponent(a.slug)}`, lastModified: a.updatedAt })),
  ];
}
