import Link from "next/link";
import type { ReactNode } from "react";
import { NavLink } from "./client";
import { Mark } from "./ui";
import { logoutAction } from "@/app/actions/auth";

export type NavItem = { href: string; label: string; count?: number; exact?: boolean };

export function Shell({ nav, who, sub, children }: { nav: NavItem[]; who: string; sub?: string; children: ReactNode }) {
  return (
    <div className="shell">
      <aside className="side">
        <div className="mobile-out">
          <Link href={nav[0]?.href ?? "/"} className="brand"><Mark size={26} /> نُسُكَك</Link>
          <form action={logoutAction}><button className="nk-btn nk-btn-sm nk-btn-ghost" style={{ color: "#D9C9A8" }}>خروج</button></form>
        </div>
        <Link href={nav[0]?.href ?? "/"} className="brand"><Mark size={28} /> نُسُكَك</Link>
        <div className="who">{who}{sub ? <><br />{sub}</> : null}</div>
        <nav aria-label="القائمة الرئيسية">
          {nav.map((n) => (
            <NavLink key={n.href} href={n.href} exact={n.exact}>
              <span>{n.label}</span>
              {n.count ? <span className="count">{n.count}</span> : null}
            </NavLink>
          ))}
        </nav>
        <div className="foot">
          <form action={logoutAction}><button>تسجيل الخروج</button></form>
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
