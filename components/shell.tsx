import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { Mark } from "./ui";
import { SectionTabs, SideNav, type NavEntry } from "./side-nav";
import { logoutAction } from "@/app/actions/auth";
import { db } from "@/lib/db";
import { noteSources } from "@/lib/logo";
import { UserBar, type MenuLink } from "./user-bar";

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
          <Link href={homeOf(nav)} className="brand"><Mark size={26} /> زائرون</Link>
          <UserBar {...bar} compact />
        </div>
        <Link href={homeOf(nav)} className="brand"><Mark size={28} /> زائرون</Link>
        <div className="who"><UserBar {...bar} /></div>
        <SideNav nav={nav} />
        <div className="foot">
          <form action={logoutAction}><button><LogOut size={17} aria-hidden /> تسجيل الخروج</button></form>
        </div>
      </aside>
      <main className="main"><SectionTabs nav={nav} />{children}</main>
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

/** رسمة صفحات الدخول: خطوات الشعار تصعد حتى النقطة الذهبية، وحولها آثار خطوات خافتة */
const ART_STEPS: [x: number, y: number, fill: string][] = [
  [-30, 62, "#1A2C23"], [-68, 94, "#1A2C23"], [-106, 126, "#1A2C23"],
  [158, 80, "#1A2C23"], [120, 112, "#1A2C23"], [82, 144, "#1A2C23"],
  [-48, 152, "#24392F"], [-10, 120, "#3B5146"], [28, 88, "#F3EBDD"], [66, 56, "#F3EBDD"],
];

export function AuthLayout({ title, lead, children, wide }: { title: string; lead: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="auth">
      <div className="auth-art">
        <Link href="/" className="brand"><Mark size={30} /> زائرون</Link>
        <div className="stack">
          <h2>{title}</h2>
          <p>{lead}</p>
        </div>
        <svg className="art-svg" viewBox="0 0 560 300" aria-hidden style={{ width: "100%", maxHeight: 300 }}>
          <g transform="translate(246 14) scale(1.5)">
            {ART_STEPS.map(([x, y, fill]) => (
              <rect key={`${x},${y}`} x={x - 14} y={y - 26} width="28" height="52" rx="14" transform={`rotate(-18 ${x} ${y})`} fill={fill} />
            ))}
            <circle cx="96" cy="16" r="22" fill="none" stroke="#D9A852" strokeOpacity=".35" strokeWidth="1.5" />
            <circle cx="96" cy="16" r="12" fill="#D9A852" />
          </g>
        </svg>
        <p className="auth-note">زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</p>
      </div>
      <div className={`auth-form${wide ? " wide" : ""}`}><div>{children}</div></div>
    </div>
  );
}
