import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { Mark } from "./ui";
import { SideNav, type NavEntry } from "./side-nav";
import { logoutAction } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { noteSources } from "@/lib/logo";
import { UserBar, type MenuLink } from "./user-bar";
import { ThemeToggle } from "./theme-toggle";

export type { NavEntry, NavGroup, NavItem } from "./side-nav";

const homeOf = (nav: NavEntry[]) => { const f = nav[0]; return f && "href" in f ? f.href : "/"; };

/** accountId: null = إشعارات الإدارة */
export async function Shell({ nav: rawNav, who, sub, children, accountId, menu = [], inboxHref }: { nav: NavEntry[]; who: string; sub?: string; children: ReactNode; accountId: string | null; menu?: MenuLink[]; inboxHref?: string }) {
  const [rows, unread] = await Promise.all([
    db.notification.findMany({ where: { accountId }, orderBy: { createdAt: "desc" }, take: 15 }),
    db.notification.count({ where: { accountId, read: false } }),
  ]);
  // عدد غير المقروء على رابط صفحة الإشعارات في القائمة
  const withCount = <T extends { href: string }>(i: T) => (i.href === inboxHref ? { ...i, count: unread } : i);
  const nav = rawNav.map((e) => ("items" in e ? { ...e, items: e.items.map(withCount) } : withCount(e)));
  const from = accountId === null ? await noteSources(rows) : {};
  const items = rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt.toISOString(), from: from[n.id] ?? null, kind: n.kind }));
  const bar = { who, sub, items, unread, menu, allHref: inboxHref ?? homeOf(nav), liveSince: new Date().toISOString() };
  return (
    <div className="shell">
      <aside className="side">
        <div className="mobile-out">
          <Link href={homeOf(nav)} className="brand"><Mark size={26} /> نُسُكَك</Link>
          <UserBar {...bar} compact />
        </div>
        <Link href={homeOf(nav)} className="brand"><Mark size={28} /> نُسُكَك</Link>
        <div className="who"><UserBar {...bar} /></div>
        <SideNav nav={nav} />
        <div className="foot">
          <form action={logoutAction}><button><LogOut size={17} aria-hidden /> تسجيل الخروج</button></form>
        </div>
      </aside>
      <main className="main">{children}</main>
    </div>
  );
}

export function PageHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {sub ? <div className="sub">{sub}</div> : null}
      </div>
      {children ? <div className="row">{children}</div> : null}
    </header>
  );
}

export function AuthLayout({ title, lead, children, wide }: { title: string; lead: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="auth">
      <div className="auth-theme"><ThemeToggle variant="icon" /></div>
      <div className="auth-art">
        <Link href="/" className="brand"><Mark size={30} /> نُسُكَك</Link>
        <div className="stack">
          <h2>{title}</h2>
          <p>{lead}</p>
        </div>
        <svg className="art-svg" viewBox="0 0 560 300" aria-hidden style={{ width: "100%", maxHeight: 300 }}>
          <path d="M60 300V190A220 220 0 0 1 500 190V300Z" fill="#1C3027" />
          <path d="M140 300V200A140 140 0 0 1 420 200V300Z" fill="#F3EBDD" />
          <path d="M220 300V214A60 60 0 0 1 340 214V300Z" fill="#E8D6B0" />
          <circle cx="280" cy="262" r="20" fill="#D9A852" />
        </svg>
        <p className="auth-note">نُسُكَك منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</p>
      </div>
      <div className={`auth-form${wide ? " wide" : ""}`}><div>{children}</div></div>
    </div>
  );
}
