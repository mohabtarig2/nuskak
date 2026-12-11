import { notFound } from "next/navigation";
import { AeDetails } from "@/components/ae-details";
import { REQUEST_FILE_KEYS, SERVICES } from "@/lib/services";
import { db } from "@/lib/db";
import { requireSupplier } from "@/lib/auth";
import { dateOnly, dateTime, isoDate, money, reqNo } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Field, FileThumb, Flash, Notice, StatusBadge } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { supplierAction, supplierExtraFileAction } from "@/app/actions/supplier";
import { ExtraFiles } from "@/components/extra-files";
import { VisaDrop } from "@/components/upload";
import { VisaEditForm, VisaHistory } from "@/components/visa-panel";
import { ImageViewer } from "@/components/viewer";
import { ActionBar, ActionDialog } from "@/components/action-dialog";
import { Undo2, XCircle } from "lucide-react";
import { priceSourceLabel } from "@/lib/pricing";

function Op({ id, op }: { id: string; op: string }) {
  return <><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /></>;
}

export default async function SupplierRequest({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireSupplier();
  const r = await db.visaRequest.findFirst({ where: { id, supplierId: u.account.id }, include: { extraFiles: { where: { fileId: { not: null } }, orderBy: { createdAt: "asc" } } } });
  if (!r) notFound();
  const [nat, files, visaEdits] = await Promise.all([
    db.nationality.findUnique({ where: { code: r.nationality } }),
    db.storedFile.findMany({ where: { id: { in: REQUEST_FILE_KEYS.map((k) => r[k]).filter(Boolean) as string[] } }, select: { id: true, mime: true } }),
    db.visaEdit.findMany({ where: { requestId: r.id }, orderBy: { createdAt: "asc" } }),
  ]);
  const mime = (fid?: string | null) => files.find((f) => f.id === fid)?.mime;
  const active = r.status === "in_progress";

  return (
    <>
      <PageHead title={`طلب ${reqNo(r.number)}`} sub={<span dir="ltr">{r.fullName} · {r.passportNo}</span>}>
        <PrintButton />
        <Button href="/supplier" variant="ghost">الطلبات الواردة</Button>
      </PageHead>
      <Flash sp={sp} />
      {r.issuedByAdmin ? <Notice tone="info" title="رفعت نُسُكَك هذه التأشيرة بالنيابة عنكم">التأشيرة وصلت العميل. الطلب مسند لكم للعلم والحساب، وما مطلوب منكم رفع شي.</Notice> : null}

      <section className="card stack">
        <h2>بيانات المتقدم</h2>
        <div className="thumbs">
          <FileThumb id={r.photoFileId} label="الصورة الشخصية" mime={mime(r.photoFileId)} />
          {r.visaFileId ? <FileThumb id={r.visaFileId} label="التأشيرة" mime={mime(r.visaFileId)} /> : null}
        </div>
        <div className="nk-compare">
        {r.passportFileId ? <aside className="nk-passport-side"><ImageViewer src={`/api/files/${r.passportFileId}`} mime={mime(r.passportFileId)} alt="صورة الجواز" tall /></aside> : null}
        <dl className="dl">
          <dt>الاسم الكامل</dt><dd dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</dd>
          <dt>رقم الجواز</dt><dd className="num" style={{ textAlign: "right" }}>{r.passportNo}</dd>
          <dt>الجنسية</dt><dd>{nat?.nameAr ?? r.nationality}</dd>
          <dt>تاريخ الميلاد</dt><dd>{dateOnly(r.birthDate)}</dd>
          <dt>الجنس</dt><dd>{r.gender === "M" ? "ذكر" : r.gender === "F" ? "أنثى" : "—"}</dd>
          <dt>مكان الميلاد</dt><dd>{r.birthPlace}</dd>
          <dt>إصدار الجواز</dt><dd>{dateOnly(r.passportIssuedAt)}</dd>
          <dt>انتهاء الجواز</dt><dd>{dateOnly(r.passportExpiry)}</dd>
          <dt>جهة الإصدار</dt><dd>{r.issuer}</dd>
          <dt>المهنة</dt><dd>{r.occupation}</dd>
          <dt>الحالة الاجتماعية</dt><dd>{r.maritalStatus}</dd>
          <dt>البريد</dt><dd className="ltr" style={{ textAlign: "right" }}>{r.email}</dd>
          <dt>الهاتف</dt><dd className="num" style={{ textAlign: "right" }}>{r.phone}</dd>
        </dl>
        </div>
      </section>

      {r.service === "AE" ? (
        <section className="card stack">
          <h2>الإقامة الإماراتية — {SERVICES.AE.label}</h2>
          <AeDetails r={r} mime={mime} big />
        </section>
      ) : (
      <section className="card stack">
        <h2>الضامن — سند نفاذ</h2>
        {r.guarantorIdNo || r.guarantorPhone || r.guarantorIdFileId ? (
          <div className="nk-compare">
            {r.guarantorIdFileId ? <div className="thumbs"><FileThumb id={r.guarantorIdFileId} label="هوية / إقامة الضامن" mime={mime(r.guarantorIdFileId)} /></div> : null}
            <dl className="dl">
              <dt>رقم الهوية / الإقامة</dt><dd className="num" style={{ textAlign: "right", fontSize: 18 }}>{r.guarantorIdNo ?? "—"}</dd>
              <dt>الجوال المربوط بالإقامة</dt><dd className="num" style={{ textAlign: "right", fontSize: 18 }}>{r.guarantorPhone ?? "—"}</dd>
            </dl>
          </div>
        ) : <p className="caption">طلب قديم بدون بيانات ضامن — اطلبها من نُسُكَك أو ارفعها في «ملفات إضافية».</p>}
      </section>
      )}

      <section className="card stack">
        <div className="card-head">
          <StatusBadge audience="supplier" status={r.status} inUmrahSystem={r.inUmrahSystem} />
          {r.purchasePrice ? <span className="num">سعر الشراء: {money(r.purchasePrice, r.purchaseCurrency)}{r.purchaseSource ? <> <span className={`nk-src nk-src-${r.purchaseSource === "supplier" ? "sup" : "adm"}`}>{priceSourceLabel(r.purchaseSource)}</span></> : null}</span> : null}
        </div>
        {r.status === "supplier_returned" ? <Notice tone="warning" title="أرجعته لنُسُكَك">{r.reason}. بانتظار التصحيح.</Notice> : null}
        {r.cancelRequested && active ? <Notice tone="warning" title="العميل طلب الإلغاء">لا تُدخله في نظام العمرة قبل قرار نُسُكَك.</Notice> : null}
        {r.inUmrahSystem ? <p className="caption">أُدخل في نظام العمرة: {dateTime(r.inUmrahAt)} · {r.inUmrahByName}</p> : null}
        {r.visaNumber ? <dl className="dl"><dt>رقم التأشيرة</dt><dd className="num">{r.visaNumber}</dd><dt>رقم طلب التأشيرة</dt><dd className="num">{r.visaApplicationNo ?? "—"}</dd><dt>الإصدار / الانتهاء</dt><dd>{dateOnly(r.visaIssuedAt)} — {dateOnly(r.visaExpiresAt)}</dd></dl> : null}
        {r.visaFileId && (r.status === "issued" || r.status === "approved") ? <VisaEditForm r={r} action={supplierAction} hidden={{ id: r.id, op: "editVisa" }} /> : null}
        <VisaHistory edits={visaEdits} />
      </section>

      {active ? (
        <section className="card stack">
          <h2>الإجراء</h2>
          {!r.inUmrahSystem ? (
            <form action={supplierAction} className="row">
              <Op id={r.id} op="umrah" />
              <span>أدخلت الطلب في نظام العمرة؟ من هذه اللحظة لا يُلغى ولا يُسترجع مبلغه.</span>
              <Submit confirm="تأكيد: الطلب دخل نظام العمرة؟ لا يمكن التراجع." disabled={r.cancelRequested}>أُدخل في نظام العمرة</Submit>
            </form>
          ) : null}

          <form action={supplierAction} className="stack nk-step-card">
            <Op id={r.id} op="issue" />
            <div>
              <h3>صدرت التأشيرة؟ ارفعها وأرسلها</h3>
              <p className="caption">ارفع ملف التأشيرة: نقرأ منه الرقم وتاريخي الإصدار والانتهاء ونعبّئها. راجعها وعدّل لو لزم، ثم اضغط «أرسل التأشيرة».</p>
            </div>
            <VisaDrop name="visaFile" label="ملف التأشيرة" required hint="PDF أو صورة واضحة للتأشيرة — حتى 8 ميجا. نقرأ منها الرقم والتواريخ تلقائياً." />
            <div className="grid g2">
              <Field label="رقم التأشيرة" name="visaNumber" required ltr autoComplete="off" />
              <Field label="رقم طلب التأشيرة (Application No.)" name="visaApplicationNo" required ltr autoComplete="off" />
              <Field label="تاريخ الإصدار" name="visaIssuedAt" type="date" />
              <Field label="صالحة حتى" name="visaExpiresAt" type="date" required />
            </div>
            <p className="caption">الإرسال يسجّل الطلب في نظام العمرة تلقائياً لو لم يُسجَّل، ويُخطَر العميل فوراً.</p>
            <div><Submit size="lg" confirm="ترسل التأشيرة للعميل؟ تأكد من الرقم والتواريخ.">أرسل التأشيرة</Submit></div>
          </form>

          <ActionBar label="أو:">
          {!r.inUmrahSystem ? (
            <ActionDialog label="أرجعه لنُسُكَك للتصحيح" icon={<Undo2 size={16} aria-hidden />}>
              <form action={supplierAction} className="stack">
                <Op id={r.id} op="return" />
                <Field label="المطلوب تصحيحه" name="reason" textarea required />
                <div><Submit variant="secondary">أرجعه</Submit></div>
              </form>
            </ActionDialog>
          ) : null}

          <ActionDialog label="ارفض الطلب" variant="danger" icon={<XCircle size={16} aria-hidden />}>
            <form action={supplierAction} className="stack">
              <Op id={r.id} op="reject" />
              <Field label="سبب الرفض" name="reason" textarea required />
              <div><Submit variant="danger">ارفض</Submit></div>
            </form>
          </ActionDialog>
          </ActionBar>
        </section>
      ) : null}

      <ExtraFiles id={r.id} rows={r.extraFiles} action={supplierExtraFileAction} who="supplier" open={!["cancelled", "rejected"].includes(r.status)} />
    </>
  );
}
