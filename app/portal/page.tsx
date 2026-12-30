import Link from "next/link";
import { redirect } from "next/navigation";
import { intlPhone } from "@/lib/phone";
import { can, requireCustomer } from "@/lib/auth";
import { audienceOf } from "@/lib/ferry-store";
import { Upsell } from "@/components/upsell";
import { db } from "@/lib/db";
import { balances } from "@/lib/wallet";
import { dateTime, reqNo } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, Notice, StatusBadge, WalletBalance } from "@/components/ui";
import { Submit } from "@/components/client";
import { openGifts } from "@/lib/gifts";
import { DashNotes } from "@/components/dash-notes";

export const metadata = { title: "الرئيسية" };

export default async function PortalHome({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  // رقم بدون رمز دولة: الرسائل كانت بتمشي لرقم غلط، فنطلب تصحيحه
  if (u.account.kind === "PILGRIM" && (!u.phone || intlPhone(u.phone) === false)) redirect("/portal/phone");
  const acc = u.account;
  const scope = { accountId: acc.id, ...(can(u, "all_requests") ? {} : { createdById: u.id }) };
  const [bals, recent, notes, noteTotal, counts] = await Promise.all([
    can(u, "wallet") ? balances(acc.id) : null,
    can(u, "track") ? db.visaRequest.findMany({ where: scope, orderBy: { updatedAt: "desc" }, take: 6 }) : [],
    db.notification.findMany({ where: { accountId: acc.id }, orderBy: { createdAt: "desc" }, take: 5 }),
    db.notification.count({ where: { accountId: acc.id } }),
    db.visaRequest.groupBy({ by: ["status"], where: scope, _count: true }),
  ]);
  const [gifts, ferryCount] = await Promise.all([acc.kind === "PILGRIM" ? openGifts(acc.id) : [], db.ferryBooking.count({ where: { accountId: acc.id, status: { not: "CANCELLED" } } })]);
  const c = (s: string[]) => counts.filter((x) => s.includes(x.status)).reduce((a, b) => a + b._count, 0);

  return (
    <>
      <PageHead title={`أهلاً ${u.name.split(" ")[0]}`} sub={acc.kind === "AGENCY" ? acc.name : "حساب معتمر"}>
        {can(u, "submit") ? <Button variant="primary" href="/portal/new">قدّم طلب جديد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      {sp.denied ? <Notice tone="warning">ليس لديك صلاحية لهذه الصفحة. تواصل مع الحساب الرئيسي للوكالة.</Notice> : null}

      {gifts.map((g) => (
        <Notice key={g.id} tone="success" title={`هدية عمرة من ${g.fromName}`}>
          تأشيرة {g.greetName} مدفوعة. قدّم المستندات لما تكون جاهزة. <Link href={g.href}>كمّل التقديم</Link>
        </Notice>
      ))}

      <section className="grid g4" aria-label="ملخص الطلبات">
        <Link className="stat" href="/portal/requests?s=under_review"><span className="k">قيد المراجعة</span><span className="v">{c(["under_review"])}</span></Link>
        <Link className="stat" href="/portal/requests?s=returned"><span className="k">مُرجعة للتعديل</span><span className="v" style={{ color: c(["returned"]) ? "var(--warning)" : undefined }}>{c(["returned"])}</span><span className="s">صلّحها وأعد الإرسال</span></Link>
        <Link className="stat" href="/portal/requests?s=in_progress"><span className="k">قيد الإجراء</span><span className="v">{c(["in_progress", "supplier_returned", "issued"])}</span></Link>
        <Link className="stat" href="/portal/requests?s=approved"><span className="k">مقبولة</span><span className="v" style={{ color: "var(--success)" }}>{c(["approved"])}</span></Link>
      </section>

      <Upsell after="home" aud={audienceOf(u)} hasVisa={counts.length > 0} hasFerry={ferryCount > 0} canSubmit={can(u, "submit")} />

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
                    <td><StatusBadge status={r.status} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded && !r.giftId} /></td>
                    <td className="caption">{dateTime(r.updatedAt)}</td>
                  </tr>))}
                </tbody></table></div>
            ) : <Empty>ما عندك طلبات بعد. {can(u, "submit") ? <Link href="/portal/new">قدّم أول طلب</Link> : null}</Empty>}
          </section>
        ) : null}
        <div className="narrow"><DashNotes items={notes.map((n) => ({ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt.toISOString(), kind: n.kind }))} total={noteTotal} inboxHref="/portal/inbox" /></div>
      </div>
    </>
  );
}
