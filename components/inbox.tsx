import Link from "next/link";
import { db } from "@/lib/db";
import { noteSources } from "@/lib/logo";
import { PageHead } from "./shell";
import { Button } from "./ui";
import { InboxList } from "./inbox-list";
import { MarkAllRead } from "./inbox-actions";

const PER = 40;

/** صفحة الإشعارات المنفردة — accountId: null = إشعارات الإدارة */
export async function InboxPage({ accountId, base, sp, settingsHref }: { accountId: string | null; base: string; sp: Record<string, string>; settingsHref?: string }) {
  const f = sp.f === "unread" || sp.f === "ann" ? sp.f : "all";
  const page = Math.max(1, Number(sp.p) || 1);
  const where = { accountId, ...(f === "unread" ? { read: false } : f === "ann" ? { kind: "announcement" } : {}) };
  const [rows, total, unread, all, anns] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PER, take: PER }),
    db.notification.count({ where }),
    db.notification.count({ where: { accountId, read: false } }),
    db.notification.count({ where: { accountId } }),
    accountId ? db.notification.count({ where: { accountId, kind: "announcement" } }) : Promise.resolve(0),
  ]);
  const from = accountId === null ? await noteSources(rows) : {};
  const items = rows.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt.toISOString(), from: from[n.id] ?? null, kind: n.kind }));
  const pages = Math.max(1, Math.ceil(total / PER));
  const q = (o: { f?: string; p?: number }) => {
    const s = new URLSearchParams();
    const ff = o.f ?? f; if (ff !== "all") s.set("f", ff);
    if (o.p && o.p > 1) s.set("p", String(o.p));
    const t = s.toString();
    return t ? `${base}?${t}` : base;
  };

  return (
    <>
      <PageHead title="الإشعارات" sub={unread ? `${unread} غير مقروء من ${all}` : "كل إشعاراتك في مكان واحد"}>
        {unread ? <MarkAllRead /> : null}
        {settingsHref ? <Button href={settingsHref} variant="ghost">الإعدادات</Button> : null}
      </PageHead>
      <section className="card">
        <div className="row nk-inbox-tabs" style={{ gap: 6, marginBottom: 10 }}>
          <Link href={q({ f: "all" })} className={`chip${f === "all" ? " on" : ""}`}>الكل <span className="num">{all}</span></Link>
          <Link href={q({ f: "unread" })} className={`chip${f === "unread" ? " on" : ""}`}>غير المقروء <span className="num">{unread}</span></Link>
          {anns || f === "ann" ? <Link href={q({ f: "ann" })} className={`chip${f === "ann" ? " on" : ""}`}>الإعلانات <span className="num">{anns}</span></Link> : null}
        </div>
        <InboxList items={items} />
        {pages > 1 ? (
          <div className="row" style={{ justifyContent: "center", gap: 8, marginTop: 12 }}>
            {page > 1 ? <Button href={q({ p: page - 1 })} variant="ghost" size="sm">الأحدث</Button> : null}
            <span className="caption num">صفحة {page} من {pages}</span>
            {page < pages ? <Button href={q({ p: page + 1 })} variant="ghost" size="sm">الأقدم</Button> : null}
          </div>
        ) : null}
      </section>
    </>
  );
}
