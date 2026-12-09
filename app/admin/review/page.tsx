import { db } from "@/lib/db";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { PageHead } from "@/components/shell";
import { Flash } from "@/components/ui";
import { AdminRequestTable, REQ_INCLUDE } from "@/components/admin";

export default async function Review({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const channels = activeChannels(await getIntegrations());
  const sp = await searchParams;
  const [review, fromSupplier, cancels] = await Promise.all([
    db.visaRequest.findMany({ where: { status: "under_review" }, orderBy: { submittedAt: "asc" }, include: REQ_INCLUDE }),
    db.visaRequest.findMany({ where: { status: "supplier_returned" }, orderBy: { updatedAt: "asc" }, include: REQ_INCLUDE }),
    db.visaRequest.findMany({ where: { cancelRequested: true }, orderBy: { cancelRequestedAt: "asc" }, include: REQ_INCLUDE }),
  ]);
  return (
    <>
      <PageHead title="قائمة المراجعة" sub="الأقدم أولاً. افتح الطلب لتحوّله للمورّد أو تُرجعه أو ترفضه." />
      <Flash sp={sp} />
      <section className="card stack">
        <h2>قيد المراجعة — لم تُحوَّل ({review.length})</h2>
        <AdminRequestTable channels={channels} rows={review} empty="لا توجد طلبات بانتظار المراجعة." />
      </section>
      {fromSupplier.length ? (
        <section className="card stack">
          <h2>مُرجعة من المورّد ({fromSupplier.length})</h2>
          <p className="caption">صلّح البيانات بنفسك وأعد التحويل، أو أرجعها للعميل. العميل يراها «قيد الإجراء».</p>
          <AdminRequestTable channels={channels} rows={fromSupplier} />
        </section>
      ) : null}
      {cancels.length ? (
        <section className="card stack">
          <h2>طلبات إلغاء معلّقة ({cancels.length})</h2>
          <AdminRequestTable channels={channels} rows={cancels} />
        </section>
      ) : null}
    </>
  );
}
