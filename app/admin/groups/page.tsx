import Link from "next/link";
import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { Empty, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { groupAction } from "@/app/actions/admin";

export default async function Groups({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const groups = await db.pricingGroup.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { members: true, prices: true } } } });
  return (
    <>
      <PageHead title="قروبات التسعير" sub="الأولوية: سعر خاص بالوكيل ← سعر القروب ← السعر الافتراضي. الوكيل لا يكون في قروبين يسعّران نفس الجنسية والعملة." />
      <Flash sp={sp} />
      <div className="cols">
        <section className="card wide">
          {groups.length ? (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>القروب</th><th>الوكلاء</th><th>الأسعار</th></tr></thead>
              <tbody>{groups.map((g) => (
                <tr key={g.id}><td><Link className="rowlink" href={`/admin/groups/${g.id}`}>{g.name}</Link></td><td className="num">{g._count.members}</td><td className="num">{g._count.prices}</td></tr>
              ))}</tbody></table></div>
          ) : <Empty>لا توجد قروبات.</Empty>}
        </section>
        <section className="card narrow stack">
          <h2>قروب جديد</h2>
          <form action={groupAction} className="stack">
            <input type="hidden" name="op" value="create" />
            <Field label="الاسم" name="name" required placeholder="وكلاء الخرطوم" />
            <div><Submit>أنشئ</Submit></div>
          </form>
        </section>
      </div>
    </>
  );
}
