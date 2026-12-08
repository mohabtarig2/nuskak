import { requireCustomer } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { savePhoneAction } from "@/app/actions/auth";

export default async function Phone({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireCustomer();
  return (
    <>
      <PageHead title="رقم الهاتف" sub="مرة واحدة فقط: نرسل عليه تحديثات طلباتك." />
      <Flash sp={sp} />
      <form action={savePhoneAction} className="card" style={{ maxWidth: 520 }}>
        <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" ltr required placeholder="+249..." hint="مع رمز الدولة." />
        <div><Submit>احفظ</Submit></div>
      </form>
    </>
  );
}
