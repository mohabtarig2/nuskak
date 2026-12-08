import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { PERMISSIONS } from "@/lib/permissions";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { addStaffAction, updateStaffAction } from "@/app/actions/portal";

export const metadata = { title: "الموظفون" };

export default async function Staff({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer("staff");
  if (u.account.kind !== "AGENCY") return <Notice tone="warning">غير متاح.</Notice>;
  const staff = await db.user.findMany({ where: { accountId: u.account.id }, orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }] });
  const grantable = PERMISSIONS.filter((p) => can(u, p.key));
  return (
    <>
      <PageHead title="الموظفون والصلاحيات" sub="كل موظف يدخل بحسابه، وكل حركة تتسجل باسمه." />
      <Flash sp={sp} />
      <section className="card">
        <h2>أضف موظف</h2>
        <form action={addStaffAction} className="stack">
          <div className="grid g3">
            <Field label="الاسم" name="name" required />
            <Field label="البريد الإلكتروني" name="email" type="email" ltr required />
            <Field label="رقم الهاتف" name="phone" type="tel" ltr />
          </div>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="nk-label" style={{ marginBottom: 8 }}>الصلاحيات</legend>
            <div className="grid g2" style={{ gap: 10 }}>
              {grantable.map((p) => <label key={p.key} className="nk-check"><input type="checkbox" name={`perm_${p.key}`} defaultChecked={p.def} /> <span>{p.label}<span className="caption" style={{ display: "block", fontWeight: 400 }}>{p.hint}</span></span></label>)}
            </div>
          </fieldset>
          <div><Submit>أضف الموظف</Submit></div>
        </form>
      </section>

      {staff.map((s) => (
        <section key={s.id} className="card">
          <div className="card-head">
            <div>
              <h3>{s.name} {s.isOwner ? <span className="chip">الحساب الرئيسي</span> : null} {!s.active ? <span className="nk-badge nk-badge-danger">معطّل</span> : null}</h3>
              <div className="caption ltr" style={{ textAlign: "right" }}>{s.email}{s.phone ? ` · ${s.phone}` : ""}</div>
              <div className="caption">آخر دخول: {dateTime(s.lastLoginAt)}</div>
            </div>
            {!s.isOwner && s.id !== u.id ? (
              <div className="row">
                <form action={updateStaffAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="reset" /><Submit variant="secondary" size="sm" confirm="تعيين كلمة مرور جديدة؟">كلمة مرور جديدة</Submit></form>
                <form action={updateStaffAction}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="toggle" /><Submit variant={s.active ? "danger" : "secondary"} size="sm" confirm={s.active ? "تعطيل الموظف؟" : undefined}>{s.active ? "عطّل" : "فعّل"}</Submit></form>
              </div>
            ) : null}
          </div>
          {s.isOwner ? <p className="caption">الحساب الرئيسي عنده كل الصلاحيات دائماً.</p> : (
            <form action={updateStaffAction} className="stack">
              <input type="hidden" name="id" value={s.id} />
              <div className="grid g2" style={{ gap: 10 }}>
                {grantable.map((p) => <label key={p.key} className="nk-check"><input type="checkbox" name={`perm_${p.key}`} defaultChecked={s.permissions.includes(p.key)} disabled={s.id === u.id} /> {p.label}</label>)}
              </div>
              {s.id !== u.id ? <div><Submit variant="secondary" size="sm">احفظ الصلاحيات</Submit></div> : null}
            </form>
          )}
        </section>
      ))}
    </>
  );
}
