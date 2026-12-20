import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { contestState, STATE_LABEL } from "@/lib/contests";
import { db } from "@/lib/db";
import { dateOnly } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Flash } from "@/components/ui";

export const metadata = { title: "المسابقات" };

export default async function AdminContests({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const rows = await db.contest.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { entries: true } } } });
  const people = await db.contestEntry.groupBy({ by: ["phone"] }).then((r) => r.length);
  return (
    <>
      <PageHead title="المسابقات" sub={`الناس بيسجّلوا بياناتهم خطوة بخطوة ويجاوبوا. عندك ${people} زول مختلف من كل المسابقات.`}>
        {people ? <><Button href="/admin/contests/csv">نزّل كل المشاركين (Excel)</Button><Button href="/admin/contests/leads">قائمة التسويق بدون تكرار (Excel)</Button></> : null}
        <Button variant="primary" href="/admin/contests/new">مسابقة جديدة</Button>
      </PageHead>
      <Flash sp={sp} />
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>المسابقة</th><th>الجائزة</th><th>آخر يوم</th><th>المشاركين</th><th>الحالة</th></tr></thead>
            <tbody>{rows.map((c) => {
              const st = STATE_LABEL[contestState(c, c._count.entries)];
              return (
                <tr key={c.id}>
                  <td><Link href={`/admin/contests/${c.id}`}>{c.title}</Link></td>
                  <td>{c.prize || "—"}</td>
                  <td>{c.endsAt ? dateOnly(c.endsAt) : "مفتوح"}</td>
                  <td className="num">{c._count.entries}{c.maxEntries ? ` من ${c.maxEntries}` : ""}</td>
                  <td><span className={`nk-badge nk-badge-${st[1]}`}><span className="nk-dot" />{st[0]}</span></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في مسابقات لسه. اعمل أول مسابقة، مثلاً «عمرة رجب». لو ما كتبت أسئلة، بتظهر أسئلة افتراضية عن العمرة.</Empty>}
      </section>
    </>
  );
}
