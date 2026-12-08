import Link from "next/link";
import { db } from "@/lib/db";
import { dateTime, money } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { currentRate } from "@/lib/rates";
import { underpricedAlerts } from "@/lib/pricing";
import { sweepExpiredReturns } from "@/lib/requests";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { markAdminNotificationsAction } from "@/app/actions/admin";

async function monthTotals() {
  const from = new Date(); from.setDate(1); from.setHours(0, 0, 0, 0);
  const rows = await db.visaRequest.findMany({
    where: { charged: true, refunded: false, submittedAt: { gte: from }, status: { notIn: ["cancelled", "draft"] } },
    select: { currency: true, salePrice: true, purchasePrice: true, supplierId: true },
  });
  const out: Record<string, { sale: number; cost: number; n: number }> = {};
  for (const r of rows) {
    const c = (out[r.currency ?? "SAR"] ??= { sale: 0, cost: 0, n: 0 });
    c.sale += Number(r.salePrice ?? 0);
    if (r.supplierId) c.cost += Number(r.purchasePrice ?? 0);
    c.n++;
  }
  return out;
}

export default async function AdminHome({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await sweepExpiredReturns();
  const s = await getSettings();
  const [review, atSupplier, supplierReturned, issued, topups, joins, cancels, awaiting, notes, rate, under, month] = await Promise.all([
    db.visaRequest.count({ where: { status: "under_review" } }),
    db.visaRequest.count({ where: { status: "in_progress" } }),
    db.visaRequest.count({ where: { status: "supplier_returned" } }),
    db.visaRequest.count({ where: { status: "issued" } }),
    db.topUp.count({ where: { status: "PENDING" } }),
    db.joinRequest.count({ where: { status: "NEW" } }),
    db.visaRequest.count({ where: { cancelRequested: true } }),
    db.visaRequest.count({ where: { status: "awaiting_balance" } }),
    db.notification.findMany({ where: { accountId: null }, orderBy: { createdAt: "desc" }, take: 12 }),
    currentRate("SAR", s),
    underpricedAlerts(),
    monthTotals(),
  ]);

  const stats = [
    { label: "قيد المراجعة — لم تُحوَّل", n: review, href: "/admin/review", dark: true },
    { label: "مُرجعة من المورّد", n: supplierReturned, href: "/admin/review" },
    { label: "عند المورّد", n: atSupplier, href: "/admin/requests?status=in_progress" },
    { label: "إشعارات شحن معلّقة", n: topups, href: "/admin/topups" },
  ];

  return (
    <>
      <PageHead title="لوحة الإدارة" sub="ما يحتاج قرارك اليوم">
        <Button href="/admin/review" variant="primary">افتح قائمة المراجعة</Button>
      </PageHead>
      <Flash sp={sp} />

      <div className="grid g4">
        {stats.map((x) => (
          <Link key={x.label} href={x.href} className={`stat${x.dark ? " dark" : ""}`}>
            <div className="k">{x.label}</div>
            <div className="v num">{x.n}</div>
          </Link>
        ))}
      </div>

      <div className="cols">
        <div className="wide stack">
          {cancels || joins || under.length || issued || awaiting || !rate.usable ? (
            <section className="card stack">
              <h2>تنبيهات</h2>
              {cancels ? <Notice tone="warning" title={`${cancels} طلب إلغاء بانتظار قرارك`}><Link href="/admin/review">راجعها</Link>. الطلبات اللي دخلت نظام العمرة لا تُلغى.</Notice> : null}
              {issued ? <Notice tone="info" title={`${issued} تأشيرة صادرة بانتظار التسليم`}><Link href="/admin/requests?status=issued">سلّمها للعملاء</Link>.</Notice> : null}
              {joins ? <Notice tone="info" title={`${joins} طلب انضمام جديد`}><Link href="/admin/join">افتح طلبات الانضمام</Link>.</Notice> : null}
              {awaiting ? <Notice tone="info" title={`${awaiting} طلب بانتظار رصيد العميل`}>تكمل تلقائياً بعد اعتماد الشحن.</Notice> : null}
              {!rate.usable ? <Notice tone="danger" title="سعر الجنيه غير محدّث">الشحن بالجنيه متوقف للعملاء حتى <Link href="/admin/rates">تحدّث السعر</Link>.</Notice> : null}
              {under.map((a) => <Notice key={a} tone="danger" title="سعر بيع أقل من سعر الشراء">{a} — <Link href="/admin/pricing">راجع الأسعار</Link></Notice>)}
            </section>
          ) : null}

          <section className="card">
            <div className="card-head"><h2>هذا الشهر</h2><Link href="/admin/reports">كشف الأرباح</Link></div>
            {Object.keys(month).length ? (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>العملة</th><th>طلبات</th><th>الإيراد</th><th>التكلفة</th><th>الربح</th></tr></thead>
                <tbody>{Object.entries(month).map(([c, v]) => (
                  <tr key={c}><td>{c}</td><td className="num">{v.n}</td><td className="num">{money(v.sale, c)}</td><td className="num">{money(v.cost, c)}</td><td className="num" style={{ fontWeight: 700 }}>{money(v.sale - v.cost, c)}</td></tr>
                ))}</tbody>
              </table></div>
            ) : <Empty>لا توجد طلبات مدفوعة هذا الشهر بعد.</Empty>}
          </section>
        </div>

        <div className="narrow stack">
          <section className="card">
            <div className="card-head"><h2>سعر الجنيه</h2><Link href="/admin/rates">تحديث</Link></div>
            {rate.row ? (
              <dl className="dl">
                <dt>1 SAR</dt><dd className="num">{Number(rate.row.rate)} SDG</dd>
                <dt>المرجع</dt><dd className="num">{Number(rate.row.marketRate)}</dd>
                <dt>الهامش</dt><dd className="num">{Number(rate.row.marginPct)}%</dd>
                <dt>آخر تحديث</dt><dd>{dateTime(rate.row.createdAt)}</dd>
              </dl>
            ) : <Empty>لم يُحدَّد سعر بعد.</Empty>}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>الإشعارات</h2>
              {notes.some((n) => !n.read) ? <form action={markAdminNotificationsAction}><Submit variant="ghost" size="sm">علّمها مقروءة</Submit></form> : null}
            </div>
            {notes.length ? (
              <ul className="timeline">{notes.map((n) => (
                <li key={n.id}><div>
                  <div style={{ fontWeight: n.read ? 400 : 700 }}>{n.link ? <Link href={n.link}>{n.title}</Link> : n.title}</div>
                  {n.body ? <div className="caption">{n.body}</div> : null}
                  <div className="t">{dateTime(n.createdAt)}</div>
                </div></li>
              ))}</ul>
            ) : <Empty>لا توجد إشعارات.</Empty>}
          </section>
        </div>
      </div>
    </>
  );
}
