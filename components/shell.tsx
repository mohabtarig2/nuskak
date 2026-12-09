import Link from "next/link";
import type { ReactNode } from "react";
import { LogOut, UserRound } from "lucide-react";
import { Mark } from "./ui";
import { SideNav, type NavEntry } from "./side-nav";
import { logoutAction } from "@/app/actions/auth";

export type { NavEntry, NavGroup, NavItem } from "./side-nav";

const homeOf = (nav: NavEntry[]) => { const f = nav[0]; return f && "href" in f ? f.href : "/"; };

export function Shell({ nav, who, sub, children }: { nav: NavEntry[]; who: string; sub?: string; children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="mobile-out">
          <Link href={homeOf(nav)} className="brand"><Mark size={26} /> نُسُكَك</Link>
          <form action={logoutAction}><button className="nk-btn nk-btn-sm nk-btn-ghost" style={{ color: "#D9C9A8" }}><LogOut size={16} aria-hidden /> خروج</button></form>
        </div>
        <Link href={homeOf(nav)} className="brand"><Mark size={28} /> نُسُكَك</Link>
        <div className="who"><span className="who-avatar" aria-hidden><UserRound size={18} strokeWidth={2.2} /></span><div><strong>{who}</strong>{sub ? <div className="who-sub">{sub}</div> : null}</div></div>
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
      </div>
      <div className={`auth-form${wide ? " wide" : ""}`}><div>{children}</div></div>
    </div>
  );
}
