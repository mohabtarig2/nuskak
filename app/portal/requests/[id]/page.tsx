import Link from "next/link";
import { AE_FILES, fmtEid, SERVICES } from "@/lib/services";
import { notFound } from "next/navigation";
import { can, requireCustomer } from "@/lib/auth";
import { audienceOf } from "@/lib/ferry-store";
import { Upsell } from "@/components/upsell";
import { db } from "@/lib/db";
import { dateOnly, dateTime, money, reqNo } from "@/lib/format";
import { customerEvents, FINAL, REOPENABLE, RETURNABLE_FIELDS } from "@/lib/requests";
import { resolveSalePrice } from "@/lib/pricing";
import { PageHead } from "@/components/shell";
import { Button, Field, FileThumb, Flash, Notice, StatusBadge } from "@/components/ui";
import { PrintButton, Submit } from "@/components/client";
import { RequestForm } from "@/components/request-form";
import { PriceTag } from "@/components/price";
import { getSettings } from "@/lib/settings";
import { PrintMenu } from "@/components/print";
import { SendMenu } from "@/components/send-menu";
import { WatchBell } from "@/components/watch-bell";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { DocChecks } from "@/components/doc-checks";
import { ClientMark } from "@/components/client-mark";
import { clientMarkAction, extraFileAction, reopenDraftAction, requestCancelAction, updateRequestAction } from "@/app/actions/portal";
import { ExtraFiles } from "@/components/extra-files";
import { ActionBar, ActionDialog } from "@/components/action-dialog";
import { Ban } from "lucide-react";
import { statusLabel } from "@/components/ui";

const ACTIONS: Record<string, string> = {
  submitted: "أُرسل الطلب", charged: "اكتمل الرصيد وخُصم المبلغ", forwarded: "قيد الإجراء", returned: "أُرجع للتعديل", resubmitted: "أُعيد الإرسال",
  in_umrah: "قُدِّم رسمياً", issued: "صدرت التأشيرة", visa_edited: "حُدّثت بيانات التأشيرة", delivered: "سُلّمت التأشيرة", rejected: "رُفض الطلب", cancelled: "أُلغي الطلب",
  cancel_requested: "طُلب الإلغاء", cancel_declined: "رُفض طلب الإلغاء", reopened: "فُتح كمسودة جديدة", reopened_from: "مسودة منسوخة من طلب سابق", file_requested: "طُلب ملف إضافي", file_added: "أُضيف ملف",
};

export default async function RequestDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireCustomer("track");
  const st = await getSettings();
  const r = await db.visaRequest.findFirst({
    where: { id, accountId: u.account.id, ...(can(u, "all_requests") ? {} : { createdById: u.id }) },
    include: { events: { orderBy: { createdAt: "asc" } }, extraFiles: { orderBy: { createdAt: "asc" } }, gift: { select: { recipientName: true } } },
  });
  if (!r) notFound();
  const nat = await db.nationality.findMany();
  const natName = nat.find((n) => n.code === r.nationality)?.nameAr ?? r.nationality;
  const editable = (r.status === "draft" || r.status === "returned") && can(u, "submit");
  const canCancel = !FINAL.includes(r.status) && !r.inUmrahSystem && !r.cancelRequested;
  const visa = r.status === "approved" && r.visaFileId;
  const visaMime = visa ? (await db.storedFile.findUnique({ where: { id: r.visaFileId! }, select: { mime: true } }))?.mime : undefined;
  const events = customerEvents(r.events);
  const channels = activeChannels(await getIntegrations());
  const watching = !!(await db.watchedPassport.findUnique({ where: { accountId_passportNo: { accountId: u.account.id, passportNo: r.passportNo } } }));

  let prices: { currency: string; amount: number | null }[] | null = null;
  if (r.status === "draft" && !r.giftId) {
    prices = (await Promise.all(["SAR", "AED"].map(async (c) => ({ currency: c, amount: (await resolveSalePrice(u.account, r.nationality, c))?.amount ?? null })))).filter((p) => p.amount !== null);
    if (!can(u, "wallet")) prices = prices.map((p) => ({ ...p, amount: null }));
  }

  return (
    <>
      <PageHead title={`طلب ${reqNo(r.number)}`} sub={<span dir="ltr">{r.fullName} · {r.passportNo}</span>}>
        <WatchBell passportNo={r.passportNo} on={watching} back={`/portal/requests/${r.id}`} />
        {r.status !== "draft" ? <SendMenu id={r.id} channels={channels} phone={u.account.phone} email={r.email} visa={!!visa && can(u, "visas")} lockPhone /> : null}
        <Button href="/portal/requests" variant="ghost">كل الطلبات</Button>
      </PageHead>
      <Flash sp={sp} />
      <section className="card"><ClientMark id={r.id} value={r.clientMark} action={clientMarkAction} /></section>

      <section className="card">
        <div className="card-head">
          <StatusBadge status={r.status} reason={["returned", "rejected", "cancelled"].includes(r.status) ? r.reason : null} cancelRequested={r.cancelRequested} inUmrahSystem={r.inUmrahSystem} refunded={r.refunded && !r.giftId} />
          {r.giftId ? <span className="chip">مدفوع بإهداء</span> : can(u, "wallet") && r.salePrice ? <span className="row" style={{ gap: 8 }}><PriceTag price={r.salePrice} original={r.originalSalePrice} currency={r.currency} /><PrintMenu id={r.id} party={st.customerInvoiceOn ? "customer" : undefined} agency={u.account.kind === "AGENCY" && st.agencyInvoiceOn} small /></span> : null}
        </div>
        {r.status === "returned" ? (
          <Notice tone="warning" title="الطلب مُرجع للتعديل">
            {r.reason}. صلّح الحقول المعلّمة فقط ثم اضغط «أعد الإرسال».{r.returnDeadline ? <> آخر موعد: <strong>{dateTime(r.returnDeadline)}</strong>، بعده يُلغى الطلب تلقائياً{r.giftId ? "، والإهداء يبقى متاحاً لتقدّم به من جديد" : " ويرجع المبلغ كاملاً"}.</> : null}
            <div style={{ marginTop: 6 }}>{r.returnedFields.map((f) => <span key={f} className="chip" style={{ marginInlineEnd: 6 }}>{RETURNABLE_FIELDS[f]}</span>)}</div>
          </Notice>
        ) : null}
        {editable ? <DocChecks r={r} compute /> : null}
        {r.status === "awaiting_balance" ? <Notice tone="warning" title="بانتظار شحن الرصيد">رصيدك بـ {r.currency} لا يكفي لسعر الطلب ({money(r.salePrice, r.currency)}). <Link href={`/portal/topup?currency=${r.currency}`}>اشحن الرصيد</Link> والطلب يكمل تلقائياً بعد الاعتماد.</Notice> : null}
        {r.inUmrahSystem && r.status !== "approved" && r.status !== "rejected" ? <Notice tone="info" title="طلبك قُدِّم رسمياً">دخل الطلب نظام العمرة. من الآن لا يمكن إلغاؤه{r.giftId ? "" : "، وإذا رُفض لا يُسترجع المبلغ"}.</Notice> : null}
        {REOPENABLE.includes(r.status) && can(u, "submit") ? (
          <Notice tone="info" title="تبغى تقدّم الطلب من جديد؟">
            افتحه كمسودة جديدة بنفس البيانات والمرفقات بدل ما تعبّيها من الأول. الطلب الحالي يبقى في السجل كما هو.
            <form action={reopenDraftAction} style={{ marginTop: 8 }}>
              <input type="hidden" name="id" value={r.id} />
              <Submit variant="primary" size="sm" confirm="تفتح مسودة جديدة بنفس بيانات هذا الطلب؟">افتح كمسودة</Submit>
            </form>
          </Notice>
        ) : null}
        {r.cancelRequested ? <Notice tone="warning" title="طلب الإلغاء بانتظار قرار زائرون">السبب: {r.cancelReason}</Notice> : null}
        {r.cancelResponse && !r.cancelRequested ? <Notice tone="info" title="رد زائرون على طلب الإلغاء">{r.cancelResponse}</Notice> : null}
        {r.status === "approved" ? (
          visa && can(u, "visas") ? (
            <Notice tone="success" title="التأشيرة صادرة">
              <div className="stack" style={{ marginTop: 8 }}>
                <dl className="dl"><dt>رقم التأشيرة</dt><dd className="num">{r.visaNumber}</dd>{r.visaApplicationNo ? <><dt>رقم طلب التأشيرة</dt><dd className="num">{r.visaApplicationNo}</dd></> : null}<dt>تاريخ الإصدار</dt><dd>{dateOnly(r.visaIssuedAt)}</dd><dt>صالحة حتى</dt><dd>{dateOnly(r.visaExpiresAt)}</dd></dl>
                <div className="row">
                  <a className="nk-btn nk-btn-primary nk-btn-sm" href={`/api/files/${r.visaFileId}`} target="_blank" rel="noreferrer">اعرض التأشيرة واطبعها</a>
                  <a className="nk-btn nk-btn-secondary nk-btn-sm" href={`/api/files/${r.visaFileId}?download=1`}>نزّلها {visaMime === "application/pdf" ? "PDF" : ""}</a>
                </div>
              </div>
            </Notice>
          ) : <Notice tone="success" title="التأشيرة مقبولة">ملف التأشيرة يظهر لمن عنده صلاحية «رؤية التأشيرات وتنزيلها».</Notice>
        ) : null}
      </section>

      {editable ? (
        <RequestForm action={updateRequestAction} r={r} mode={r.status === "returned" ? "returned" : "draft"} nationalities={r.giftId ? nat.filter((n) => n.code === "SD") : nat} prices={prices} gift={r.gift}
          agencyName={u.account.kind === "AGENCY" ? u.account.name : null}
          contact={(u.account.phone ?? u.phone) ? { email: u.account.email ?? u.email, phone: u.account.phone ?? u.phone } : null} />
      ) : (
        <div className="cols">
          <section className="card wide">
            <div className="card-head"><h2>بيانات المتقدم</h2><PrintButton /></div>
            <dl className="dl">
              <dt>الاسم الكامل</dt><dd dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</dd>
              <dt>رقم الجواز</dt><dd className="num" style={{ textAlign: "right" }}>{r.passportNo}</dd>
              <dt>الجنسية</dt><dd>{natName}</dd>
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
              {r.guarantorIdNo ? <><dt>هوية الضامن</dt><dd className="num" style={{ textAlign: "right" }}>{r.guarantorIdNo}</dd></> : null}
              {r.guarantorPhone ? <><dt>جوال الضامن</dt><dd className="num" style={{ textAlign: "right" }}>{r.guarantorPhone}</dd></> : null}
              {r.service === "AE" ? <><dt>الخدمة</dt><dd>{SERVICES.AE.label}</dd><dt>الهوية الإماراتية</dt><dd className="num" dir="ltr" style={{ textAlign: "right" }}>{r.eidNo ? fmtEid(r.eidNo) : "—"}</dd><dt>انتهاء الإقامة</dt><dd>{r.eidExpiry ? dateOnly(r.eidExpiry) : "—"}</dd>{r.emirate ? <><dt>الإمارة</dt><dd>{r.emirate}</dd></> : null}</> : null}
              <dt>الإقرار</dt><dd>{r.eligAck ? `${r.eligByName}${r.eligAgencyName ? ` — ${r.eligAgencyName}` : ""} · ${dateTime(r.eligAt)}` : "—"}</dd>
            </dl>
            <div className="thumbs"><FileThumb id={r.passportFileId} label="الجواز" /><FileThumb id={r.photoFileId} label="الصورة الشخصية" />{r.guarantorIdFileId ? <FileThumb id={r.guarantorIdFileId} label="هوية الضامن" /> : null}{AE_FILES.filter((f) => r[f.key]).map((f) => <FileThumb key={f.key} id={r[f.key]} label={f.label} />)}</div>
          </section>
          <section className="card narrow">
            <h2>سجل الطلب</h2>
            <ul className="timeline">{events.map((e) => (
              <li key={e.id}><div>
                <div style={{ fontWeight: 600 }}>{ACTIONS[e.action] ?? (e.to ? statusLabel(e.to, "customer") : e.action)}</div>
                {e.reason ? <div className="caption">{e.reason}</div> : null}
                <div className="t">{e.actorName} · {dateTime(e.createdAt)}</div>
              </div></li>))}
            </ul>
          </section>
        </div>
      )}

      {r.status !== "draft" && (r.extraFiles.length || r.status !== "cancelled") ? <ExtraFiles id={r.id} rows={r.extraFiles} action={extraFileAction} who="customer" open={r.status !== "cancelled"} /> : null}

      {!["draft", "cancelled", "rejected"].includes(r.status) ? <Upsell after="visa" aud={audienceOf(u)} /> : null}

      {canCancel && can(u, "track") ? (
        <ActionBar>
          <ActionDialog variant="danger" label={r.status === "draft" ? "احذف المسودة" : "اطلب إلغاء الطلب"} icon={<Ban size={16} aria-hidden />}>
            <form action={requestCancelAction} className="stack">
              <input type="hidden" name="id" value={r.id} />
              {r.status !== "draft" ? <Field label="سبب الإلغاء" name="reason" textarea required /> : <input type="hidden" name="reason" value="حذف مسودة" />}
              <p className="caption">{r.status === "draft" ? "المسودة تُحذف نهائياً." : r.giftId ? "لو أُلغي الطلب قبل تقديمه، يبقى الإهداء متاحاً لتقدّم به من جديد. بعد الدخول في نظام العمرة لا يمكن الإلغاء." : "قبل التحويل للمورّد يرجع المبلغ كاملاً لمحفظتك بعد اعتماد الإدارة. بعد الدخول في نظام العمرة لا يمكن الإلغاء."}</p>
              <div><Submit variant="danger" confirm={r.status === "draft" ? "تحذف المسودة نهائياً؟" : undefined}>{r.status === "draft" ? "احذف المسودة" : "أرسل طلب الإلغاء"}</Submit></div>
            </form>
          </ActionDialog>
        </ActionBar>
      ) : null}
    </>
  );
}
