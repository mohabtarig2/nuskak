import Link from "next/link";
import { AeDetails } from "@/components/ae-details";
import { AE_FILES, EMIRATES, fmtEid, REQUEST_FILE_KEYS, SERVICES } from "@/lib/services";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dateOnly, dateTime, isoDate, money, reqNo } from "@/lib/format";
import { FINAL, PRE_SUPPLIER, REOPENABLE, RETURNABLE_FIELDS, RETURN_REASONS, SERVICE_ONLY_FIELDS } from "@/lib/requests";
import { priceSourceLabel, resolvePurchasePrice } from "@/lib/pricing";
import { PageHead } from "@/components/shell";
import { Button, Field, FileThumb, Flash, Notice, StatusBadge, statusLabel } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { adminSubmitDraftAction, clientMarkAdminAction, editRequestAction, editVisaAction, extraFileAdminAction, reopenDraftAction, requestAction, transferRequestAction } from "@/app/actions/admin";
import { ExtraFiles } from "@/components/extra-files";
import { DocChecks } from "@/components/doc-checks";
import { ClientMark } from "@/components/client-mark";
import { SearchSelect } from "@/components/search-select";
import { VisaEditForm, VisaHistory } from "@/components/visa-panel";
import { FileDrop, VisaDrop } from "@/components/upload";
import { PriceHistory, PriceTag } from "@/components/price";
import { PrintMenu } from "@/components/print";
import { SendMenu } from "@/components/send-menu";
import { giftNameOk, giftNo } from "@/lib/gifts";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { ImageViewer } from "@/components/viewer";
import { ActionBar, ActionDialog } from "@/components/action-dialog";
import { DecisionTabs } from "@/components/decision-tabs";
import { ReturnForm } from "@/components/return-form";
import { ArrowLeftRight, Ban, FileCheck2, HandCoins, Pencil, Undo2, X, XCircle } from "lucide-react";

const ACTIONS: Record<string, string> = {
  submitted: "أُرسل الطلب", charged: "خُصم المبلغ", forwarded: "حُوّل للمورّد", returned: "أُرجع للعميل", resubmitted: "أعاد العميل الإرسال",
  in_umrah: "أُدخل في نظام العمرة", issued: "صدرت التأشيرة", delivered: "سُلّمت للعميل", rejected: "رُفض", cancelled: "أُلغي",
  cancel_requested: "طلب العميل الإلغاء", cancel_declined: "رُفض طلب الإلغاء", reopened: "فُتح كمسودة جديدة", transferred: "نُقل لحساب آخر", file_requested: "طُلب ملف إضافي", file_added: "أُضيف ملف", file_removed: "حُذف ملف", reopened_from: "مسودة منسوخة من طلب سابق", supplier_returned: "أرجعه المورّد", edited: "عدّلت الإدارة البيانات", visa_edited: "عُدّلت بيانات التأشيرة",
  admin_issued: "أصدرت الإدارة التأشيرة", supplier_assigned: "إسناد التأشيرة لشركة", gift_name: "اعتُمد اسم مختلف عن الإهداء", sale_price: "عُدّل سعر البيع", purchase_price: "عُدّل سعر الشراء",
};

/** حقول الإرجاع مجمّعة كما في تصميم المعالجة */
const RETURN_GROUPS = [
  { title: "الصور والمستندات", keys: ["passportFileId", "photoFileId", "guarantorIdFileId", "eidFrontFileId", "eidBackFileId", "ticketFileId", "hotelFileId", "insuranceFileId"] },
  { title: "بيانات الجواز", keys: ["passportNo", "passportIssuedAt", "passportExpiry", "issuer"] },
  { title: "البيانات الشخصية", keys: ["fullName", "birthDate", "gender", "birthPlace", "occupation", "maritalStatus"] },
  { title: "الإقامة الإماراتية", keys: ["eidNo", "eidExpiry", "emirate"] },
  { title: "التواصل والضامن", keys: ["email", "phone", "guarantorIdNo", "guarantorPhone"] },
];
const returnGroups = (service: "SD" | "AE") => RETURN_GROUPS
  .map((g) => ({ title: g.title, fields: g.keys.filter((k) => k in RETURNABLE_FIELDS && (!SERVICE_ONLY_FIELDS[k] || SERVICE_ONLY_FIELDS[k] === service)).map((k) => [k, RETURNABLE_FIELDS[k]] as [string, string]) }))
  .filter((g) => g.fields.length)
  .map((g) => (service === "AE" && g.title === "التواصل والضامن" ? { ...g, title: "التواصل" } : g));

const GIFT_FREE = "ما في مبلغ بيرجع: الإهداء يبقى متاحاً لصاحبه ليقدّم من جديد.";
const GIFT_REFUND = [{ value: "full", label: "الإهداء يرجع متاحاً لصاحبه" }, { value: "none", label: "الإهداء يُعتبر مستخدماً" }];

function Hidden({ id, op }: { id: string; op: string }) {
  return <><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /></>;
}

export default async function AdminRequest({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const r = await db.visaRequest.findUnique({
    where: { id },
    include: { events: { orderBy: { createdAt: "asc" } }, account: true, supplier: true, gift: true },
  });
  if (!r) notFound();
  const [nat, files, suppliers, ledger, visaEdits, priceEdits, extraFiles, owners] = await Promise.all([
    db.nationality.findUnique({ where: { code: r.nationality } }),
    db.storedFile.findMany({ where: { id: { in: REQUEST_FILE_KEYS.map((k) => r[k]).filter(Boolean) as string[] } }, select: { id: true, mime: true } }),
    db.account.findMany({ where: { kind: "SUPPLIER", active: true, services: { has: r.service } }, orderBy: { name: "asc" } }),
    db.ledgerEntry.findMany({ where: { requestId: r.id }, orderBy: { createdAt: "asc" }, include: { account: { select: { name: true } } } }),
    db.visaEdit.findMany({ where: { requestId: r.id }, orderBy: { createdAt: "asc" } }),
    db.priceEdit.findMany({ where: { requestId: r.id }, orderBy: { createdAt: "asc" } }),
    db.requestFile.findMany({ where: { requestId: r.id }, orderBy: { createdAt: "asc" } }),
    db.account.findMany({ where: { kind: { in: ["AGENCY", "PILGRIM"] }, active: true, id: { not: r.accountId } }, select: { id: true, name: true, kind: true }, orderBy: [{ kind: "asc" }, { name: "asc" }] }),
  ]);
  const mime = (fid?: string | null) => files.find((f) => f.id === fid)?.mime;
  const supplierPrices = await Promise.all(suppliers.map(async (s) => {
    for (const cur of ["SAR", "AED"]) { const p = await resolvePurchasePrice(s.id, r.nationality, cur, r.service); if (p !== null) return { ...s, price: `${p} ${cur}` as string | null }; }
    return { ...s, price: null as string | null };
  }));

  const atReview = r.status === "under_review" || r.status === "supplier_returned";
  const canReject = PRE_SUPPLIER.includes(r.status) && r.status !== "draft";
  const canCancel = !FINAL.includes(r.status) && !r.inUmrahSystem && r.status !== "draft";
  const editable = ["under_review", "supplier_returned", "returned", "awaiting_balance"].includes(r.status);
  const canIssue = ["under_review", "supplier_returned", "in_progress"].includes(r.status) && !r.cancelRequested;
  const canAssign = r.issuedByAdmin && (r.status === "approved" || r.status === "issued");
  const canPrice = !["draft", "cancelled", "rejected"].includes(r.status);
  const supplierChoices = [
    { value: "later", label: "حدّد الشركة لاحقاً" },
    { value: "none", label: "بدون شركة (أصدرتها زائرون)" },
    ...supplierPrices.map((s) => ({ value: s.id, label: `${s.name} — ${s.price ?? "لا يوجد سعر شراء"}` })),
  ];
  const profit = r.salePrice && r.purchasePrice ? Number(r.salePrice) - Number(r.purchasePrice) : null;

  return (
    <>
      <PageHead title={`طلب ${reqNo(r.number)}`} sub={<><span dir="ltr">{r.fullName} · {r.passportNo}</span> <span className="nk-svc-tag">{SERVICES[r.service].label}</span></>}>
        <PrintMenu id={r.id} visaFileId={r.visaFileId} visaMime={mime(r.visaFileId)} supplier={!!r.supplierId} admin />
        {r.status !== "draft" ? <SendMenu id={r.id} channels={activeChannels(await getIntegrations())} phone={r.account.phone || r.phone} email={r.account.notifyEmail || r.account.email || r.email} visa={r.status === "approved" && !!r.visaFileId} /> : null}
        <PrintButton />
        <Button href="/admin/review" variant="ghost">قائمة المراجعة</Button>
      </PageHead>
      <Flash sp={sp} />

      <div className="nk-proc">
      <div className="nk-proc-main">
      <section className="card stack">
        <div className="card-head">
          <StatusBadge audience="admin" status={r.status} supplierName={r.supplier?.name} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded && !r.giftId} />
          <span className="caption">العميل يرى: <strong>{statusLabel(r.status, "customer")}</strong></span>
        </div>
        <div className="kv-tiles">
          <div className="kv-tile"><span className="k">العميل</span><span className="v"><Link href={`/admin/accounts/${r.accountId}`}>{r.account.name}</Link></span><span className="s">{r.account.kind === "PILGRIM" ? "معتمر" : "وكيل"} · رفعه {r.createdByName}</span></div>
          <div className="kv-tile"><span className="k">سعر البيع</span><span className="v"><PriceTag price={r.salePrice} original={r.originalSalePrice} currency={r.currency} /></span><span className="s">{r.salePriceSource ?? "—"}{r.gift ? (r.refunded ? " · الإهداء متاح لصاحبه من جديد" : "") : <>{r.charged ? " · مخصوم من المحفظة" : ""}{r.refunded ? " · مُسترجَع" : ""}</>}</span></div>
          <div className="kv-tile"><span className="k">الشركة</span><span className="v">{r.supplier ? <Link href={`/admin/suppliers/${r.supplier.id}`}>{r.supplier.name}</Link> : r.supplierLater ? "تُحدَّد لاحقاً" : "—"}</span><span className="s">{r.purchasePrice ? <>شراء <PriceTag price={r.purchasePrice} original={r.originalPurchasePrice} currency={r.purchaseCurrency} />{r.purchaseSource ? <> · <span className={`nk-src nk-src-${r.purchaseSource === "supplier" ? "sup" : "adm"}`}>{priceSourceLabel(r.purchaseSource)}</span></> : null}</> : "بدون سعر شراء"}{r.issuedByAdmin ? " · أصدرتها الإدارة" : ""}</span></div>
          {profit !== null && r.currency === r.purchaseCurrency ? <div className="kv-tile is-accent"><span className="k">الربح</span><span className="v num">{money(profit, r.currency)}</span><span className="s">البيع − الشراء</span></div> : null}
          <div className="kv-tile"><span className="k">أُرسل</span><span className="v">{dateTime(r.submittedAt)}</span>{r.inUmrahSystem ? <span className="s">نظام العمرة: {dateTime(r.inUmrahAt)} · {r.inUmrahByName}</span> : null}</div>
          {r.visaNumber ? <div className="kv-tile"><span className="k">التأشيرة</span><span className="v num">{r.visaNumber}</span><span className="s">{r.visaApplicationNo ?? ""}{r.visaExpiresAt ? ` · حتى ${dateOnly(r.visaExpiresAt)}` : ""}</span></div> : null}
        </div>
        {r.gift && !giftNameOk(r.gift, r.fullName) && !FINAL.includes(r.status) ? (
          <Notice tone="warning" title="اسم الجواز يختلف عن اسم الإهداء">
            الإهداء <span className="num">{giftNo(r.gift.number)}</span> باسم <strong className="ltr">{r.gift.recipientName}</strong>، والجواز باسم <strong className="ltr">{r.fullName}</strong>. لو نفس الشخص والفرق في الكتابة اعتمد الاسم، ولو شخص آخر ارفض الطلب.
            {r.status !== "draft" ? <form action={requestAction} style={{ marginTop: 8 }}><Hidden id={r.id} op="gift_name" /><Submit size="sm" variant="secondary" confirm="تأكدت إنه نفس الشخص؟">نفس الشخص، اعتمد الاسم</Submit></form> : null}
          </Notice>
        ) : null}
        <ClientMark id={r.id} value={r.clientMark} action={clientMarkAdminAction} />
        <DocChecks r={r} compute={["draft", "under_review", "returned", "awaiting_balance"].includes(r.status)} />
        {r.reason ? <p className="caption">آخر سبب: <strong>{r.reason}</strong>{r.returnDeadline && r.status === "returned" ? <> · مهلة التعديل {dateTime(r.returnDeadline)}</> : null}</p> : null}
        {r.status === "supplier_returned" ? <Notice tone="warning" title="المورّد أرجع الطلب">{r.reason}. صلّح البيانات بنفسك وأعد التحويل، أو أرجعه للعميل (يُلغى سعر الشراء). العميل يراه «قيد الإجراء».</Notice> : null}
        {REOPENABLE.includes(r.status) ? (
          <Notice tone="info" title="فتح الطلب كمسودة">
            ينشئ مسودة جديدة باسم العميل بنفس البيانات والمرفقات، ويُبلَّغ العميل ليراجعها ويرسلها. هذا الطلب يبقى في السجل كما هو.
            <form action={reopenDraftAction} style={{ marginTop: 8 }}>
              <input type="hidden" name="id" value={r.id} />
              <Submit variant="primary" size="sm" confirm="تفتح مسودة جديدة بنفس بيانات هذا الطلب؟">افتح كمسودة</Submit>
            </form>
          </Notice>
        ) : null}
        {r.status === "draft" ? (
          <Notice tone="info" title="مسودة — ما أُرسلت بعد">
            {r.gift ? <>تقدر ترسلها بنفسك. مدفوعة بالإهداء {giftNo(r.gift.number)}، وما بيتخصم شي من رصيد {r.account.name}.</> : <>تقدر ترسلها بنفسك: يُثبَّت سعر {r.account.name} ويُخصم من رصيده (لو ما كفى، يبقى بانتظار الشحن).</>}
            <form action={adminSubmitDraftAction} className="row" style={{ marginTop: 8, gap: 8 }}>
              <input type="hidden" name="id" value={r.id} />
              <SearchSelect name="currency" defaultValue={r.currency ?? "SAR"} style={{ width: 130 }} ariaLabel="العملة" searchable={false} options={[{ value: "SAR", label: "ريال SAR" }, { value: "AED", label: "درهم AED" }]} />
              <Submit size="sm" confirm={r.giftId ? "ترسل الطلب؟" : `ترسل الطلب ويُخصم من رصيد ${r.account.name}؟`}>أرسل الطلب</Submit>
            </form>
          </Notice>
        ) : null}
        {r.cancelRequested ? <Notice tone="warning" title="العميل طلب الإلغاء">السبب: {r.cancelReason} · {dateTime(r.cancelRequestedAt)}{r.supplierId ? " — الطلب عند المورّد: تأكد منه قبل الاعتماد." : ""}</Notice> : null}
        {r.status === "rejected" && r.supplierId && !r.inUmrahSystem ? <Notice tone="info" title="رفض مورّد قبل نظام العمرة">لا يوجد استرجاع تلقائي. قرّر هل يستحق العميل تعويضاً (قسم «المالية»).</Notice> : null}
      </section>

      {/* ── القرار: تبويبات للإجراء الأساسي، والإجراءات النهائية تحت بنوافذ ── */}
      {atReview || r.cancelRequested || r.status === "issued" || canCancel || canIssue || canAssign ? (
        <section className="card nk-decide">
          <div className="card-head"><h2>القرار</h2></div>

          {r.cancelRequested ? (
            <div className="nk-decide-main">
              <p style={{ margin: 0, flex: "1 1 260px" }}>العميل طلب إلغاء الطلب — قرّر:</p>
              <ActionBar>
                <ActionDialog label="اعتمد الإلغاء" variant="danger" icon={<Ban size={16} aria-hidden />} title="اعتماد إلغاء الطلب">
                  <form action={requestAction} className="stack">
                    <Hidden id={r.id} op="cancel_approve" />
                    <Field label="الرد على العميل" name="response" textarea required />
                    {r.supplierId ? <Field label="الاسترجاع" name="refund" options={r.giftId ? GIFT_REFUND : [{ value: "full", label: "استرجاع كامل للعميل" }, { value: "none", label: "بدون استرجاع (حسب رد المورّد)" }]} defaultValue="full" /> : <p className="caption">{r.giftId ? GIFT_FREE : "قبل التحويل للمورّد: استرجاع كامل."}</p>}
                    <div><Submit variant="danger">اعتمد الإلغاء</Submit></div>
                  </form>
                </ActionDialog>
                <ActionDialog label="ارفض طلب الإلغاء" icon={<X size={16} aria-hidden />}>
                  <form action={requestAction} className="stack">
                    <Hidden id={r.id} op="cancel_decline" />
                    <Field label="سبب رفض الإلغاء" name="response" textarea required hint="يظهر للعميل." />
                    <div><Submit variant="secondary">ارفض طلب الإلغاء</Submit></div>
                  </form>
                </ActionDialog>
              </ActionBar>
            </div>
          ) : null}

          {(canIssue || atReview) && !r.cancelRequested ? (
            <DecisionTabs labels={[...(canIssue ? ["أصدر التأشيرة بنفسي"] : []), ...(atReview ? ["حوّل للمورّد", "أرجع للعميل للتعديل"] : [])]} initial={canIssue && atReview ? 1 : 0}>
              {canIssue ? (
                <form action={requestAction} className="stack">
                  <Hidden id={r.id} op="issue" />
                  <p className="caption">لو الشركة ما رفعتها. التأشيرة تصل العميل «مقبولة» مباشرة، ويُسجَّل أن الإدارة رفعتها.</p>
                  <VisaDrop name="visaFile" label="ملف التأشيرة" required hint="PDF أو صورة — نقرأ منها الرقم والتاريخين تلقائياً." />
                  <div className="grid g2">
                    <Field label="رقم التأشيرة" name="visaNumber" required ltr autoComplete="off" />
                    <Field label="رقم طلب التأشيرة (Application No.)" name="visaApplicationNo" required ltr autoComplete="off" />
                    <Field label="تاريخ الإصدار" name="visaIssuedAt" type="date" />
                    <Field label="صالحة حتى" name="visaExpiresAt" type="date" required />
                  </div>
                  <Field label="التأشيرة من أي شركة؟" name="supplierChoice" defaultValue={r.supplierId ?? "later"} search options={supplierChoices}
                    hint="تقدر تحدد الشركة الآن أو بعدين. الإسناد يخصم سعر الشراء من حسابها." />
                  <div className="nk-ret-foot"><Submit confirm="تصدر التأشيرة وترسلها للعميل؟ تأكد من الرقم والتواريخ.">أصدر التأشيرة</Submit></div>
                </form>
              ) : null}
              {atReview ? (
                <form action={requestAction} className="stack">
                  <Hidden id={r.id} op="forward" />
                  <Field label={r.status === "supplier_returned" ? "أعد التحويل إلى" : "حوّل إلى المورّد"} name="supplierId" defaultValue={r.supplierId}
                    search options={supplierPrices.map((s) => ({ value: s.id, label: `${s.name} — ${s.price ?? "لا يوجد سعر شراء"}${s.supplierLink !== "PORTAL" ? " (API لاحقاً)" : ""}` }))} required
                    hint="يُثبَّت سعر الشراء من هذه الشركة، والعميل يرى الطلب «قيد الإجراء»." />
                  <div className="nk-ret-foot"><Submit>حوّل للمورّد</Submit></div>
                </form>
              ) : null}
              {atReview ? (
                <ReturnForm action={requestAction} id={r.id} reasons={RETURN_REASONS} groups={returnGroups(r.service)} />
              ) : null}
            </DecisionTabs>
          ) : null}

          {r.status === "issued" ? (
            <form action={requestAction} className="nk-decide-main">
              <Hidden id={r.id} op="deliver" />
              <span style={{ flex: "1 1 260px" }}>التأشيرة صادرة. راجع الملف ثم سلّمها للعميل.</span>
              <Submit>سلّم للعميل</Submit>
            </form>
          ) : null}

          {canAssign ? (
            <form action={requestAction} className="nk-decide-main">
              <Hidden id={r.id} op="assign" />
              <Field label="التأشيرة من أي شركة؟" name="supplierChoice" defaultValue={r.supplierId ?? (r.supplierLater ? "later" : "none")} search options={supplierChoices}
                hint="الإسناد يخصم سعر الشراء من حساب الشركة، وتظهر لها التأشيرة للعلم." />
              <Submit variant="secondary">احفظ الإسناد</Submit>
            </form>
          ) : null}

          {canReject || (canCancel && !r.cancelRequested) ? (
            <div className="nk-final">
              <div>
                <strong>إجراءات نهائية</strong>
                <p className="caption">كلاهما يطلب سبباً يظهر للعميل، وتأكيداً قبل التنفيذ.</p>
              </div>
              <ActionBar>
                {canCancel && !r.cancelRequested ? (
                  <ActionDialog label="ألغِ الطلب" icon={<Ban size={16} aria-hidden />} tone="danger">
                    <form action={requestAction} className="stack">
                      <Hidden id={r.id} op="cancel" />
                      <Field label="سبب الإلغاء" name="reason" textarea required />
                      {PRE_SUPPLIER.includes(r.status) ? <p className="caption">{r.giftId ? GIFT_FREE : "قبل التحويل للمورّد: استرجاع كامل."}</p> : <Field label="الاسترجاع" name="refund" options={r.giftId ? GIFT_REFUND : [{ value: "full", label: "استرجاع كامل" }, { value: "none", label: "بدون استرجاع" }]} defaultValue="full" />}
                      <div><Submit variant="danger" confirm="تلغي الطلب؟">ألغِ</Submit></div>
                    </form>
                  </ActionDialog>
                ) : null}
                {canReject ? (
                  <ActionDialog label="ارفض الطلب" variant="danger" icon={<XCircle size={16} aria-hidden />} title={r.giftId ? "ارفض الطلب" : "ارفض الطلب (استرجاع كامل)"}>
                    <form action={requestAction} className="stack">
                      <Hidden id={r.id} op="reject" />
                      <Field label="سبب الرفض" name="reason" textarea required hint={r.giftId ? `يظهر للعميل. ${GIFT_FREE}` : "يظهر للعميل، والمبلغ يرجع لمحفظته كاملاً."} />
                      <div><Submit variant="danger" confirm={r.giftId ? "ترفض الطلب؟" : "ترفض الطلب ويرجع المبلغ كاملاً؟"}>ارفض</Submit></div>
                    </form>
                  </ActionDialog>
                ) : null}
              </ActionBar>
            </div>
          ) : null}
        </section>
      ) : null}

        <section className="card stack">
          <h2>بيانات المتقدم</h2>
          <div className="thumbs">
            <FileThumb id={r.photoFileId} label="الصورة الشخصية" mime={mime(r.photoFileId)} />
            {r.guarantorIdFileId ? <FileThumb id={r.guarantorIdFileId} label="هوية الضامن" mime={mime(r.guarantorIdFileId)} /> : null}
            {r.visaFileId ? <FileThumb id={r.visaFileId} label={`التأشيرة ${r.visaNumber ?? ""}`} mime={mime(r.visaFileId)} /> : null}
          </div>
          <div>
          {editable ? (
            <form action={editRequestAction} className="stack">
              <input type="hidden" name="id" value={r.id} />
              <div className="grid g2">
                <Field label="الاسم الكامل (كما في الجواز)" name="fullName" defaultValue={r.fullName} ltr flag={r.returnedFields.includes("fullName")} />
                <Field label="رقم الجواز" name="passportNo" defaultValue={r.passportNo} ltr />
                <Field label="تاريخ الميلاد" name="birthDate" type="date" parts defaultValue={isoDate(r.birthDate)} />
                <Field label="الجنس" name="gender" defaultValue={r.gender} options={[{ value: "M", label: "ذكر" }, { value: "F", label: "أنثى" }]} />
                <Field label="مكان الميلاد" name="birthPlace" defaultValue={r.birthPlace} />
                <Field label="جهة الإصدار" name="issuer" defaultValue={r.issuer} />
                <Field label="تاريخ إصدار الجواز" name="passportIssuedAt" type="date" parts defaultValue={isoDate(r.passportIssuedAt)} />
                <Field label="تاريخ انتهاء الجواز" name="passportExpiry" type="date" parts defaultValue={isoDate(r.passportExpiry)} />
                <Field label="المهنة" name="occupation" defaultValue={r.occupation} />
                <Field label="الحالة الاجتماعية" name="maritalStatus" defaultValue={r.maritalStatus} />
                <Field label="البريد" name="email" defaultValue={r.email} ltr />
                <Field label="الهاتف" name="phone" type="tel" defaultValue={r.phone} />
                <FileDrop name="passportFileId" kind="passport" label="استبدل صورة الجواز" compact />
                <FileDrop name="photoFileId" kind="photo" label="استبدل الصورة الشخصية" compact />
                {r.service === "AE" ? (
                  <>
                    <Field label="رقم الهوية الإماراتية" name="eidNo" defaultValue={r.eidNo ? fmtEid(r.eidNo) : null} ltr placeholder="784-XXXX-XXXXXXX-X" />
                    <Field label="انتهاء الهوية / الإقامة" name="eidExpiry" type="date" parts defaultValue={isoDate(r.eidExpiry)} />
                    <Field label="الإمارة" name="emirate" defaultValue={r.emirate} options={EMIRATES} placeholder="اختر الإمارة" />
                    {AE_FILES.map((f) => <FileDrop key={f.key} name={f.key} kind="doc" label={r[f.key] ? `استبدل ${f.label}` : f.label} compact />)}
                  </>
                ) : (
                  <>
                    <Field label="رقم هوية/إقامة الضامن" name="guarantorIdNo" defaultValue={r.guarantorIdNo} ltr />
                    <Field label="جوال الضامن (المربوط بالإقامة)" name="guarantorPhone" defaultValue={r.guarantorPhone} ltr placeholder="05XXXXXXXX" />
                    <FileDrop name="guarantorIdFileId" kind="doc" label={r.guarantorIdFileId ? "استبدل هوية الضامن" : "صورة هوية الضامن"} compact />
                  </>
                )}
              </div>
              <p className="caption">الجنسية: {nat?.nameAr ?? r.nationality} (لا تتغير بعد الإرسال لأنها تحدد السعر).</p>
              <div><Submit variant="secondary">احفظ التعديلات</Submit></div>
            </form>
          ) : (
            <dl className="dl">
              <dt>الاسم الكامل</dt><dd dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</dd>
              <dt>رقم الجواز</dt><dd className="num" style={{ textAlign: "right" }}>{r.passportNo}</dd>
              <dt>الجنسية</dt><dd>{nat?.nameAr ?? r.nationality}</dd>
              <dt>تاريخ الميلاد</dt><dd>{dateOnly(r.birthDate)}</dd>
              <dt>الجنس</dt><dd>{r.gender === "M" ? "ذكر" : r.gender === "F" ? "أنثى" : "—"}</dd>
              <dt>مكان الميلاد</dt><dd>{r.birthPlace}</dd>
              <dt>إصدار / انتهاء الجواز</dt><dd>{dateOnly(r.passportIssuedAt)} — {dateOnly(r.passportExpiry)}</dd>
              <dt>جهة الإصدار</dt><dd>{r.issuer}</dd>
              <dt>المهنة</dt><dd>{r.occupation}</dd>
              <dt>الحالة الاجتماعية</dt><dd>{r.maritalStatus}</dd>
              <dt>البريد / الهاتف</dt><dd dir="ltr" style={{ textAlign: "right" }}>{r.email} · {r.phone}</dd>
              {r.service === "SD" ? <><dt>هوية الضامن</dt><dd className="num" style={{ textAlign: "right" }}>{r.guarantorIdNo ?? "—"}</dd>
              <dt>جوال الضامن (نفاذ)</dt><dd className="num" style={{ textAlign: "right" }}>{r.guarantorPhone ?? "—"}</dd></> : null}
              {r.visaNumber ? <><dt>رقم التأشيرة</dt><dd className="num">{r.visaNumber}</dd><dt>رقم طلب التأشيرة</dt><dd className="num">{r.visaApplicationNo ?? "—"}</dd><dt>إصدار / انتهاء التأشيرة</dt><dd>{dateOnly(r.visaIssuedAt)} — {dateOnly(r.visaExpiresAt)}</dd></> : null}
            </dl>
          )}
          </div>
          {r.service === "AE" ? <><h3>الإقامة الإماراتية</h3><AeDetails r={r} mime={mime} /></> : null}
          <p className="caption">الإقرار: {r.eligAck ? `لم يُرحَّل: ${r.eligDeported === false ? "نعم" : "لا"} · لا تأشيرة سارية: ${r.eligActiveVisa === false ? "نعم" : "لا"} — ${r.eligByName}${r.eligAgencyName ? ` (${r.eligAgencyName})` : ""} · ${dateTime(r.eligAt)}` : "—"}</p>
          {r.visaFileId && (r.status === "issued" || r.status === "approved") ? <VisaEditForm r={r} action={editVisaAction} hidden={{ id: r.id }} /> : null}
          <VisaHistory edits={visaEdits} />
        </section>

      </div>
        <aside className="nk-proc-side">
          <section className="card nk-sum">
            <div className="nk-sum-head">
              {r.photoFileId ? <img src={`/api/files/${r.photoFileId}`} alt="الصورة الشخصية" className="nk-sum-photo" /> : <div className="nk-sum-photo is-empty">الصورة الشخصية</div>}
              <div>
                <div className="nk-sum-name" dir="ltr">{r.fullName}</div>
                <div className="caption"><Link href={`/admin/accounts/${r.accountId}`}>{r.account.name}</Link> · {r.account.kind === "PILGRIM" ? "عميل مباشر" : "وكالة"}</div>
              </div>
            </div>
            <dl className="nk-sum-dl">
              <dt>رقم الجواز</dt><dd className="num" dir="ltr">{r.passportNo}</dd>
              <dt>الجنسية</dt><dd>{nat?.nameAr ?? r.nationality}</dd>
              <dt>انتهاء الجواز</dt><dd className="num" dir="ltr">{isoDate(r.passportExpiry) || "—"}</dd>
              <dt>تاريخ التقديم</dt><dd className="num" dir="ltr">{isoDate(r.submittedAt) || "—"}</dd>
              <dt>المبلغ</dt><dd className="num" dir="ltr">{r.salePrice ? money(r.salePrice, r.currency) : "—"}</dd>
            </dl>
          </section>
          <div className="nk-sum-passport">
            {r.passportFileId ? <ImageViewer src={`/api/files/${r.passportFileId}`} mime={mime(r.passportFileId)} alt="صورة صفحة الجواز" /> : <div className="nk-viewer is-empty"><p>لا توجد صورة جواز.</p></div>}
          </div>
        </aside>
      </div>

      <div className="nk-proc-more">
        <section className="card stack">
          <h2>المالية</h2>
        <ActionBar>
          {canPrice ? (
            <ActionDialog label="عدّل السعر" icon={<Pencil size={16} aria-hidden />} title="تعديل السعر يدوياً"
              desc="لو السعر الجديد أقل من الأصلي، يظهر للعميل «مخصوم … من السعر الأصلي». كل تعديل يُسجَّل بسببه.">
              {r.salePrice && !r.giftId ? (
                <form action={requestAction} className="stack">
                  <Hidden id={r.id} op="sale_price" />
                  <Field label={`سعر البيع للعميل (${r.currency})`} name="amount" type="number" step="0.01" min="0" defaultValue={String(r.salePrice)} required
                    hint={r.charged && !r.refunded ? "الفرق يرجع لمحفظة العميل أو يُخصم منها." : "المبلغ لم يُخصم بعد — يُخصم بالسعر الجديد."} />
                  <Field label="السبب" name="reason" required />
                  <div><Submit variant="secondary" confirm="تعدّل سعر البيع؟">احفظ سعر البيع</Submit></div>
                </form>
              ) : null}
              {r.purchasePrice ? (
                <form action={requestAction} className="stack">
                  <Hidden id={r.id} op="purchase_price" />
                  <Field label={`سعر الشراء من ${r.supplier?.name ?? "الشركة"} (${r.purchaseCurrency})`} name="amount" type="number" step="0.01" min="0" defaultValue={String(r.purchasePrice)} required hint="الفرق يُسوّى في حساب الشركة. لا يظهر للعميل." />
                  <Field label="السبب" name="reason" required />
                  <div><Submit variant="secondary" confirm="تعدّل سعر الشراء؟">احفظ سعر الشراء</Submit></div>
                </form>
              ) : null}
              {!r.salePrice && !r.purchasePrice ? <p className="caption">لا يوجد سعر بعد.</p> : null}
            </ActionDialog>
          ) : null}
          <ActionDialog label="تعويض للعميل" icon={<HandCoins size={16} aria-hidden />} title="تعويض يدوي للعميل">
            <form action={requestAction} className="stack">
              <Hidden id={r.id} op="compensate" />
              <div className="grid g2">
                <Field label="المبلغ" name="amount" type="number" step="0.01" min="0" required />
                <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue={r.currency ?? "SAR"} />
              </div>
              <Field label="السبب" name="reason" textarea required hint="قرار تجاري — يظهر في كشف حساب العميل." />
              <div><Submit variant="secondary" confirm="تضيف التعويض لمحفظة العميل؟">أضف التعويض</Submit></div>
            </form>
          </ActionDialog>
          {r.status !== "cancelled" && r.status !== "rejected" && !r.giftId ? (
            <ActionDialog label="انقل لحساب آخر" icon={<ArrowLeftRight size={16} aria-hidden />} title="انقل الطلب لوكالة أخرى">
              <form action={transferRequestAction} className="stack">
                <input type="hidden" name="id" value={r.id} />
                <SearchSelect id="transfer-to" name="toAccountId" required placeholder="ابحث باسم الوكالة أو المعتمر"
                  options={owners.map((a) => ({ value: a.id, label: `${a.name} — ${a.kind === "AGENCY" ? "وكالة" : "معتمر"}` }))} />
                <p className="caption">{r.charged && !r.refunded ? `المبلغ (${money(r.salePrice, r.currency)}) يرجع لـ ${r.account.name}، ويُخصم من الحساب الجديد بسعره — لازم رصيده يكفي.` : "الطلب ما اتخصم مبلغه بعد: ينتقل بدون حركة مالية ويتسعّر للحساب الجديد."} الملفات تنتقل معه، والحسابين يوصلهم إشعار.</p>
                <div><Submit variant="secondary" confirm="تنقل الطلب للحساب الجديد؟">انقل الطلب</Submit></div>
              </form>
            </ActionDialog>
          ) : null}
        </ActionBar>
        <PriceHistory edits={priceEdits} />
          </section>
        <section className="card stack">
          <h2>السجل الكامل</h2>
          <ul className="timeline">{r.events.map((e) => (
            <li key={e.id}><div>
              <div style={{ fontWeight: 600 }}>{ACTIONS[e.action] ?? (e.to ? statusLabel(e.to, "admin") : e.action)}{e.internal ? <span className="chip" style={{ marginInlineStart: 6 }}>داخلي</span> : null}</div>
              {e.reason ? <div className="caption">{e.reason}</div> : null}
              <div className="t">{e.actorName} · {dateTime(e.createdAt)}</div>
            </div></li>))}
          </ul>
          {ledger.length ? (
            <>
              <h3>الحركات المالية</h3>
              <ul className="timeline">{ledger.map((l) => (
                <li key={l.id}><div>
                  <div className="num" style={{ fontWeight: 600, color: Number(l.amount) < 0 ? "var(--danger)" : "var(--success)" }}>{Number(l.amount) > 0 ? "+" : ""}{money(l.amount, l.currency)}</div>
                  <div className="caption">{l.account.name} · {l.type} · {l.note}</div>
                  <div className="t">{dateTime(l.createdAt)}</div>
                </div></li>))}
              </ul>
            </>
          ) : null}
        </section>
      </div>

      <ExtraFiles id={r.id} rows={extraFiles} action={extraFileAdminAction} who="admin" open={r.status !== "cancelled"} />
    </>
  );
}
