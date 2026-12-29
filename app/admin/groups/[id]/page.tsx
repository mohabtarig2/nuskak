import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dateOnly, isoDate, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { groupAction } from "@/app/actions/admin";

export default async function Group({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const g = await db.pricingGroup.findUnique({
    where: { id },
    include: { members: { include: { account: true }, orderBy: { addedAt: "asc" } }, prices: { orderBy: { effectiveFrom: "desc" } } },
  });
  if (!g) notFound();
  const [agencies, nats] = await Promise.all([
    db.account.findMany({ where: { kind: "AGENCY", groups: { none: { groupId: id } } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.nationality.findMany({ orderBy: { nameAr: "asc" } }),
  ]);
  return (
    <>
      <PageHead title={g.name} sub="تعديل سعر القروب يطبّق على كل وكلائه، على الطلبات الجديدة فقط."><Button href="/admin/groups" variant="ghost">كل القروبات</Button></PageHead>
      <Flash sp={sp} />
      <div className="cols">
        <section className="card wide stack">
          <h2>الأسعار</h2>
          {g.prices.length ? (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>الجنسية</th><th>السعر</th><th>يسري من</th><th>بواسطة</th></tr></thead>
              <tbody>{g.prices.map((p) => <tr key={p.id}><td>{p.nationality}</td><td className="num">{money(p.amount, p.currency)}</td><td className="caption">{dateOnly(p.effectiveFrom)}</td><td className="caption">{p.createdBy}</td></tr>)}</tbody>
            </table></div>
          ) : <Empty>لا توجد أسعار. بدون سعر يتسعّر الوكلاء بالسعر الافتراضي.</Empty>}
          <form action={groupAction} className="grid g4" style={{ alignItems: "end" }}>
            <input type="hidden" name="op" value="price" /><input type="hidden" name="id" value={g.id} />
            <Field label="الجنسية" name="nationality" search options={nats.map((n) => ({ value: n.code, label: n.nameAr, flag: n.code.toLowerCase() }))} required />
            <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue="SAR" />
            <Field label="السعر" name="amount" type="number" step="0.01" min="0" required />
            <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(new Date())} />
            <div><Submit variant="secondary">احفظ السعر</Submit></div>
          </form>
        </section>
        <section className="card narrow stack">
          <h2>الوكلاء ({g.members.length})</h2>
          {g.members.map((m) => (
            <form key={m.accountId} action={groupAction} className="row between">
              <input type="hidden" name="op" value="remove" /><input type="hidden" name="id" value={g.id} /><input type="hidden" name="accountId" value={m.accountId} />
              <Link href={`/admin/accounts/${m.accountId}`}>{m.account.name}</Link>
              <Submit variant="ghost" size="sm">أخرجه</Submit>
            </form>
          ))}
          {agencies.length ? (
            <form action={groupAction} className="stack">
              <input type="hidden" name="op" value="add" /><input type="hidden" name="id" value={g.id} />
              <Field label="أضف وكيلاً" name="accountId" search options={agencies.map((a) => ({ value: a.id, label: a.name }))} required />
              <div><Submit variant="secondary" size="sm">أضف</Submit></div>
            </form>
          ) : null}
          <form action={groupAction} className="stack">
            <input type="hidden" name="op" value="rename" /><input type="hidden" name="id" value={g.id} />
            <Field label="اسم القروب" name="name" defaultValue={g.name} required />
            <div><Submit variant="ghost" size="sm">غيّر الاسم</Submit></div>
          </form>
        </section>
      </div>
    </>
  );
}
