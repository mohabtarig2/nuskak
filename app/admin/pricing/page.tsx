import Link from "next/link";
import { ShowWhen } from "@/components/show-when";
import { SERVICE_KEYS, SERVICES } from "@/lib/services";
import { db } from "@/lib/db";
import { dateOnly, isoDate, money } from "@/lib/format";
import { underpricedAlerts } from "@/lib/pricing";
import { PageHead } from "@/components/shell";
import { Empty, Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { priceAction, priceEditAction } from "@/app/actions/admin";
import { priceSourceLabel } from "@/lib/pricing";

function EditPrice({ target, id, amount, from, active }: { target: "sale" | "supplier"; id: string; amount: string; from: Date; active: boolean }) {
  return (
    <details className="nk-pedit">
      <summary>تعديل</summary>
      <form action={priceEditAction} className="stack-6">
        <input type="hidden" name="target" value={target} /><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="edit" />
        <Field label="السعر" name="amount" type="number" step="0.01" min="0.01" defaultValue={amount} required />
        <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(from)} />
        <Submit size="sm">احفظ التعديل</Submit>
      </form>
      <form action={priceEditAction}>
        <input type="hidden" name="target" value={target} /><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={active ? "disable" : "enable"} />
        {active
          ? <Submit size="sm" variant="ghost" confirm="تعطّل السعر دا؟ بيفضل محفوظ وما بيدخل في تسعير الطلبات الجديدة.">عطّل السعر</Submit>
          : <Submit size="sm" variant="secondary">فعّل السعر</Submit>}
      </form>
    </details>
  );
}

const SCOPE = { DEFAULT: "افتراضي للوكلاء", PILGRIM: "المعتمر (B2C)", GROUP: "قروب", AGENT: "خاص بوكيل" } as const;

export default async function Pricing({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const tab = sp.t === "supplier" ? "supplier" : "sale";
  const [nats, groups, agencies, suppliers, sales, buys, under] = await Promise.all([
    db.nationality.findMany({ orderBy: { nameAr: "asc" } }),
    db.pricingGroup.findMany({ orderBy: { name: "asc" } }),
    db.account.findMany({ where: { kind: "AGENCY" }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.account.findMany({ where: { kind: "SUPPLIER" }, orderBy: { name: "asc" }, select: { id: true, name: true, services: true } }),
    db.salePrice.findMany({ orderBy: { effectiveFrom: "desc" }, take: 200, include: { group: true, account: true } }),
    db.purchasePrice.findMany({ orderBy: { effectiveFrom: "desc" }, take: 200, include: { supplier: true } }),
    underpricedAlerts(),
  ]);
  const natOpts = nats.map((n) => ({ value: n.code, label: `${n.nameAr} (${n.code})`, flag: n.code.toLowerCase() }));
  const now = new Date();
  return (
    <>
      <PageHead title="الأسعار" sub="كل سعر له تاريخ سريان. السعر يُثبَّت على الطلب لحظة إرساله، والتعديل يطبّق على الطلبات الجديدة فقط." />
      <Flash sp={sp} />
      {under.map((a) => <Notice key={a} tone="danger" title="سعر بيع أقل من الشراء">{a}</Notice>)}
      <nav className="tabs">
        <Link href="/admin/pricing" aria-current={tab === "sale" ? "page" : undefined}>أسعار البيع</Link>
        <Link href="/admin/pricing?t=supplier" aria-current={tab === "supplier" ? "page" : undefined}>أسعار الشراء</Link>
      </nav>

      {tab === "sale" ? (
        <>
          <section className="card stack">
            <h2>أضف سعر بيع</h2>
            <form action={priceAction} className="grid g3" style={{ alignItems: "end" }}>
              <input type="hidden" name="target" value="sale" />
              <Field label="النوع" name="scope" required options={Object.entries(SCOPE).map(([value, label]) => ({ value, label }))} />
              <ShowWhen name="scope" is="GROUP"><Field label="القروب" name="groupId" search required options={groups.map((g) => ({ value: g.id, label: g.name }))} /></ShowWhen>
              <ShowWhen name="scope" is="AGENT"><Field label="الوكيل" name="accountId" search required options={agencies.map((a) => ({ value: a.id, label: a.name }))} /></ShowWhen>
              <Field label="الخدمة" name="service" options={SERVICE_KEYS.map((k) => ({ value: k, label: SERVICES[k].label }))} required />
              <Field label="الجنسية" name="nationality" options={natOpts} search required />
              <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue="SAR" required />
              <Field label="السعر" name="amount" type="number" step="0.01" min="0" required />
              <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(now)} />
              <div><Submit>احفظ</Submit></div>
            </form>
          </section>
          <section className="card">
            {sales.length ? (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>النوع</th><th>لمن</th><th>الخدمة · الجنسية</th><th>السعر</th><th>يسري من</th><th>بواسطة</th><th></th></tr></thead>
                <tbody>{sales.map((p) => (
                  <tr key={p.id} style={{ opacity: !p.active ? 0.5 : p.effectiveFrom > now ? 0.7 : 1 }}>
                    <td>{SCOPE[p.scope]}{!p.active ? <span className="nk-badge nk-badge-neutral" style={{ marginInlineStart: 6 }}>معطّل</span> : null}</td>
                    <td>{p.group ? <Link href={`/admin/groups/${p.groupId}`}>{p.group.name}</Link> : p.account ? <Link href={`/admin/accounts/${p.accountId}`}>{p.account.name}</Link> : "—"}</td>
                    <td><span className="nk-svc-tag">{SERVICES[p.service].short}</span> {p.nationality}</td>
                    <td className="num">{money(p.amount, p.currency)}</td>
                    <td className="caption">{dateOnly(p.effectiveFrom)}{p.effectiveFrom > now ? " (قادم)" : ""}</td>
                    <td className="caption">{p.createdBy}</td>
                    <td><EditPrice target="sale" id={p.id} amount={p.amount.toString()} from={p.effectiveFrom} active={p.active} /></td>
                  </tr>))}
                </tbody></table></div>
            ) : <Empty>لا توجد أسعار بيع.</Empty>}
          </section>
        </>
      ) : (
        <>
          <section className="card stack">
            <h2>أضف سعر شراء</h2>
            <form action={priceAction} className="grid g3" style={{ alignItems: "end" }}>
              <input type="hidden" name="target" value="supplier" />
              <Field label="الخدمة" name="service" options={SERVICE_KEYS.map((k) => ({ value: k, label: SERVICES[k].label }))} required />
              {SERVICE_KEYS.map((k) => {
                const list = suppliers.filter((s) => s.services.includes(k));
                return (
                  <ShowWhen key={k} name="service" is={k}>
                    {list.length
                      ? <Field id={`f-supplier-${k}`} label="المورّد" name="supplierId" search required options={list.map((s) => ({ value: s.id, label: s.name }))} hint={`مورّدو «${SERVICES[k].short}» فقط.`} />
                      : <p className="caption" style={{ alignSelf: "center" }}>ما في مورّد مفعّل لـ«{SERVICES[k].label}». فعّلها لمورّد من صفحته.</p>}
                  </ShowWhen>
                );
              })}
              <Field label="الجنسية" name="nationality" options={natOpts} search required />
              <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue="SAR" required />
              <Field label="السعر" name="amount" type="number" step="0.01" min="0" required />
              <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(now)} />
              <div><Submit>احفظ</Submit></div>
            </form>
          </section>
          <section className="card">
            {buys.length ? (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>المورّد</th><th>الخدمة · الجنسية</th><th>السعر</th><th>يسري من</th><th>المصدر</th><th>بواسطة</th><th></th></tr></thead>
                <tbody>{buys.map((p) => (
                  <tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}><td><Link href={`/admin/suppliers/${p.supplierId}`}>{p.supplier.name}</Link>{!p.active ? <span className="nk-badge nk-badge-neutral" style={{ marginInlineStart: 6 }}>معطّل</span> : null}</td><td><span className="nk-svc-tag">{SERVICES[p.service].short}</span> {p.nationality}</td><td className="num">{money(p.amount, p.currency)}</td><td className="caption">{dateOnly(p.effectiveFrom)}</td><td><span className={`nk-src nk-src-${p.source === "supplier" ? "sup" : "adm"}`}>{priceSourceLabel(p.source)}</span></td><td className="caption">{p.createdBy}</td><td><EditPrice target="supplier" id={p.id} amount={p.amount.toString()} from={p.effectiveFrom} active={p.active} /></td></tr>
                ))}</tbody></table></div>
            ) : <Empty>لا توجد أسعار شراء.</Empty>}
          </section>
        </>
      )}
    </>
  );
}
