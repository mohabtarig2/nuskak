"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [{ href: "/umrah", label: "دليل العمرة" }, { href: "/tools", label: "الأدوات" }, { href: "/duas", label: "الأدعية" }, { href: "/blog", label: "المقالات" }];
const TOOLS = ["/counter", "/dua-card", "/passport-check", "/miqat", "/my-umrah", "/wasaya", "/mabrook"];
export function SiteNav({ offers, contests }: { offers: boolean; contests?: boolean }) {
  const path = usePathname();
  const links = [...(contests ? [{ href: "/contests", label: "المسابقات" }] : []), ...(offers ? [{ href: "/offers", label: "العروض" }] : []), { href: "/ferry", label: "تذاكر البواخر" }, ...LINKS];
  return <nav className="zs-links" aria-label="صفحات الموقع">{links.map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : path.startsWith(`${l.href}/`) || (l.href === "/tools" && (TOOLS.includes(path) || path.startsWith("/miqat/"))) ? "true" : undefined}>{l.label}</Link>)}</nav>;
}
