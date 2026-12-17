import Link from "next/link";
import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { giftNo, giftStage } from "@/lib/gifts";
import { getSettings } from "@/lib/settings";
import { dateOnly, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "أهدِ عمرة" };

export default async function Gifts({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  if (u.account.kind !== "PILGRIM") redirect("/portal");
  const [s, rows] = await Promise.all([
    getSettings(),
    db.gift.findMany({ where: { buyerId: u.account.id }, orderBy: { createdAt: "desc" }, include: { requests: { where: { status: "approved" }, select: { status: true }, take: 1 } } }),
  ]);
  return (
    <>
      <PageHead title="أهدِ عمرة" sub="ادفع تأشيرة العمرة عن شخص عزيز عليك، وأرسل ليه بطاقة باسمه.">
        {s.giftsOn ? <Button variant="primary" href="/portal/gifts/new">إهداء جديد</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>رقم الإهداء</th><th>إلى</th><th>المبلغ</th><th>الحالة</th><th>التاريخ</th></tr></thead>
            <tbody>{rows.map((g) => {
              const st = giftStage(g.status, g.requests[0]?.status);
              return (
                <tr key={g.id}>
                  <td><Link className="rowlink num" href={`/portal/gifts/${g.id}`}>{giftNo(g.number)}</Link></td>
                  <td>{g.greetName}</td>
                  <td className="num">{money(g.amount, g.currency)}</td>
                  <td><span className={`nk-badge nk-badge-${st.tone}`}>{st.label}</span></td>
                  <td className="caption">{dateOnly(g.createdAt)}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما عندك إهداءات بعد. {s.giftsOn ? <Link href="/portal/gifts/new">جهّز أول هدية</Link> : null}</Empty>}
      </section>
    </>
  );
}
