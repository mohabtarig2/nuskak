import Link from "next/link";
import type { FerryBookingStatus } from "@prisma/client";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayLabel, money, stamp, STATUS } from "@/lib/ferry";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "حجوزات البواخر" };
const TABS: { key: string; label: string; where?: FerryBookingStatus }[] = [
  { key: "", label: "كل الحجوزات" }, { key: "PENDING", label: "منتظر التذكرة", where: "PENDING" }, { key: "HELD", label: "منتظر إشعار", where: "HELD" },
  { key: "TICKETED", label: "صدرت التذكرة", where: "TICKETED" }, { key: "CANCELLED", label: "ملغي", where: "CANCELLED" },
];

export default async function FerryBookings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab = TABS.find((t) => t.key === (sp.s ?? "")) ?? TABS[0];
  const [rows, pending] = await Promise.all([
    db.ferryBooking.findMany({ where: tab.where ? { status: tab.where } : {}, orderBy: { createdAt: "desc" }, take: 300, include: { account: { select: { name: true, kind: true } }, sailing: { include: { ship: true } }, _count: { select: { passengers: true } } } }),
    db.ferryBooking.count({ where: { status: "PENDING" } }),
  ]);
  return (
    <>
      <PageHead title="حجوزات البواخر" sub="الحجز المدفوع أو البإشعار تحويل بيستنى ترفع تذكرته PDF.">
        <Button href="/admin/ferry/sailings">الرحلات</Button><Button href="/admin/ferry/prices">الأسعار</Button>
      </PageHead>
      <Flash sp={sp} />
      <nav className="tabs" aria-label="فلترة حسب الحالة">
        {TABS.map((t) => <Link key={t.key} href={t.key ? `/admin/ferry?s=${t.key}` : "/admin/ferry"} aria-current={t.key === tab.key ? "page" : undefined}>{t.label}{t.key === "PENDING" && pending ? ` (${pending})` : ""}</Link>)}
      </nav>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الحجز</th><th>العميل</th><th>الرحلة</th><th>الركاب</th><th>المبلغ</th><th>الحالة</th></tr></thead>
            <tbody>{rows.map((b) => (
              <tr key={b.id}>
                <td><Link href={`/admin/ferry/${b.id}`}>{b.code}</Link><div className="caption">{stamp(b.createdAt)}</div></td>
                <td>{b.account.name}<div className="caption">{b.account.kind === "AGENCY" ? "وكيل" : "معتمر"}</div></td>
                <td>{b.sailing.ship.name} · {b.klass}<div className="caption">{dayLabel(b.sailing.departAt)}</div></td>
                <td>{b._count.passengers}</td>
                <td>{money(Number(b.total), b.currency)}<div className="caption">{b.currency === "SDG" ? "تحويل" : "محفظة"}</div></td>
                <td><span className={`nk-badge nk-badge-${STATUS[b.status].tone}`}><span className="nk-dot" />{STATUS[b.status].label}</span></td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما في حجوزات هنا.</Empty>}
      </section>
    </>
  );
}
