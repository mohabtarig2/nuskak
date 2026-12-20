"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BadgeDollarSign, BellRing, Building2, ChartColumn, ChevronDown, CircleUser, Compass, Trophy, Globe, Megaphone, ClipboardCheck, Coins, Eye, FilePlus2, Files, FileText, Gift, HandCoins, History, Inbox,
  Landmark, Layers, LayoutDashboard, Menu, Newspaper, Plane, PanelsTopLeft, MessageSquareText, MessagesSquare, ReceiptText, Send, ShieldCheck, Settings, SlidersHorizontal, Tags, UserCog, UserPlus, Users, Wallet, X, type LucideIcon,
} from "lucide-react";

/** أسماء الأيقونات (نصوص، حتى تمر من الخادم للمتصفح) */
export const ICONS = {
  home: LayoutDashboard, review: ClipboardCheck, requests: Files, request: FileText, new: FilePlus2, inbox: Inbox, history: History,
  wallet: Wallet, topup: HandCoins, statement: ReceiptText, reports: ChartColumn, bank: Landmark,
  customers: Users, join: UserPlus, groups: Layers, suppliers: Building2,
  pricing: Tags, prices: BadgeDollarSign, rates: Coins,
  staff: UserCog, account: CircleUser, settings: Settings, advanced: SlidersHorizontal, bell: BellRing, message: MessageSquareText, shield: ShieldCheck, landing: PanelsTopLeft, gift: Gift, replies: MessagesSquare, articles: Newspaper, trips: Plane, visits: Eye, site: Globe, tools: Compass, content: Megaphone, contest: Trophy, campaign: Send,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;

export type NavItem = { href: string; label: string; icon?: IconName; count?: number; exact?: boolean };
export type NavGroup = { label: string; icon: IconName; items: NavItem[] };
export type NavEntry = NavItem | NavGroup;
const isGroup = (e: NavEntry): e is NavGroup => "items" in e;

function useActive() {
  const path = usePathname();
  return (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
}

function Item({ n, sub }: { n: NavItem; sub?: boolean }) {
  const on = useActive()(n);
  const Icon = n.icon ? ICONS[n.icon] : null;
  return (
    <Link href={n.href} aria-current={on ? "page" : undefined} className={sub ? "nk-nav-sub" : undefined}>
      {Icon ? <Icon className="nk-nav-icon" size={sub ? 17 : 19} strokeWidth={1.9} aria-hidden /> : null}
      <span className="nk-nav-label">{n.label}</span>
      {n.count ? <span className="count">{n.count}</span> : null}
    </Link>
  );
}

function Group({ g }: { g: NavGroup }) {
  const active = useActive();
  const has = g.items.some(active);
  const key = `nk-nav:${g.label}`;
  const [open, setOpen] = useState(has);
  // يتذكر المجموعات المفتوحة، ويفتح دائماً المجموعة التي فيها الصفحة الحالية
  useEffect(() => { if (has) setOpen(true); else if (localStorage.getItem(key) === "1") setOpen(true); }, [has, key]);
  const Icon = ICONS[g.icon];
  const total = g.items.reduce((s, n) => s + (n.count ?? 0), 0);
  return (
    <div className={`nk-nav-group${open ? " is-open" : ""}${has ? " has-active" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); localStorage.setItem(key, open ? "0" : "1"); }}>
        <Icon className="nk-nav-icon" size={19} strokeWidth={1.9} aria-hidden />
        <span className="nk-nav-label">{g.label}</span>
        {!open && total ? <span className="count">{total}</span> : null}
        <ChevronDown className="nk-nav-chev" size={16} aria-hidden />
      </button>
      <div className="nk-nav-items" hidden={!open}>{g.items.map((n) => <Item key={n.href} n={n} sub />)}</div>
    </div>
  );
}

export function SideNav({ nav }: { nav: NavEntry[] }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]); // الجوال: تُغلق القائمة بعد التنقل
  return (
    <>
      <button type="button" className="nk-nav-toggle" aria-expanded={open} aria-controls="nk-nav" onClick={() => setOpen(!open)}>
        {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />} القائمة
      </button>
      <nav id="nk-nav" aria-label="القائمة الرئيسية" className={open ? "is-open" : undefined}>
        {nav.map((e) => (isGroup(e) ? <Group key={e.label} g={e} /> : <Item key={e.href} n={e} />))}
        {/* روابط الموقع: يرجع للصفحة الرئيسية والأدوات وهو مسجّل، ويرجع لحسابه من زر «حسابي» فوق */}
        <div className="nk-nav-site">
          <span className="nk-nav-sec">موقع زائرون</span>
          <Item n={{ href: "/", label: "الصفحة الرئيسية", icon: "site", exact: true }} />
          <Item n={{ href: "/tools", label: "أدوات المعتمر", icon: "tools" }} />
          <Item n={{ href: "/contests", label: "المسابقات", icon: "contest" }} />
        </div>
      </nav>
    </>
  );
}
