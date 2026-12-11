import Link from "next/link";
import { redirect } from "next/navigation";
import { intlPhone } from "@/lib/phone";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { balances } from "@/lib/wallet";
import { dateTime, reqNo } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, Notice, StatusBadge, WalletBalance } from "@/components/ui";
import { Submit } from "@/components/client";
import { markNotificationsReadAction } from "@/app/actions/portal";

export const metadata = { title: "الرئيسية" };

export default async function PortalHome({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  // رقم بدون رمز دولة: الرسائل كانت بتمشي لرقم غلط، فنطلب تصحيحه
  if (u.account.kind === "PILGRIM" && (!u.phone || intlPhone(u.phone) === false)) redirect("/portal/phone");
  const acc = u.account;
  const scope = { accountId: acc.id, ...(can(u, "all_requests") ? {} : { createdById: u.id }) };
  const [bals, recent, notes, counts] = await Promise.all([
    can(u, "wallet") ? balances(acc.id) : null,
    can(u, "track") ? db.visaRequest.findMany({ where: scope, orderBy: { updatedAt: "desc" }, take: 6 }) : [],
    db.notification.findMany({ where: { accountId: acc.id }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.visaRequest.groupBy({ by: ["status"], where: scope, _count: true }),
  ]);
  const c = (s: string[]) => counts.filter((x) => s.includes(x.status)).reduce((a, b) => a + b._count, 0);
  const unread = notes.filter((n) => !n.read).length;

  return (
    <>
      <PageHead title={`أهلاً ${u.name.split(" ")[0]}`} sub={acc.kind === "AGENCY" ? acc.name : "حساب معتمر"}>
        {can(u, "submit") ? <Button variant="primary" href="/portal/new">قدّم طلب جديد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      {sp.denied ? <Notice tone="warning">ليس لديك صلاحية لهذه الصفحة. تواصل مع الحساب الرئيسي للوكالة.</Notice> : null}

      <section className="grid g4" aria-label="ملخص الطلبات">
        <Link className="stat" href="/portal/requests?s=under_review"><span className="k">قيد المراجعة</span><span className="v">{c(["under_review"])}</span></Link>
        <Link className="stat" href="/portal/requests?s=returned"><span className="k">مُرجعة للتعديل</span><span className="v" style={{ color: c(["returned"]) ? "var(--warning)" : undefined }}>{c(["returned"])}</span><span className="s">صلّحها وأعد الإرسال</span></Link>
        <Link className="stat" href="/portal/requests?s=in_progress"><span className="k">قيد الإجراء</span><span className="v">{c(["in_progress", "supplier_returned", "issued"])}</span></Link>
        <Link className="stat" href="/portal/requests?s=approved"><span className="k">مقبولة</span><span className="v" style={{ color: "var(--success)" }}>{c(["approved"])}</span></Link>
      </section>

      {bals ? (
        <section className="stack">
          <h2>الرصيد</h2>
          <WalletBalance balances={bals} topUpHref={can(u, "topup") ? (cur) => `/portal/topup?currency=${cur}` : undefined} />
          {c(["awaiting_balance"]) ? <Notice tone="warning" title={`${c(["awaiting_balance"])} طلب بانتظار شحن الرصيد`}>اشحن الرصيد، والطلبات تكمل تلقائياً بعد اعتماد الشحن.</Notice> : null}
        </section>
      ) : null}

      <div className="cols">
        {can(u, "track") ? (
          <section className="card wide">
            <div className="card-head"><h2>آخر الطلبات</h2><Link href="/portal/requests">عرض الكل</Link></div>
            {recent.length ? (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>الحالة</th><th>آخر تحديث</th></tr></thead>
                <tbody>{recent.map((r) => (
                  <tr key={r.id}>
                    <td><Link className="rowlink num" href={`/portal/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
                    <td><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo}</div></td>
                    <td><StatusBadge status={r.status} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded} /></td>
                    <td className="caption">{dateTime(r.updatedAt)}</td>
                  </tr>))}
                </tbody></table></div>
            ) : <Empty>ما عندك طلبات بعد. {can(u, "submit") ? <Link href="/portal/new">قدّم أول طلب</Link> : null}</Empty>}
          </section>
        ) : null}
        <section className="card narrow">
          <div className="card-head"><h2>الإشعارات</h2>
            {unread ? <form action={markNotificationsReadAction}><Submit variant="ghost" size="sm">علّمها مقروءة</Submit></form> : null}
          </div>
          {notes.length ? (
            <ul className="timeline">{notes.map((n) => (
              <li key={n.id}><div>
                <div style={{ fontWeight: n.read ? 500 : 700 }}>{n.link ? <Link href={n.link} style={{ color: "inherit" }}>{n.title}</Link> : n.title}</div>
                {n.body ? <div className="caption">{n.body}</div> : null}
                <div className="t">{dateTime(n.createdAt)}</div>
              </div></li>))}
            </ul>
          ) : <p className="muted">لا توجد إشعارات.</p>}
        </section>
      </div>
    </>
  );
}
