import type { MetadataRoute } from "next";
import { siteBase } from "@/lib/articles-store";

export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  // /gift/ روابط الهدايا الخاصة؛ صفحة /gift العامة تبقى مسموحة
  return { rules: { userAgent: "*", disallow: ["/admin", "/portal", "/supplier", "/api/", "/invoice", "/export", "/gift/", "/reset"] }, sitemap: `${siteBase()}/sitemap.xml` };
}
