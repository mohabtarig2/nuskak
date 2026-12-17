import { requireCustomer } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { intlPhone } from "@/lib/phone";
import { Submit } from "@/components/client";
import { draftPath } from "@/lib/gifts";
import { savePhoneAction } from "@/app/actions/auth";

export default async function Phone({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  const old = u.phone && intlPhone(u.phone) === false ? u.phone : null;
  return (
    <>
      <PageHead title="رقم الهاتف" sub="مرة واحدة فقط: نرسل عليه تحديثات طلباتك." />
      <Flash sp={sp} />
      {u.account.kind === "PILGRIM" && (await draftPath()) ? <Notice tone="success" title="بطاقتك محفوظة">اكتب رقمك، وبعدها نرجعك لهديتك.</Notice> : null}
      {old ? <Notice tone="warning" title="رقمك محفوظ بدون رمز الدولة">الرقم <span dir="ltr">{old}</span> ما فيه رمز الدولة، فرسائل طلباتك ممكن ما توصلك. اختر دولتك واكتب الرقم.</Notice> : null}
      <form action={savePhoneAction} className="card" style={{ maxWidth: 520 }}>
        <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" required defaultValue={u.phone} hint="اختر الدولة ثم اكتب الرقم." />
        <div><Submit>احفظ</Submit></div>
      </form>
    </>
  );
}
