import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { can, currentUser } from "@/lib/auth";
import { dateOnly, money, reqNo } from "@/lib/format";
import { BrandHeader, PrintSheetStyle, PrintNow } from "@/components/print-sheet";
import { inkOn, invoiceCfgOf, withMargin } from "@/lib/agency-invoice";
import { getSettings } from "@/lib/settings";

/** فاتورة الوكيل: عنوان الصفحة (يظهر في رأس الطباعة واسم ملف PDF) باسم شركته، بدون زائرون */
export async function generateMetadata({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (sp.party !== "agency") return { title: "فاتورة" };
  const r = await db.visaRequest.findUnique({ where: { id }, select: { number: true, account: { select: { name: true, phone: true, email: true, invoiceCfg: true } } } });
  return { title: { absolute: r ? `فاتورة INV-${r.number} — ${invoiceCfgOf(r.account).name}` : "فاتورة" } };
}

/**
 * فاتورة طلب، بشعار زائرون. party=customer: من زائرون للعميل بسعر البيع.
 * party=supplier: من الشركة لزائرون بسعر الشراء. الإدارة ترى الاثنتين، وكل طرف فاتورته فقط.
 */
export default async function Invoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await currentUser();
  if (!u) redirect("/login");
  const r = await db.visaRequest.findUnique({ where: { id }, include: { account: true, supplier: true } });
  if (!r) notFound();
  const st = await getSettings();
  if (sp.party === "agency") return <AgencyInvoice r={r} canSee={u.role === "ADMIN" || (st.agencyInvoiceOn && u.account?.id === r.accountId && r.account.kind === "AGENCY" && can(u, "track"))} />;
  const party = sp.party === "supplier" ? "supplier" : "customer";
  // فاتورة زائرون للعميل مقفولة من الإعدادات: الإدارة بس تشوفها
  if (party === "customer" && !st.customerInvoiceOn && u.role !== "ADMIN") notFound();
  const admin = u.role === "ADMIN";
  const ok = admin || (party === "customer" ? u.account?.id === r.accountId && u.account.kind !== "SUPPLIER" && can(u, "wallet") : u.account?.kind === "SUPPLIER" && u.account.id === r.supplierId);
  if (!ok) notFound();
  // سعر الهدية لا يظهر لمن استلمها
  if (!admin && party === "customer" && r.giftId) notFound();

  const sale = party === "customer";
  const price = sale ? r.salePrice : r.purchasePrice;
  const original = sale ? r.originalSalePrice : r.originalPurchasePrice;
  const cur = sale ? r.currency : r.purchaseCurrency;
  if (price === null || !cur) notFound();
  const base = Number(original ?? price);
  const off = Math.max(0, base - Number(price));
  const extra = Math.max(0, Number(price) - base);
  const nat = await db.nationality.findUnique({ where: { code: r.nationality }, select: { nameAr: true } });
  const to = sale ? r.account : r.supplier;
  const paid = sale ? (r.refunded ? "مُسترجَع للمحفظة" : r.charged ? "مدفوع من المحفظة" : "غير مدفوع بعد") : null;

  return (
    <main className="sheet">
      <PrintSheetStyle />
      <PrintNow />
      <BrandHeader title={sale ? "فاتورة" : "فاتورة شراء"} sub={<><span className="num">{sale ? "INV" : "PUR"}-{r.number}</span> · {dateOnly(sale ? r.submittedAt ?? r.createdAt : r.forwardedAt ?? r.updatedAt)}</>} />

      <section className="sheet-parties">
        <div><div className="k">{sale ? "من" : "من الشركة"}</div><div className="v">{sale ? "زائرون" : to?.name ?? "—"}</div></div>
        <div><div className="k">{sale ? "إلى" : "إلى"}</div><div className="v">{sale ? to?.name : "زائرون"}</div>
          {sale && to ? <div className="caption">{to.kind === "PILGRIM" ? "معتمر" : "وكيل"}{to.phone ? <> · <span dir="ltr">{to.phone}</span></> : null}{to.email ? <> · <span dir="ltr">{to.email}</span></> : null}</div> : null}</div>
        <div><div className="k">رقم الطلب</div><div className="v num">{reqNo(r.number)}</div></div>
      </section>

      <table className="sheet-tbl">
        <thead><tr><th>البيان</th><th>المتقدم</th><th>رقم الجواز</th><th>رقم التأشيرة</th><th className="n">المبلغ</th></tr></thead>
        <tbody>
          <tr>
            <td>تأشيرة عمرة إلكترونية — {nat?.nameAr ?? r.nationality}</td>
            <td dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</td>
            <td className="num">{r.passportNo}</td>
            <td className="num">{r.visaNumber ?? "—"}{r.visaApplicationNo ? <div className="caption">{r.visaApplicationNo}</div> : null}</td>
            <td className="n num">{money(base, cur)}</td>
          </tr>
        </tbody>
        <tfoot>
          {off > 0 ? <tr><td colSpan={4}>خصم من السعر الأصلي</td><td className="n num">−{money(off, cur)}</td></tr> : null}
          {extra > 0 ? <tr><td colSpan={4}>تعديل على السعر</td><td className="n num">+{money(extra, cur)}</td></tr> : null}
          <tr className="total"><td colSpan={4}>الإجمالي</td><td className="n num">{money(price, cur)}</td></tr>
        </tfoot>
      </table>

      <dl className="sheet-meta">
        {paid ? <><dt>حالة الدفع</dt><dd>{paid}</dd></> : null}
        {r.visaExpiresAt ? <><dt>صلاحية التأشيرة</dt><dd>{dateOnly(r.visaIssuedAt)} — {dateOnly(r.visaExpiresAt)}</dd></> : null}
      </dl>
      <footer className="sheet-foot">زائرون — تأشيرات العمرة الإلكترونية · zairoon.com<br />زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</footer>
    </main>
  );
}

type Req = NonNullable<Awaited<ReturnType<typeof loadReq>>>;
const loadReq = (id: string) => db.visaRequest.findUnique({ where: { id }, include: { account: true, supplier: true } });

/** فاتورة الوكيل لعميله: باسم شركة الوكيل وشعاره، والسعر بعد هامشه — بدون أي ذكر لزائرون */
async function AgencyInvoice({ r, canSee }: { r: Req; canSee: boolean }) {
  if (!canSee || r.salePrice === null || !r.currency) notFound();
  const c = invoiceCfgOf(r.account);
  const total = withMargin(Number(r.salePrice), c);
  const nat = await db.nationality.findUnique({ where: { code: r.nationality }, select: { nameAr: true } });
  const logo = r.account.logoFileId ? `/api/files/${r.account.logoFileId}` : null;
  const contact = [c.phone && <span key="p" dir="ltr">{c.phone}</span>, c.email && <span key="e" dir="ltr">{c.email}</span>, c.address].filter(Boolean);
  return (
    <main className="sheet sheet-agency">
      <PrintSheetStyle bare />
      {/* لون الوكيل بدل لون زائرون */}
      <style>{`.sheet-agency .sheet-head { border-bottom-color: ${c.color}; } .sheet-agency .sheet-name { color: ${c.color}; } .sheet-agency .sheet-tbl th { background: ${c.color}; color: ${inkOn(c.color)}; } .sheet-agency .sheet-tbl tfoot .total td { border-top-color: ${c.color}; color: ${c.color}; } .sheet-agency .sheet-tbl tbody tr:nth-child(even) td { background: ${c.color}0D; }`}</style>
      <PrintNow />
      <header className="sheet-head">
        <div className="sheet-brand">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="" style={{ width: 56, height: 56, objectFit: "contain", borderRadius: 10 }} /> : null}
          <div><div className="sheet-name">{c.name}</div>{contact.length ? <div className="caption">{contact.map((x, i) => <span key={i}>{i ? " · " : ""}{x}</span>)}</div> : null}</div>
        </div>
        <div className="sheet-title"><h1>فاتورة</h1><div className="caption"><span className="num">INV-{r.number}</span> · {dateOnly(r.submittedAt ?? r.createdAt)}</div></div>
      </header>

      <section className="sheet-parties">
        <div><div className="k">من</div><div className="v">{c.name}</div>{c.taxNo ? <div className="caption">الرقم الضريبي / السجل: <span className="num">{c.taxNo}</span></div> : null}</div>
        <div><div className="k">إلى</div><div className="v" dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</div>{r.phone ? <div className="caption" dir="ltr" style={{ textAlign: "right" }}>{r.phone}</div> : null}</div>
        <div><div className="k">التاريخ</div><div className="v num" dir="ltr" style={{ textAlign: "right" }}>{dateOnly(r.submittedAt ?? r.createdAt).replace(/[\u200e\u200f]/g, "")}</div></div>
      </section>

      <table className="sheet-tbl">
        <thead><tr><th>البيان</th><th>المتقدم</th><th>رقم الجواز</th><th>رقم التأشيرة</th><th className="n">المبلغ</th></tr></thead>
        <tbody>
          <tr>
            <td>تأشيرة عمرة إلكترونية — {nat?.nameAr ?? r.nationality}</td>
            <td dir="ltr" style={{ textAlign: "right" }}>{r.fullName}</td>
            <td className="num">{r.passportNo}</td>
            <td className="num">{r.visaNumber ?? "—"}{r.visaApplicationNo ? <div className="caption">{r.visaApplicationNo}</div> : null}</td>
            <td className="n num">{money(total, r.currency)}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr className="total"><td colSpan={4}>الإجمالي</td><td className="n num">{money(total, r.currency)}</td></tr>
        </tfoot>
      </table>

      {r.visaExpiresAt ? <dl className="sheet-meta"><dt>صلاحية التأشيرة</dt><dd>{dateOnly(r.visaIssuedAt)} — {dateOnly(r.visaExpiresAt)}</dd></dl> : null}
      <footer className="sheet-foot">{c.note ? <>{c.note}<br /></> : null}{c.name}{contact.length ? <> · {contact.map((x, i) => <span key={i}>{i ? " · " : ""}{x}</span>)}</> : null}</footer>
    </main>
  );
}
