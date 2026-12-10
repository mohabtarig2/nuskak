"use client";
import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Megaphone, Bell, BellOff, BellRing, Check, CheckCheck, ChevronDown, CircleUser, LogOut, MailOpen, Mail, MonitorSmartphone, MoreHorizontal, Settings, UserRound, Volume2, VolumeX } from "lucide-react";
import { askDesktop, desktopState, setSound, setTabCount, soundOn, subscribe } from "./live-notify";
import { setNotificationRead } from "@/app/actions/notifications";
import { logoutAction } from "@/app/actions/auth";

export type BellItem = { id: string; title: string; body: string | null; link: string | null; read: boolean; createdAt: string; from?: { name: string; logo: string | null } | null; kind?: string | null };
export type MenuLink = { href: string; label: string; icon?: "account" | "settings" | "bell" };

const ICON = { account: CircleUser, settings: Settings, bell: Bell };

function ago(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "الآن";
  if (s < 3600) return `قبل ${Math.floor(s / 60)} د`;
  if (s < 86400) return `قبل ${Math.floor(s / 3600)} س`;
  if (s < 86400 * 7) return `قبل ${Math.floor(s / 86400)} يوم`;
  return new Intl.DateTimeFormat("ar-EG-u-nu-latn", { day: "numeric", month: "short" }).format(new Date(iso));
}

/** لوحة عائمة مثبّتة تحت الزر (fixed حتى لا يقصّها شريط التمرير الجانبي) */
function usePanel() {
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties>({});
  useLayoutEffect(() => {
    if (!open || !btn.current) return;
    const place = () => {
      const r = btn.current!.getBoundingClientRect();
      const vw = document.documentElement.clientWidth; // بدون شريط التمرير
      const w = Math.min(360, vw - 16);
      const right = Math.min(Math.max(8, vw - r.right), vw - w - 8);
      setPos({ top: r.bottom + 8, right, width: w });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btn.current?.focus(); } };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return { open, setOpen, btn, panel, pos };
}

/** شريط المستخدم: الصورة والاسم (قائمة الحساب) وجرس الإشعارات بعدد غير المقروء */
export function UserBar({ who, sub, items: initial, unread: initialUnread, menu, allHref, compact, liveSince }: {
  who: string; sub?: string; items: BellItem[]; unread: number; menu: MenuLink[]; allHref?: string; compact?: boolean;
  /** وقت عرض الصفحة من الخادم: الإشعارات اللحظية تبدأ من بعده */
  liveSince?: string;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [unread, setUnread] = useState(initialUnread);
  const [, start] = useTransition();
  const [itemMenu, setItemMenu] = useState<string | null>(null);
  const bell = usePanel();
  const user = usePanel();
  const [sound, setSoundState] = useState(true);
  const [desk, setDesk] = useState<string>("default");
  const [ring, setRing] = useState(false);
  useEffect(() => { setItems(initial); setUnread(initialUnread); }, [initial, initialUnread]);
  useEffect(() => { setSoundState(soundOn()); setDesk(desktopState()); }, []);
  useEffect(() => { if (!compact) setTabCount(unread); }, [unread, compact]);

  // إشعارات لحظية: تُضاف للقائمة فوراً مع رنّة وتحديث بيانات الصفحة
  useEffect(() => subscribe((n) => {
    setItems((p) => (p.some((x) => x.id === n.id) ? p : [{ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt, from: n.from ?? null, kind: n.kind ?? null }, ...p].slice(0, 30)));
    setUnread(n.unread);
    setRing(true);
    setTimeout(() => setRing(false), 1200);
    if (!compact) router.refresh();
  }, liveSince), [liveSince, compact, router]);

  function mark(id: string | null, read: boolean) {
    setItems((p) => p.map((n) => (id === null || n.id === id ? { ...n, read } : n)));
    setUnread((u) => {
      if (id === null) return read ? Math.max(0, u - items.filter((n) => !n.read).length) : u;
      const n = items.find((x) => x.id === id);
      if (!n || n.read === read) return u;
      return Math.max(0, u + (read ? -1 : 1));
    });
    start(async () => { await setNotificationRead(id, read); router.refresh(); });
  }

  function openItem(n: BellItem) {
    if (!n.read) mark(n.id, true);
    if (n.link) { bell.setOpen(false); router.push(n.link); }
  }

  return (
    <div className={`nk-userbar${compact ? " is-compact" : ""}`}>
      <button ref={user.btn} type="button" className="nk-user-btn" aria-haspopup="menu" aria-expanded={user.open} onClick={() => { user.setOpen((o) => !o); bell.setOpen(false); }}>
        <span className="who-avatar" aria-hidden><UserRound size={18} strokeWidth={2.2} /></span>
        {!compact ? <span className="nk-user-text"><strong>{who}</strong>{sub ? <span className="who-sub">{sub}</span> : null}</span> : null}
        {!compact ? <ChevronDown size={15} className="nk-user-chev" aria-hidden /> : null}
      </button>

      <button ref={bell.btn} type="button" className={`nk-bell-btn${unread ? " has-new" : ""}${ring ? " is-ringing" : ""}`} aria-haspopup="dialog" aria-expanded={bell.open}
        aria-label={unread ? `الإشعارات: ${unread} غير مقروءة` : "الإشعارات"} onClick={() => { bell.setOpen((o) => !o); user.setOpen(false); }}>
        <Bell size={19} aria-hidden />
        {unread ? <span className="nk-bell-count num">{unread > 99 ? "99+" : unread}</span> : null}
      </button>

      {user.open ? createPortal(
        <div ref={user.panel} className="nk-pop nk-user-pop" role="menu" style={{ ...user.pos, width: Math.min(260, Number(user.pos.width) || 260) }}>
          <div className="nk-user-head"><span className="who-avatar" aria-hidden><UserRound size={20} /></span><div><b>{who}</b>{sub ? <span className="caption">{sub}</span> : null}</div></div>
          {menu.map((m) => {
            const I = m.icon ? ICON[m.icon] : CircleUser;
            return <Link key={m.href} role="menuitem" href={m.href} className="nk-pop-item" onClick={() => user.setOpen(false)}><I size={17} aria-hidden />{m.label}</Link>;
          })}
          <form action={logoutAction}><button role="menuitem" className="nk-pop-item is-danger"><LogOut size={17} aria-hidden />تسجيل الخروج</button></form>
        </div>, document.body,
      ) : null}

      {bell.open ? createPortal(
        <div ref={bell.panel} className="nk-pop nk-bell-pop" role="dialog" aria-label="الإشعارات" style={bell.pos}>
          <div className="nk-bell-head">
            <b>الإشعارات</b>
            {unread ? <span className="chip num">{unread} جديد</span> : null}
            {unread ? <button type="button" className="nk-link-btn" onClick={() => mark(null, true)}><CheckCheck size={15} aria-hidden />تحديد الكل كمقروء</button> : null}
          </div>
          <div className="nk-bell-prefs">
            <button type="button" className={`nk-pref${sound ? " on" : ""}`} aria-pressed={sound} onClick={() => { setSound(!sound); setSoundState(!sound); }}>
              {sound ? <Volume2 size={15} aria-hidden /> : <VolumeX size={15} aria-hidden />}{sound ? "الصوت مفعّل" : "الصوت مكتوم"}
            </button>
            {desk === "granted" ? (
              <span className="nk-pref on"><MonitorSmartphone size={15} aria-hidden />تنبيهات الجهاز مفعّلة</span>
            ) : desk === "default" ? (
              <button type="button" className="nk-pref" onClick={async () => setDesk(await askDesktop())}><BellRing size={15} aria-hidden />فعّل تنبيهات الجهاز</button>
            ) : desk === "denied" ? (
              <span className="nk-pref" title="فعّلها من إعدادات المتصفح لهذا الموقع"><MonitorSmartphone size={15} aria-hidden />تنبيهات الجهاز محظورة</span>
            ) : null}
          </div>
          {items.length ? (
            <ul className="nk-bell-list">
              {items.map((n) => (
                <li key={n.id} className={n.read ? "" : "is-new"}>
                  <button type="button" className="nk-bell-item" onClick={() => openItem(n)}>
                    <span className="nk-bell-dot" aria-hidden />
                    {n.kind === "announcement" ? <span className="nk-bell-av nk-bell-av-ann" title="إعلان"><Megaphone size={15} aria-hidden /></span> : null}
                    {n.from ? (n.from.logo
                      ? <img className="nk-bell-av" src={n.from.logo} alt={n.from.name} title={n.from.name} />
                      : <span className="nk-bell-av nk-bell-av-txt" title={n.from.name}>{n.from.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}</span>) : null}
                    <span className="nk-bell-text">
                      <b>{n.title}</b>
                      {n.body ? <span className="nk-bell-body">{n.body}</span> : null}
                      <span className="caption">{ago(n.createdAt)}</span>
                    </span>
                  </button>
                  <div className="nk-bell-more">
                    <button type="button" className="nk-icon-btn" aria-label="خيارات" aria-expanded={itemMenu === n.id} onClick={() => setItemMenu((m) => (m === n.id ? null : n.id))}><MoreHorizontal size={16} aria-hidden /></button>
                    {itemMenu === n.id ? (
                      <div className="nk-bell-menu" role="menu">
                        <button type="button" role="menuitem" onClick={() => { mark(n.id, !n.read); setItemMenu(null); }}>
                          {n.read ? <><Mail size={15} aria-hidden />تحديد كغير مقروء</> : <><MailOpen size={15} aria-hidden />تحديد كمقروء</>}
                        </button>
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="nk-bell-empty"><BellOff size={26} aria-hidden /><span>ما في إشعارات</span></div>
          )}
          {allHref ? <Link href={allHref} className="nk-bell-all" onClick={() => bell.setOpen(false)}><Check size={15} aria-hidden />كل الإشعارات</Link> : null}
        </div>, document.body,
      ) : null}
    </div>
  );
}
