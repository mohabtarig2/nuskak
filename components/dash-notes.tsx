"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BellOff, CheckCheck, ChevronDown, ChevronUp } from "lucide-react";
import { NoteIcon } from "./note-icon";
import { ago, type BellItem } from "./user-bar";
import { loadNotifications, setNotificationRead } from "@/app/actions/notifications";

/**
 * إشعارات اللوحة الرئيسية: آخر كم إشعار بشكل الجرس،
 * وزر «الكل» يجيب الباقي في نفس المكان (دفعات من 20).
 */
export function DashNotes({ items: initial, total, inboxHref }: { items: BellItem[]; total: number; inboxHref: string }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  useEffect(() => { setItems(initial); setOpen(false); }, [initial]);

  const first = initial.length;
  const shown = open ? items : items.slice(0, first);
  const unread = items.some((n) => !n.read);
  const more = items.length < total;

  function load() {
    start(async () => {
      const next = await loadNotifications(items.length, 20);
      setItems((p) => [...p, ...next.filter((n) => !p.some((x) => x.id === n.id))]);
      setOpen(true);
    });
  }
  function openItem(n: BellItem) {
    if (!n.read) {
      setItems((p) => p.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      void setNotificationRead(n.id, true);
    }
    if (n.link) router.push(n.link);
  }
  function readAll() {
    setItems((p) => p.map((x) => ({ ...x, read: true })));
    start(async () => { await setNotificationRead(null, true); router.refresh(); });
  }

  return (
    <section className="card nk-dnotes">
      <div className="card-head">
        <h2>الإشعارات</h2>
        {unread ? <button type="button" className="nk-link-btn" onClick={readAll}><CheckCheck size={15} aria-hidden />علّمها مقروءة</button> : null}
      </div>
      {shown.length ? (
        <ul className="nk-bell-list">
          {shown.map((n) => (
            <li key={n.id} className={n.read ? "" : "is-new"}>
              <button type="button" className="nk-bell-item" onClick={() => openItem(n)} style={{ cursor: n.link ? "pointer" : "default" }}>
                <span className="nk-bell-dot" aria-hidden />
                <NoteIcon title={n.title} kind={n.kind} from={n.from} />
                <span className="nk-bell-text">
                  <b>{n.title}</b>
                  {n.body ? <span className="nk-bell-body">{n.body}</span> : null}
                  <span className="caption">{ago(n.createdAt)}{n.from ? ` · ${n.from.name}` : ""}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : <div className="nk-bell-empty"><BellOff size={26} aria-hidden /><span>ما في إشعارات</span></div>}

      {total > first ? (
        <div className="nk-dnotes-foot">
          {!open ? (
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={() => (items.length > first ? setOpen(true) : load())}>
              <ChevronDown size={16} aria-hidden />{busy ? "جاري التحميل…" : <>الكل <span className="num">({total})</span></>}
            </button>
          ) : (
            <>
              {more ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={load}><ChevronDown size={16} aria-hidden />{busy ? "جاري التحميل…" : <>المزيد <span className="num">({total - items.length})</span></>}</button> : null}
              <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setOpen(false)}><ChevronUp size={16} aria-hidden />اعرض أقل</button>
            </>
          )}
          <Link href={inboxHref} className="nk-dnotes-page">صفحة الإشعارات</Link>
        </div>
      ) : null}
    </section>
  );
}
