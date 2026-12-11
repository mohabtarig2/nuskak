import Link from "next/link";
import { SERVICES } from "@/lib/services";
import { db } from "@/lib/db";
import { dateOnly, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Avatar, Button, Empty, Flash } from "@/components/ui";

export default async function Accounts({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const kind = sp.k === "pilgrim" ? "PILGRIM" : "AGENCY";
  const q = (sp.q ?? "").trim();
  const rows = await db.account.findMany({
    where: { kind, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}) },
    orderBy: { createdAt: "desc" },
    take: 300,
    include: { groups: { include: { group: true } }, _count: { select: { requests: true, users: true } } },
  });
  const bal = await db.ledgerEntry.groupBy({ by: ["accountId", "currency"], where: { accountId: { in: rows.map((r) => r.id) } }, _sum: { amount: true } });
  const balOf = (id: string) => bal.filter((b) => b.accountId === id && Number(b._sum.amount)).map((b) => money(b._sum.amount, b.currency)).join(" · ") || "—";
  return (
    <>
      <PageHead title="الوكلاء والمعتمرون">
        <Button href="/admin/accounts/new" variant="primary">أضف وكيلاً</Button>
      </PageHead>
      <Flash sp={sp} />
      <nav className="tabs">
        <Link href="/admin/accounts" aria-current={kind === "AGENCY" ? "page" : undefined}>الوكلاء</Link>
        <Link href="/admin/accounts?k=pilgrim" aria-current={kind === "PILGRIM" ? "page" : undefined}>المعتمرون</Link>
      </nav>
      <form className="row" role="search">
        {kind === "PILGRIM" ? <input type="hidden" name="k" value="pilgrim" /> : null}
        <input className="nk-input" style={{ maxWidth: 320 }} name="q" defaultValue={q} placeholder="اسم، بريد، أو هاتف" aria-label="بحث" />
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الاسم</th>{kind === "AGENCY" ? <><th>النوع</th><th>القروب</th><th>الخدمات</th></> : null}<th>الطلبات</th><th>الرصيد</th><th>الحالة</th><th>منذ</th></tr></thead>
            <tbody>{rows.map((a) => (
              <tr key={a.id}>
                <td><div className="row" style={{ gap: 10, flexWrap: "nowrap" }}><Avatar name={a.name} logo={a.logoFileId ? `/api/files/${a.logoFileId}` : null} size={34} /><div><Link className="rowlink" href={`/admin/accounts/${a.id}`}>{a.name}</Link><div className="caption ltr">{a.email ? <a href={`mailto:${a.email}`} title="راسل بالإيميل">{a.email}</a> : null} {a.phone}</div></div></div></td>
                {kind === "AGENCY" ? <><td className="caption">{a.agencyType === "COMPANY" ? "شركة" : "فري لانسر"} · {a._count.users} مستخدم</td><td className="caption">{a.groups.map((g) => g.group.name).join("، ") || "—"}</td><td>{a.services.length ? a.services.map((k) => <span key={k} className="nk-svc-tag" style={{ marginInlineEnd: 4 }}>{SERVICES[k].short}</span>) : <span className="caption">بدون</span>}</td></> : null}
                <td className="num">{a._count.requests}</td>
                <td className="num caption">{balOf(a.id)}</td>
                <td>{a.active ? <span className="nk-badge nk-badge-success"><span className="nk-dot" />مفعّل</span> : <span className="nk-badge nk-badge-danger"><span className="nk-dot" />معطّل</span>}</td>
                <td className="caption">{dateOnly(a.createdAt)}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا يوجد.</Empty>}
      </section>
    </>
  );
}
