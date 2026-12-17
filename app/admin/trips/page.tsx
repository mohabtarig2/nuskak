import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { getLanding } from "@/lib/landing-store";
import { takenSeats } from "@/lib/trips-store";
import { AUDIENCES, TRIP_STATE, tripMoney, tripState, tripWhen } from "@/lib/trips";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash, Notice } from "@/components/ui";

export const metadata = { title: "العروض والأفواج" };

export default async function AdminTrips({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [rows, landing] = await Promise.all([db.trip.findMany({ orderBy: [{ departAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 300 }), getLanding()]);
  const taken = await takenSeats(rows.map((t) => t.id));
  return (
    <>
      <PageHead title="العروض والأفواج" sub="كل فوج ليهو سعره ومواعيده وعدده وعربونه وشروطه.">
        <Button href="/offers">شوف الصفحة</Button><Button variant="primary" href="/admin/trips/new">أضف فوج أو عرض</Button>
      </PageHead>
      <Flash sp={sp} />
      {!landing.whatsapp ? <Notice tone="warning" title="زر الحجز ما ظاهر للناس">الحجز بيجيك في واتساب، ورقمك ما مكتوب لسه. اكتبه في <Link href="/admin/settings/landing">الصفحة التعريفية</Link>، قسم «عام».</Notice> : null}
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الفوج</th><th>الموعد</th><th>لمنو</th><th>السعر</th><th>المقاعد</th><th>الحالة</th></tr></thead>
            <tbody>{rows.map((t) => {
              const st = TRIP_STATE[tripState(t, taken(t.id))];
              return (
                <tr key={t.id}>
                  <td><Link href={`/admin/trips/${t.id}`}>{t.title}</Link>{t.featured ? <div className="caption">مميز</div> : null}</td>
                  <td>{tripWhen(t) || "مفتوح"}</td>
                  <td>{AUDIENCES.find((a) => a.value === t.audience)?.label}</td>
                  <td>{tripMoney(t.price, t.currency)}</td>
                  <td>{t.capacity === null ? `${taken(t.id)} محجوز` : `${taken(t.id)} من ${t.capacity}`}</td>
                  <td><span className={`nk-badge nk-badge-${t.published ? st.tone : "neutral"}`}><span className="nk-dot" />{t.published ? st.label : "مسودة"}</span></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في أفواج ولا عروض لسه. أضف أول واحد، وما بيظهر للناس قبل ما تنشره.</Empty>}
      </section>
    </>
  );
}
