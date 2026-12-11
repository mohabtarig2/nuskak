import { db } from "@/lib/db";
import { Field } from "@/components/ui";
import { Submit } from "@/components/client";
import { createAccountAction } from "@/app/actions/admin";
import { COUNTRIES } from "@/lib/countries";

export async function AccountCreateForm({ kind, join }: { kind: "AGENCY" | "SUPPLIER"; join?: { id: string; name: string; contactName: string | null; email: string; phone: string; country: string; city: string; agencyType: string } }) {
  const groups = kind === "AGENCY" ? await db.pricingGroup.findMany({ orderBy: { name: "asc" } }) : [];
  return (
    <form action={createAccountAction} className="stack">
      <input type="hidden" name="kind" value={kind} />
      {join ? <input type="hidden" name="joinId" value={join.id} /> : null}
      <div className="grid g2">
        <Field label={kind === "SUPPLIER" ? "اسم المورّد" : "اسم الوكيل أو الشركة"} name="name" required defaultValue={join?.name} />
        {kind === "AGENCY" ? <Field label="النوع" name="agencyType" options={[{ value: "FREELANCER", label: "فري لانسر" }, { value: "COMPANY", label: "شركة" }]} defaultValue={join?.agencyType ?? "FREELANCER"} /> : null}
        <Field label="اسم المسؤول" name="contactName" defaultValue={join?.contactName} />
        <Field label="البريد (اسم الدخول)" name="email" type="email" required ltr defaultValue={join?.email} />
        <Field label="الهاتف / واتساب" name="phone" type="tel" defaultValue={join?.phone} />
        <Field label="الدولة" name="country" defaultValue={join?.country} options={COUNTRIES} search />
        <Field label="المدينة" name="city" defaultValue={join?.city} />
      </div>
      {groups.length ? (
        <fieldset className="stack"><legend className="caption">قروب التسعير (اختياري — بدون قروب يتسعّر بالسعر الافتراضي)</legend>
          <div className="grid g3">{groups.map((g) => <label key={g.id} className="nk-check"><input type="checkbox" name="groups" value={g.id} /> {g.name}</label>)}</div>
        </fieldset>
      ) : null}
      <p className="caption">تُولَّد كلمة مرور وتظهر لك مرة واحدة بعد الإنشاء لترسلها له.</p>
      <div><Submit>أنشئ الحساب</Submit></div>
    </form>
  );
}
