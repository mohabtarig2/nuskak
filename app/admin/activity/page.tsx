import Link from "next/link";
import { SearchSelect } from "@/components/search-select";
import { Check, Circle } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { dateTime } from "@/lib/format";
import { ACTIVITY_LABEL } from "@/lib/activity";
import { PageHead } from "@/components/shell";
import { Empty } from "@/components/ui";

export const metadata = { title: "نشاط الوكلاء" };

const TYPES = [
  { key: "", label: "الكل" },
  { key: "link_opened", label: "فتح الرابط" },
  { key: "activated", label: "التفعيل" },
  { key: "login", label: "الدخول" },
  { key: "login_failed", label: "محاولات فاشلة" },
] as const;

const TONE: Record<string, string> = {
  link_opened: "link", activated: "issued", password_reset: "visa_update", login: "login", login_google: "login", login_failed: "rejected",
};

function Step({ done, label, at }: { done: boolean; label: string; at?: Date | null }) {
  return (
    <span className={`nk-step${done ? " is-done" : ""}`} title={at ? dateTime(at) : undefined}>
      {done ? <Check size={13} aria-hidden /> : <Circle size={11} aria-hidden />}{label}
    </span>
  );
}

export default async function Activity({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const account = sp.account ?? "";
  const t = TYPES.some((x) => x.key === sp.t) ? sp.t : "";
  const since30 = new Date(Date.now() - 30 * 864e5);

  const [users, agencies] = await Promise.all([
    db.user.findMany({
      where: { account: { kind: "AGENCY", ...(account ? { id: account } : {}) } },
      orderBy: { createdAt: "desc" },
      include: {
        account: { select: { id: true, name: true } },
        resets: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true, usedAt: true, expiresAt: true } },
      },
    }),
    db.account.findMany({ where: { kind: "AGENCY" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);
  const ids = users.map((u) => u.id);
  const [acts, firstOpen, firstActive, logins30] = await Promise.all([
    db.activity.findMany({
      where: { userId: { in: ids }, ...(t === "login" ? { type: { in: ["login", "login_google"] } } : t ? { type: t } : {}) },
      orderBy: { createdAt: "desc" }, take: 200,
    }),
    db.activity.groupBy({ by: ["userId"], where: { userId: { in: ids }, type: "link_opened" }, _min: { createdAt: true } }),
    db.activity.groupBy({ by: ["userId"], where: { userId: { in: ids }, type: "activated" }, _min: { createdAt: true } }),
    db.activity.groupBy({ by: ["userId"], where: { userId: { in: ids }, type: { in: ["login", "login_google"] }, createdAt: { gte: since30 } }, _count: true }),
  ]);
  const opened = new Map(firstOpen.map((x) => [x.userId, x._min.createdAt]));
  const activated = new Map(firstActive.map((x) => [x.userId, x._min.createdAt]));
  const count30 = new Map(logins30.map((x) => [x.userId, x._count]));
  const byId = new Map(users.map((u) => [u.id, u]));

  const qs = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(account ? { account } : {}), ...(t ? { t } : {}), ...over });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/admin/activity${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <PageHead title="نشاط الوكلاء" sub="مين فتح رابط التفعيل، مين فعّل حسابه، ومتين آخر دخول — وتوصلك تنبيهات بالحركة أول بأول" />

      <form className="row" role="search">
        {t ? <input type="hidden" name="t" value={t} /> : null}
        <SearchSelect name="account" defaultValue={account ?? ""} style={{ flex: "0 1 320px" }} ariaLabel="الوكالة" autoSubmit
          options={[{ value: "", label: "كل الوكالات" }, ...agencies.map((a) => ({ value: a.id, label: a.name }))]} />
        <button className="nk-btn nk-btn-secondary">اعرض</button>
        {account ? <Link href={qs({ account: "" })} className="nk-btn nk-btn-ghost">إلغاء الفلتر</Link> : null}
      </form>

      <section className="card">
        <h2>مسار كل مستخدم</h2>
        {users.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>المستخدم</th><th>الوكالة</th><th>المراحل</th><th>آخر دخول</th><th>دخول آخر 30 يوم</th></tr></thead>
            <tbody>{users.map((u) => {
              const r = u.resets[0];
              const op = opened.get(u.id);
              const ac = activated.get(u.id);
              return (
                <tr key={u.id}>
                  <td><strong>{u.name}</strong>{u.isOwner ? <span className="chip" style={{ marginInlineStart: 6 }}>الرئيسي</span> : null}<div className="caption ltr">{u.email}</div></td>
                  <td><Link className="rowlink" href={`/admin/accounts/${u.account!.id}`}>{u.account!.name}</Link></td>
                  <td>
                    <div className="nk-steps">
                      <Step done={!!r || !!u.lastLoginAt} label="وصله الرابط" at={r?.createdAt} />
                      <Step done={!!op || !!ac || !!u.lastLoginAt} label="فتح الرابط" at={op} />
                      <Step done={!!ac || !!r?.usedAt || !!u.lastLoginAt} label="فعّل الحساب" at={ac ?? r?.usedAt} />
                      <Step done={!!u.lastLoginAt} label="دخل المنصة" at={u.lastLoginAt} />
                    </div>
                    {r && !r.usedAt && r.expiresAt < new Date() && !u.lastLoginAt ? <div className="caption nk-err-text">انتهى الرابط {dateTime(r.expiresAt)} — أرسل له رابط جديد من صفحة الوكالة</div> : null}
                  </td>
                  <td className="caption">{dateTime(u.lastLoginAt)}</td>
                  <td className="num">{count30.get(u.id) ?? 0}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في مستخدمين وكالات.</Empty>}
      </section>

      <section className="card">
        <h2>سجل الحركة</h2>
        <div className="row" style={{ flexWrap: "wrap", gap: 8, marginBottom: 10 }}>
          {TYPES.map((x) => <Link key={x.key} href={qs({ t: x.key })} className={`chip${t === x.key ? " on" : ""}`}>{x.label}</Link>)}
        </div>
        {acts.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الوقت</th><th>المستخدم</th><th>الحركة</th><th>الجهاز</th><th>IP</th></tr></thead>
            <tbody>{acts.map((a) => {
              const u = byId.get(a.userId);
              return (
                <tr key={a.id}>
                  <td className="caption">{dateTime(a.createdAt)}</td>
                  <td>{u?.name}<div className="caption">{u?.account?.name}</div></td>
                  <td><span className={`nk-nt-tag nk-nt-${TONE[a.type] ?? "general"}`}>{ACTIVITY_LABEL[a.type] ?? a.type}</span>{a.detail ? <div className="caption">{a.detail}</div> : null}</td>
                  <td className="caption">{a.device ?? "—"}</td>
                  <td className="caption ltr">{a.ip ?? "—"}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في حركة مسجّلة بعد. التسجيل بدأ من الآن — الحركات القديمة غير محفوظة.</Empty>}
      </section>
    </>
  );
}
