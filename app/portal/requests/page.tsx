import Link from "next/link";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTime, reqNo } from "@/lib/format";
import { sweepExpiredReturns } from "@/lib/requests";
import { CUSTOMER_FILTERS, customerWhere, ORDER, pageOf, type SP } from "@/lib/request-list";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, StatusBadge } from "@/components/ui";
import { PriceTag } from "@/components/price";
import { PrintMenu } from "@/components/print";
import { getSettings } from "@/lib/settings";
import { SendMenu } from "@/components/send-menu";
import { WatchBell } from "@/components/watch-bell";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { DateRange, SearchBox, ExportBar, Pager, visaMimes, withParams } from "@/components/list-tools";

export const metadata = { title: "الطلبات" };

export default async function Requests({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const u = await requireCustomer("track");
  await sweepExpiredReturns();
  const f = CUSTOMER_FILTERS.find((x) => x.key === (sp.s ?? "")) ?? CUSTOMER_FILTERS[0];
  const where = customerWhere(sp, u);
  const { page, skip, take } = pageOf(sp);
  const [rows, total] = await Promise.all([
    db.visaRequest.findMany({ where, orderBy: ORDER.customer, skip, take }),
    db.visaRequest.count({ where }),
  ]);
  const showPrice = can(u, "wallet");
  const st = await getSettings();
  const agency = u.account.kind === "AGENCY" && st.agencyInvoiceOn;
  const ourInv = showPrice && st.customerInvoiceOn;
  const showVisa = can(u, "visas");
  const showBy = u.account.kind === "AGENCY" && can(u, "all_requests");
  const mimes = showVisa ? await visaMimes(rows.filter((r) => r.status === "approved")) : {};
  const channels = activeChannels(await getIntegrations());
  const watched = new Set((await db.watchedPassport.findMany({ where: { accountId: u.account.id, passportNo: { in: rows.map((r) => r.passportNo) } }, select: { passportNo: true } })).map((w) => w.passportNo));
  const back = withParams("/portal/requests", sp, {});
  return (
    <>
      <PageHead title={u.account.kind === "PILGRIM" ? "طلباتي" : "الطلبات"}>
        {can(u, "submit") ? <Button variant="primary" href="/portal/new">قدّم طلب جديد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        {CUSTOMER_FILTERS.map((x) => <Link key={x.key} href={withParams("/portal/requests", { q: sp.q, from: sp.from, to: sp.to }, { s: x.key || undefined })} aria-current={x.key === f.key ? "page" : undefined}>{x.label}</Link>)}
      </nav>
      <form className="nk-searchbar" role="search">
        {f.key ? <input type="hidden" name="s" value={f.key} /> : null}
        <SearchBox q={sp.q} placeholder="رقم طلب، جواز، تأشيرة، أو اسم" />
        <DateRange sp={sp} />
        <button className="nk-btn nk-btn-primary">ابحث</button>
      </form>
      <section className="card">
        <ExportBar sp={sp} total={total} />
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>رقم الطلب</th><th>المتقدم</th><th>الحالة</th>{showPrice ? <th>السعر</th> : null}{showBy ? <th>رفعه</th> : null}<th>التاريخ</th><th className="no-print">طباعة وإرسال</th></tr></thead>
            <tbody>{rows.map((r) => {
              const visa = showVisa && r.status === "approved" ? r.visaFileId : null;
              return (
                <tr key={r.id}>
                  <td><Link className="rowlink num" href={`/portal/requests/${r.id}`}>{reqNo(r.number)}</Link></td>
                  <td><div className="nk-applicant"><div><div style={{ fontWeight: 600 }} dir="ltr">{r.fullName}</div><div className="num caption">{r.passportNo} {r.service === "AE" ? <span className="nk-svc-tag" title="عمرة لمقيمي الإمارات">الإمارات</span> : null}</div>{r.clientMark ? <span className="nk-mark" title="علامة العميل">{r.clientMark}</span> : null}</div><WatchBell passportNo={r.passportNo} on={watched.has(r.passportNo)} back={back} /></div></td>
                  <td><StatusBadge status={r.status} reason={["returned", "rejected", "cancelled"].includes(r.status) ? r.reason : null} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded && !r.giftId} /></td>
                  {showPrice ? <td className="n">{r.giftId ? "إهداء" : <PriceTag price={r.salePrice} original={r.originalSalePrice} currency={r.currency} />}</td> : null}
                  {showBy ? <td className="caption">{r.createdByName}</td> : null}
                  <td className="caption">{dateTime(r.createdAt)}</td>
                  <td className="no-print"><span className="nk-print-menu">
                    {(ourInv && r.salePrice && !r.giftId) || visa || (agency && r.salePrice) ? <PrintMenu id={r.id} party={ourInv && r.salePrice && !r.giftId ? "customer" : undefined} agency={agency && !!r.salePrice} visaFileId={visa} visaMime={visa ? mimes[visa] : null} small /> : null}
                    {r.status !== "draft" ? <SendMenu id={r.id} channels={channels} phone={u.account.phone} email={r.email} visa={!!visa} small lockPhone /> : null}
                  </span></td>
                </tr>
              );
            })}
            </tbody></table></div>
        ) : <Empty>لا توجد طلبات هنا.</Empty>}
        <Pager path="/portal/requests" sp={sp} page={page} total={total} />
      </section>
    </>
  );
}
