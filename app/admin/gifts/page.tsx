import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { GIFT_TERMS, giftNo, giftPrices, giftStage } from "@/lib/gifts";
import { getSettings } from "@/lib/settings";
import { dateOnly, money, reqNo } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Empty, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { giftsOnAction } from "@/app/actions/admin";

export const metadata = { title: "إهداء العمرة" };

export default async function AdminGifts({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [s, prices, rows, open] = await Promise.all([
    getSettings(), giftPrices(),
    db.gift.findMany({ orderBy: { createdAt: "desc" }, take: 300, include: { buyer: { select: { name: true } }, claimedBy: { select: { name: true } }, requests: { where: { status: { not: "draft" } }, orderBy: { createdAt: "desc" }, take: 1, select: { id: true, number: true, status: true } } } }),
    db.gift.groupBy({ by: ["currency"], where: { status: { in: ["READY", "CLAIMED"] } }, _sum: { amount: true }, _count: true }),
  ]);
  return (
    <>
      <PageHead title="إهداء العمرة" sub="معتمر يدفع تأشيرة عن شخص آخر، وصاحب الهدية يقدّم مستنداته من رابط خاص." />
      <Flash sp={sp} />
      <section className="card">
        <div className="card-head">
          <h2>الإهداء للعملاء</h2>
          <span className={`nk-badge nk-badge-${s.giftsOn ? "success" : "neutral"}`}><span className="nk-dot" />{s.giftsOn ? "مفتوح" : "مخفي"}</span>
        </div>
        <p>السعر: {prices.length ? prices.map((p) => money(p.amount, p.currency)).join(" · ") : "غير محدد"}. هو نفسه سعر المعتمر من <Link href="/admin/pricing">صفحة الأسعار</Link>.</p>
        <p className="caption">يظهر للعميل قبل الدفع: «{GIFT_TERMS}» ولو اتلغى الطلب أو رفضته قبل التحويل للمورّد، الإهداء يبقى متاحاً لنفس الشخص بدون ما يرجع مبلغ.</p>
        {!s.giftsOn && !s.registerOpen ? <Notice tone="warning" title="التسجيل مقفول">المُهدي محتاج حساب معتمر. افتح التسجيل من <Link href="/admin/settings">الإعدادات</Link>. صاحب الهدية بيقدر يسجّل من رابطه حتى لو التسجيل مقفول.</Notice> : null}
        <form action={giftsOnAction}><input type="hidden" name="on" value={s.giftsOn ? "" : "1"} />
          <Submit variant={s.giftsOn ? "secondary" : "primary"} disabled={!s.giftsOn && !prices.length} confirm={s.giftsOn ? "تخفي الإهداء؟ الهدايا المدفوعة تفضل شغالة." : "تفتح الإهداء للعملاء؟"}>{s.giftsOn ? "أخفِ الإهداء" : "افتح الإهداء"}</Submit>
        </form>
        {s.giftsOn ? <p className="caption">صفحته: <a className="ltr" href="/gift" target="_blank" rel="noreferrer">/gift</a>. لو داير قسمه في الصفحة الرئيسية، أظهره من <Link href="/admin/settings/landing">محرر الصفحة التعريفية</Link>.</p> : null}
      </section>
      {open.length ? <Notice tone="info" title="مدفوعة ولسه ما اتقدّمت">{open.map((o) => `${o._count} بقيمة ${money(o._sum.amount, o.currency)}`).join(" · ")}. المبلغ يدخل الأرباح لما صاحب الهدية يقدّم طلبه.</Notice> : null}
      <section className="card">
        <h2>الإهداءات</h2>
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الرقم</th><th>المُهدي</th><th>المُهدى له</th><th>المبلغ</th><th>الحالة</th><th>الطلب</th><th>التاريخ</th></tr></thead>
            <tbody>{rows.map((g) => {
              const st = giftStage(g.status, g.requests[0]?.status);
              return (
                <tr key={g.id}>
                  <td className="num">{giftNo(g.number)}</td>
                  <td><Link href={`/admin/accounts/${g.buyerId}`}>{g.buyer.name}</Link></td>
                  <td><div dir="ltr">{g.recipientName}</div>{g.claimedBy ? <div className="caption">في حساب <Link href={`/admin/accounts/${g.claimedById}`}>{g.claimedBy.name}</Link></div> : null}</td>
                  <td className="num">{money(g.amount, g.currency)}</td>
                  <td><span className={`nk-badge nk-badge-${st.tone}`}>{st.label}</span></td>
                  <td>{g.requests[0] ? <Link className="num" href={`/admin/requests/${g.requests[0].id}`}>{reqNo(g.requests[0].number)}</Link> : "—"}</td>
                  <td className="caption">{dateOnly(g.createdAt)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في إهداءات بعد.</Empty>}
      </section>
    </>
  );
}
