import Link from "next/link";
import { db } from "@/lib/db";
import { dateOnly, dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Empty } from "@/components/ui";

type Status = "disabled" | "active" | "pending" | "expired" | "never";

const STATUS: Record<Status, { label: string; tone: string; hint: string }> = {
  active: { label: "مفعّل", tone: "success", hint: "دخل المنصة مرة واحدة على الأقل" },
  pending: { label: "بانتظار التفعيل", tone: "warning", hint: "وصله رابط تفعيل ساري ولم يدخل بعد" },
  expired: { label: "انتهى رابط التفعيل", tone: "danger", hint: "لم يدخل وانتهت صلاحية الرابط: أرسل له كلمة مرور جديدة" },
  never: { label: "لم يدخل بعد", tone: "neutral", hint: "لم يدخل ولا يوجد رابط تفعيل" },
  disabled: { label: "معطّل", tone: "danger", hint: "الحساب أو المستخدم معطّل" },
};

const KINDS = [
  { key: "", label: "الكل" },
  { key: "supplier", label: "الموردون" },
  { key: "agency", label: "الوكلاء" },
  { key: "pilgrim", label: "المعتمرون" },
  { key: "admin", label: "الإدارة" },
] as const;

const KIND_LABEL = { SUPPLIER: "مورّد", AGENCY: "وكيل", PILGRIM: "معتمر" } as const;

export default async function Users({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const k = KINDS.some((x) => x.key === sp.k) ? sp.k : "";
  const st = (sp.s ?? "") as Status | "";
  const q = (sp.q ?? "").trim();
  const now = new Date();

  const users = await db.user.findMany({
    where: {
      ...(k === "admin" ? { role: "ADMIN" } : k ? { account: { kind: k.toUpperCase() as "SUPPLIER" | "AGENCY" | "PILGRIM" } } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { account: { name: { contains: q, mode: "insensitive" } } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 1000,
    include: {
      account: { select: { id: true, name: true, kind: true, active: true } },
      resets: { orderBy: { createdAt: "desc" }, take: 1, select: { expiresAt: true, usedAt: true, createdAt: true } },
    },
  });

  const rows = users.map((u) => {
    const r = u.resets[0];
    let status: Status;
    if (!u.active || (u.account && !u.account.active)) status = "disabled";
    else if (u.lastLoginAt) status = "active";
    else if (r && !r.usedAt && r.expiresAt > now) status = "pending";
    else if (r && !r.usedAt) status = "expired";
    else status = "never";
    return { u, status, reset: r };
  });

  const counts = rows.reduce((m, x) => ((m[x.status] = (m[x.status] ?? 0) + 1), m), {} as Record<string, number>);
  const shown = st ? rows.filter((x) => x.status === st) : rows;
  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(k ? { k } : {}), ...(st ? { s: st } : {}), ...(q ? { q } : {}), ...over });
    for (const [key, v] of [...p]) if (!v) p.delete(key);
    const s = p.toString();
    return `/admin/users${s ? `?${s}` : ""}`;
  };
  const accHref = (a: { id: string; kind: string }) => (a.kind === "SUPPLIER" ? `/admin/suppliers/${a.id}` : `/admin/accounts/${a.id}`);

  return (
    <>
      <PageHead title="حالات المستخدمين" />
      <nav className="tabs">
        {KINDS.map((x) => <Link key={x.key} href={qs({ k: x.key })} aria-current={k === x.key ? "page" : undefined}>{x.label}</Link>)}
      </nav>

      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        <Link href={qs({ s: "" })} className={`chip${!st ? " on" : ""}`}>الكل · {rows.length}</Link>
        {(Object.keys(STATUS) as Status[]).map((s) => (
          <Link key={s} href={qs({ s })} title={STATUS[s].hint} className={`chip${st === s ? " on" : ""}`}>{STATUS[s].label} · {counts[s] ?? 0}</Link>
        ))}
      </div>

      <form className="row" role="search">
        {k ? <input type="hidden" name="k" value={k} /> : null}
        {st ? <input type="hidden" name="s" value={st} /> : null}
        <input className="nk-input" style={{ maxWidth: 320 }} name="q" defaultValue={q} placeholder="اسم، بريد، هاتف أو حساب" aria-label="بحث" />
        <button className="nk-btn nk-btn-secondary">ابحث</button>
      </form>

      <section className="card">
        {shown.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>المستخدم</th><th>البريد</th><th>النوع / الحساب</th><th>الحالة</th><th>آخر دخول</th><th>رابط التفعيل</th><th>أُنشئ</th></tr></thead>
            <tbody>{shown.map(({ u, status, reset }) => (
              <tr key={u.id}>
                <td>
                  {u.account ? <Link className="rowlink" href={accHref(u.account)}>{u.name}</Link> : <strong>{u.name}</strong>}
                  {u.isOwner ? <span className="chip" style={{ marginInlineStart: 6 }}>الرئيسي</span> : null}
                  {u.phone ? <div className="caption ltr">{u.phone}</div> : null}
                </td>
                <td className="ltr">{u.email}{u.googleId ? <div className="caption">دخول Google</div> : null}</td>
                <td className="caption">{u.role === "ADMIN" ? "الإدارة" : u.account ? <>{KIND_LABEL[u.account.kind]} · {u.account.name}</> : "—"}</td>
                <td><span className={`nk-badge nk-badge-${STATUS[status].tone}`} title={STATUS[status].hint}><span className="nk-dot" />{STATUS[status].label}</span></td>
                <td className="caption">{dateTime(u.lastLoginAt)}</td>
                <td className="caption">{reset ? (reset.usedAt ? `استُخدم ${dateTime(reset.usedAt)}` : reset.expiresAt > now ? `ساري حتى ${dateTime(reset.expiresAt)}` : `انتهى ${dateTime(reset.expiresAt)}`) : "—"}</td>
                <td className="caption">{dateOnly(u.createdAt)}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا يوجد مستخدمون بهذه الحالة.</Empty>}
      </section>
    </>
  );
}
