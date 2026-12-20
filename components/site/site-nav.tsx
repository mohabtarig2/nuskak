"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [{ href: "/umrah", label: "دليل العمرة" }, { href: "/tools", label: "الأدوات" }, { href: "/duas", label: "الأدعية" }, { href: "/blog", label: "المقالات" }];
const TOOLS = ["/counter", "/dua-card", "/passport-check", "/miqat", "/my-umrah", "/wasaya", "/mabrook"];
export function SiteNav({ offers }: { offers: boolean }) {
  const path = usePathname();
  return <nav className="zs-links" aria-label="صفحات الموقع">{(offers ? [{ href: "/offers", label: "العروض" }, ...LINKS] : LINKS).map((l) => <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : path.startsWith(`${l.href}/`) || (l.href === "/tools" && (TOOLS.includes(path) || path.startsWith("/miqat/"))) ? "true" : undefined}>{l.label}</Link>)}</nav>;
}
