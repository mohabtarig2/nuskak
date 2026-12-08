import Link from "next/link";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { balances } from "@/lib/wallet";
import { dateTime, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, Notice, WalletBalance } from "@/components/ui";
import { LedgerTable } from "@/components/ledger";
import { PrintButton } from "@/components/client";

export const metadata = { title: "المحفظة" };

const TOPUP_STATUS = { PENDING: ["بانتظار الاعتماد", "warning"], APPROVED: ["معتمد", "success"], REJECTED: ["مرفوض", "danger"] } as const;

export default async function Wallet({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  if (!can(u, "wallet") && !can(u, "topup") && !can(u, "statement")) return <Notice tone="warning">ليس لديك صلاحية.</Notice>;
  const acc = u.account;
  const cur = sp.c === "AED" ? "AED" : sp.c === "SAR" ? "SAR" : undefined;
  const [bals, topups, ledger] = await Promise.all([
    can(u, "wallet") ? balances(acc.id) : null,
    can(u, "topup") || can(u, "wallet") ? db.topUp.findMany({ where: { accountId: acc.id }, orderBy: { createdAt: "desc" }, take: 30, include: { receivingAccount: true } }) : [],
    can(u, "statement") ? db.ledgerEntry.findMany({ where: { accountId: acc.id, ...(cur ? { currency: cur } : {}) }, orderBy: { createdAt: "desc" }, take: 500 }) : null,
  ]);
  return (
    <>
      <PageHead title={acc.kind === "PILGRIM" ? "محفظتي" : "المحفظة وكشف الحساب"} sub="رصيد منفصل لكل عملة، بدون تحويل عملات.">
        {can(u, "topup") ? <Button variant="primary" href="/portal/topup">اشحن الرصيد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      {bals ? <WalletBalance balances={bals} topUpHref={can(u, "topup") ? (c) => `/portal/topup?currency=${c}` : undefined} /> : null}

      {topups.length ? (
        <section className="card">
          <h2>إشعارات الشحن</h2>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>التاريخ</th><th>المبلغ</th><th>المحوَّل</th><th>الحساب</th><th>الحالة</th></tr></thead>
            <tbody>{topups.map((t) => (
              <tr key={t.id}>
                <td className="caption">{dateTime(t.createdAt)}</td>
                <td className="num">{money(t.amount, t.currency)}</td>
                <td className="num">{money(t.payAmount, t.payCurrency)}{t.rateUsed ? <div className="caption">سعر {Number(t.rateUsed)}</div> : null}</td>
                <td className="caption">{t.receivingAccount.bankName}</td>
                <td><span className={`nk-badge nk-badge-${TOPUP_STATUS[t.status][1]}`}>{TOPUP_STATUS[t.status][0]}</span>{t.reviewReason ? <div className="caption">{t.reviewReason}</div> : null}</td>
              </tr>))}
            </tbody></table></div>
        </section>
      ) : null}

      {ledger ? (
        <section className="card">
          <div className="card-head">
            <h2>كشف الحساب</h2>
            <div className="row no-print">
              <Link href="/portal/wallet" aria-current={!cur ? "page" : undefined}>الكل</Link>·
              <Link href="/portal/wallet?c=SAR">SAR</Link>·<Link href="/portal/wallet?c=AED">AED</Link>
              <PrintButton />
            </div>
          </div>
          <LedgerTable rows={ledger} />
        </section>
      ) : !topups.length && !bals ? <Empty>لا توجد بيانات.</Empty> : null}
    </>
  );
}
