"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellOff, Mail, MailOpen, Megaphone } from "lucide-react";
import { setNotificationRead } from "@/app/actions/notifications";
import type { BellItem } from "./user-bar";

const dayFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "اليوم";
  if (d.toDateString() === y.toDateString()) return "أمس";
  return dayFmt.format(d);
}

/** قائمة صفحة الإشعارات: مجمّعة باليوم، مع تحديد مقروء/غير مقروء */
export function InboxList({ items: initial }: { items: BellItem[] }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [, start] = useTransition();
  useEffect(() => setItems(initial), [initial]);

  function mark(id: string, read: boolean) {
    setItems((p) => p.map((n) => (n.id === id ? { ...n, read } : n)));
    start(async () => { await setNotificationRead(id, read); router.refresh(); });
  }
  function open(n: BellItem) {
    if (!n.read) mark(n.id, true);
    if (n.link) router.push(n.link);
  }

  if (!items.length) return <div className="nk-bell-empty"><BellOff size={30} aria-hidden /><span>ما في إشعارات هنا</span></div>;

  const groups: { day: string; rows: BellItem[] }[] = [];
  for (const n of items) {
    const day = dayLabel(n.createdAt);
    const g = groups[groups.length - 1];
    if (g && g.day === day) g.rows.push(n); else groups.push({ day, rows: [n] });
  }

  return (
    <div className="nk-inbox">
      {groups.map((g) => (
        <section key={g.day}>
          <h3 className="nk-inbox-day">{g.day}</h3>
          <ul className="nk-bell-list nk-inbox-list">
            {g.rows.map((n) => (
              <li key={n.id} className={n.read ? "" : "is-new"}>
                <button type="button" className="nk-bell-item" onClick={() => open(n)} style={{ cursor: n.link ? "pointer" : "default" }}>
                  <span className="nk-bell-dot" aria-hidden />
                  {n.kind === "announcement" ? <span className="nk-bell-av nk-bell-av-ann" title="إعلان"><Megaphone size={15} aria-hidden /></span> : null}
                  {n.from ? (n.from.logo
                    ? <img className="nk-bell-av" src={n.from.logo} alt={n.from.name} title={n.from.name} />
                    : <span className="nk-bell-av nk-bell-av-txt" title={n.from.name}>{n.from.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}</span>) : null}
                  <span className="nk-bell-text">
                    <b>{n.kind === "announcement" ? <span className="chip nk-ann-chip">إعلان</span> : null}{n.title}</b>
                    {n.body ? <span className="nk-inbox-body">{n.body}</span> : null}
                    <span className="caption">{timeFmt.format(new Date(n.createdAt))}{n.from ? ` · ${n.from.name}` : ""}</span>
                  </span>
                </button>
                <button type="button" className="nk-icon-btn nk-inbox-toggle" title={n.read ? "تحديد كغير مقروء" : "تحديد كمقروء"} aria-label={n.read ? "تحديد كغير مقروء" : "تحديد كمقروء"} onClick={() => mark(n.id, !n.read)}>
                  {n.read ? <Mail size={16} aria-hidden /> : <MailOpen size={16} aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
