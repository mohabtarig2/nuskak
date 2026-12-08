import Link from "next/link";
import { db } from "@/lib/db";
import { dateTime, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Empty, Field, FileThumb, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { topupReviewAction } from "@/app/actions/admin";

const STATUS = { PENDING: "بانتظار الاعتماد", APPROVED: "معتمد", REJECTED: "مرفوض" } as const;

export default async function Topups({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const include = { account: { select: { id: true, name: true, kind: true } }, receivingAccount: true } as const;
  const [pending, recent] = await Promise.all([
    db.topUp.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include }),
    db.topUp.findMany({ where: { status: { not: "PENDING" } }, orderBy: { reviewedAt: "desc" }, take: 60, include }),
  ]);
  const files = await db.storedFile.findMany({ where: { id: { in: pending.map((t) => t.receiptFileId) } }, select: { id: true, mime: true } });
  const now = Date.now();
  return (
    <>
      <PageHead title="الشحن والمحافظ" sub="طابق الإيصال مع حساب الاستلام قبل الاعتماد. الاعتماد يزيد الرصيد فوراً ويكمل الطلبات المنتظرة." />
      <Flash sp={sp} />
      <section className="card stack">
        <h2>بانتظار الاعتماد ({pending.length})</h2>
        {pending.length ? pending.map((t) => {
          const expired = t.payCurrency === "SDG" && t.rateLockedUntil && t.rateLockedUntil.getTime() < now;
          return (
            <article key={t.id} className="card stack" style={{ background: "var(--surface)" }}>
              <div className="card-head">
                <div>
                  <strong><Link href={`/admin/accounts/${t.account.id}`}>{t.account.name}</Link></strong>
                  <div className="caption">{t.createdByName} · {dateTime(t.createdAt)}</div>
                </div>
                <div className="num" style={{ fontSize: 20, fontWeight: 700 }}>{money(t.amount, t.currency)}</div>
              </div>
              <div className="row" style={{ alignItems: "flex-start" }}>
                <FileThumb id={t.receiptFileId} label="الإيصال" mime={files.find((f) => f.id === t.receiptFileId)?.mime} />
                <dl className="dl" style={{ flex: 1 }}>
                  <dt>المحوَّل</dt><dd className="num">{money(t.payAmount, t.payCurrency)}</dd>
                  {t.payCurrency === "SDG" ? <><dt>السعر</dt><dd className="num">1 {t.currency} = {Number(t.rateUsed)} SDG · ثابت حتى {dateTime(t.rateLockedUntil)}</dd></> : null}
                  <dt>إلى</dt><dd>{t.receivingAccount.bankName} · {t.receivingAccount.type} · <span className="num">{t.receivingAccount.accountNumber ?? t.receivingAccount.iban ?? t.receivingAccount.phone}</span></dd>
                </dl>
              </div>
              {expired ? <Notice tone="warning" title="انتهى تثبيت السعر قبل المراجعة">تأكد أن المبلغ المحوَّل يغطي الرصيد بالسعر الحالي، أو عدّل المبلغ المعتمد.</Notice> : null}
              <div className="grid g2">
                <form action={topupReviewAction} className="stack">
                  <input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="approve" />
                  <Field label={`المبلغ المعتمد (${t.currency})`} name="amount" type="number" step="0.01" min="0" defaultValue={Number(t.amount)} hint="عدّله فقط لو المحوَّل فعلاً مختلف." />
                  <Field label="ملاحظة (اختياري)" name="note" />
                  <div><Submit confirm="الإيصال مطابق؟ يزيد الرصيد فوراً.">اعتمد الشحن</Submit></div>
                </form>
                <form action={topupReviewAction} className="stack">
                  <input type="hidden" name="id" value={t.id} /><input type="hidden" name="op" value="reject" />
                  <Field label="سبب الرفض" name="reason" textarea required hint="يظهر للعميل." />
                  <div><Submit variant="danger">ارفض</Submit></div>
                </form>
              </div>
            </article>
          );
        }) : <Empty>لا توجد إشعارات شحن معلّقة.</Empty>}
      </section>

      <section className="card stack">
        <h2>آخر المراجعات</h2>
        {recent.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>العميل</th><th>المبلغ</th><th>المحوَّل</th><th>الحساب</th><th>الحالة</th><th>بواسطة</th></tr></thead>
            <tbody>{recent.map((t) => (
              <tr key={t.id}>
                <td><Link href={`/admin/accounts/${t.account.id}`}>{t.account.name}</Link><div className="caption">{dateTime(t.createdAt)}</div></td>
                <td className="num">{money(t.amount, t.currency)}</td>
                <td className="num">{money(t.payAmount, t.payCurrency)}{t.rateUsed ? <div className="caption">@ {Number(t.rateUsed)}</div> : null}</td>
                <td className="caption">{t.receivingAccount.bankName}</td>
                <td><span className={`nk-badge nk-badge-${t.status === "APPROVED" ? "success" : "danger"}`}><span className="nk-dot" />{STATUS[t.status]}</span>{t.reviewReason ? <div className="caption">{t.reviewReason}</div> : null}</td>
                <td className="caption">{t.reviewedByName}<br />{dateTime(t.reviewedAt)}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا يوجد.</Empty>}
      </section>
    </>
  );
}
