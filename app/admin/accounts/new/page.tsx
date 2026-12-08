import { PageHead } from "@/components/shell";
import { Flash } from "@/components/ui";
import { AccountCreateForm } from "@/components/account-form";

export default async function NewAccount({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  return (
    <>
      <PageHead title="أضف وكيلاً" sub="للوكلاء اللي تفاهمت معهم خارج المنصة. طلبات الانضمام لها شاشتها." />
      <Flash sp={sp} />
      <section className="card"><AccountCreateForm kind="AGENCY" /></section>
    </>
  );
}
