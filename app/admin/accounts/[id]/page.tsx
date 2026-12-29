import Link from "next/link";
import { SearchSelect } from "@/components/search-select";
import { SERVICE_KEYS, SERVICES } from "@/lib/services";
import { getSettings, serviceOn } from "@/lib/settings";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { dateOnly, dateTime, isoDate, money } from "@/lib/format";
import { balances } from "@/lib/wallet";
import { PERMISSIONS } from "@/lib/permissions";
import { PageHead } from "@/components/shell";
import { Button, Empty, Field, Flash, Notice, WalletBalance, Avatar } from "@/components/ui";
import { Submit } from "@/components/client";
import { LedgerTable } from "@/components/ledger";
import { AdminRequestTable, REQ_INCLUDE } from "@/components/admin";
import { ActionDialog } from "@/components/action-dialog";
import { HandCoins, UserPlus } from "lucide-react";
import { waNumber } from "@/lib/channels";
import { accountAction, priceAction } from "@/app/actions/admin";

const LINKS = { PORTAL: "البوابة", NUSKAK_API: "API زائرون القياسي (لاحقاً)", CUSTOM_API: "API مخصّص بموصِّل (لاحقاً)" };

function Op({ id, op, back }: { id: string; op: string; back: string }) {
  return <><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value={op} /><input type="hidden" name="back" value={back} /></>;
}

export default async function AccountPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const channels = activeChannels(await getIntegrations());
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const a = await db.account.findUnique({
    where: { id },
    include: {
      users: { orderBy: [{ isOwner: "desc" }, { createdAt: "asc" }] },
      groups: { include: { group: true } },
      bankDetails: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (!a) notFound();
  const supplier = a.kind === "SUPPLIER";
  const back = supplier ? `/admin/suppliers/${a.id}` : `/admin/accounts/${a.id}`;
  const [bal, ledger, requests, allGroups, special, purchase, nats, st] = await Promise.all([
    balances(a.id),
    db.ledgerEntry.findMany({ where: { accountId: a.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.visaRequest.findMany({ where: supplier ? { supplierId: a.id } : { accountId: a.id }, orderBy: { updatedAt: "desc" }, take: 20, include: REQ_INCLUDE }),
    a.kind === "AGENCY" ? db.pricingGroup.findMany({ orderBy: { name: "asc" } }) : Promise.resolve([]),
    a.kind === "AGENCY" ? db.salePrice.findMany({ where: { scope: "AGENT", accountId: a.id }, orderBy: { effectiveFrom: "desc" } }) : Promise.resolve([]),
    supplier ? db.purchasePrice.findMany({ where: { supplierId: a.id }, orderBy: { effectiveFrom: "desc" } }) : Promise.resolve([]),
    db.nationality.findMany({ orderBy: { nameAr: "asc" } }),
    getSettings(),
  ]);
  const natOpts = nats.map((n) => ({ value: n.code, label: `${n.nameAr} (${n.code})${n.enabled ? "" : " — غير مفعّلة"}`, flag: n.code.toLowerCase() }));
  const memberOf = new Set(a.groups.map((g) => g.groupId));
  const kindLabel = supplier ? "مورّد" : a.kind === "PILGRIM" ? "معتمر" : a.agencyType === "COMPANY" ? "وكيل — شركة" : "وكيل — فري لانسر";
  const owed = supplier ? -(bal.find((b) => b.currency === "SAR")?.amount ?? 0) : 0;

  return (
    <>
      <PageHead title={a.name} sub={`${kindLabel} · منذ ${dateOnly(a.createdAt)}`}>
        {a.email ? <Button href={`mailto:${a.email}`} variant="secondary">راسل بالإيميل</Button> : null}
        {a.kind === "AGENCY" ? <Button href={`/admin/activity?account=${a.id}`} variant="secondary">النشاط</Button> : null}
        <Button href={supplier ? "/admin/suppliers" : a.kind === "PILGRIM" ? "/admin/accounts?k=pilgrim" : "/admin/accounts"} variant="ghost">الرجوع</Button>
      </PageHead>
      <Flash sp={sp} />
      {a.phone && !waNumber(a.phone) ? <Notice tone="warning" title="رقم الواتساب بدون رمز دولة">الرقم <span dir="ltr">{a.phone}</span> ما فيه رمز الدولة، فرسائل واتساب لهذا الحساب ما بتترسل. عدّله من «بيانات الحساب» واختر الدولة.</Notice> : null}
      {!a.active ? <Notice tone="danger" title="الحساب معطّل">{a.disabledReason}. لا يقدر هو أو موظفوه يدخلون. الطلبات القائمة تكمل عادي.</Notice> : null}

      <div className="cols">
        <div className="wide stack">
          {supplier ? (
            <section className="card stack">
              <h2>كشف المورّد</h2>
              <div className="grid g2">
                <div className="stat dark"><div className="k">المستحق للمورّد</div><div className="v num">{money(owed, "SAR")}</div><div className="s">مجموع أسعار الشراء ناقص الدفعات</div></div>
                <form action={accountAction} className="stack">
                  <Op id={a.id} op="adjust" back={back} />
                  <input type="hidden" name="currency" value="SAR" />
                  <Field label="سجّل دفعة للمورّد (SAR)" name="amount" type="number" step="0.01" min="0" required />
                  <Field label="البيان" name="reason" required placeholder="تحويل بنكي رقم ..." />
                  <div><Submit variant="secondary">سجّل الدفعة</Submit></div>
                </form>
              </div>
              <LedgerTable rows={ledger} />
            </section>
          ) : (
            <section className="card stack">
              <h2>المحفظة</h2>
              <WalletBalance balances={bal} />
              <div><ActionDialog label="تعويض أو تسوية يدوية" icon={<HandCoins size={16} aria-hidden />}>
                <form action={accountAction} className="stack">
                  <Op id={a.id} op="adjust" back={back} />
                  <div className="grid g3">
                    <Field label="المبلغ (سالب للخصم)" name="amount" type="number" step="0.01" required />
                    <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue="SAR" />
                    <Field label="النوع" name="type" options={[{ value: "COMPENSATION", label: "تعويض" }, { value: "ADJUSTMENT", label: "تسوية" }]} defaultValue="COMPENSATION" />
                  </div>
                  <Field label="السبب" name="reason" required hint="يظهر في كشف حساب العميل." />
                  <div><Submit variant="secondary" confirm="تسجّل الحركة على المحفظة؟">سجّل</Submit></div>
                </form>
              </ActionDialog></div>
              <h3>كشف الحساب</h3>
              <LedgerTable rows={ledger} />
            </section>
          )}

          <section className="card stack">
            <div className="card-head"><h2>{supplier ? "الطلبات المحوّلة له" : "آخر الطلبات"}</h2><Link href={`/admin/requests?${supplier ? "supplier" : "account"}=${a.id}`}>الكل</Link></div>
            <AdminRequestTable channels={channels} rows={requests} />
          </section>
        </div>

        <div className="narrow stack">
          <section className="card stack">
            <h2>البيانات</h2>
            <form action={accountAction} className="stack">
              <Op id={a.id} op="info" back={back} />
              <Field label="الاسم" name="name" defaultValue={a.name} />
              <Field label="البريد" name="email" defaultValue={a.email} ltr />
              <Field label="الهاتف (واتساب)" name="phone" type="tel" defaultValue={a.phone} />
              <Field label="الدولة" name="country" defaultValue={a.country} />
              <Field label="المدينة" name="city" defaultValue={a.city} />
              <div><Submit variant="secondary" size="sm">احفظ</Submit></div>
            </form>
            <form action={accountAction} className="stack">
              <Op id={a.id} op="toggle" back={back} />
              {a.active ? <Field label="سبب التعطيل" name="reason" required /> : null}
              <div><Submit variant={a.active ? "danger" : "primary"} size="sm" confirm={a.active ? "تعطّل الحساب وكل موظفيه؟" : undefined}>{a.active ? "عطّل الحساب" : "فعّل الحساب"}</Submit></div>
            </form>
          </section>

          {a.kind !== "PILGRIM" ? (
            <section className="card stack">
              <h2>الخدمات</h2>
              <p className="caption">{supplier ? "المورّد يظهر في التحويل لطلبات الخدمات المفعّلة له فقط — عشان ما يحصل تداخل بين مورّد السودان ومورّد الإمارات." : "الخدمات اللي يقدر الوكيل يقدّم عليها. لازم تكون مفتوحة كمان للمنصة من الإعدادات."}</p>
              <form action={accountAction} className="stack">
                <Op id={a.id} op="services" back={back} />
                <div className="stack-6">
                  {SERVICE_KEYS.map((k) => (
                    <label key={k} className="nk-switch">
                      <input type="checkbox" name={`svc_${k}`} defaultChecked={a.services.includes(k)} />
                      <span className="nk-switch-track" aria-hidden><span /></span>
                      <span>{SERVICES[k].label}{!serviceOn(st, k) ? <span className="caption"> (مقفولة للمنصة)</span> : null}</span>
                    </label>
                  ))}
                </div>
                <div><Submit variant="secondary" size="sm">احفظ</Submit></div>
              </form>
            </section>
          ) : null}

          {supplier ? (
            <section className="card stack">
              <h2>طريقة الربط</h2>
              <form action={accountAction} className="stack">
                <Op id={a.id} op="supplier_link" back={back} />
                <Field label="الربط" name="supplierLink" defaultValue={a.supplierLink} options={Object.entries(LINKS).map(([value, label]) => ({ value, label }))} hint="التغيير يطبّق على الطلبات الجديدة فقط." />
                <div><Submit variant="secondary" size="sm">احفظ</Submit></div>
              </form>
              <h3>أسعار الشراء</h3>
              {purchase.length ? <ul className="stack-6">{purchase.map((p) => <li key={p.id} className="row between"><span><span className="nk-svc-tag">{SERVICES[p.service].short}</span> {p.nationality} · من {dateOnly(p.effectiveFrom)}</span><span className="num">{money(p.amount, p.currency)}</span></li>)}</ul> : <Empty>لا توجد أسعار.</Empty>}
              <form action={priceAction} className="stack">
                <input type="hidden" name="target" value="supplier" /><input type="hidden" name="supplierId" value={a.id} />
                <Field label="الخدمة" name="service" options={SERVICE_KEYS.filter((k) => a.services.includes(k)).map((k) => ({ value: k, label: SERVICES[k].label }))} />
                <Field label="الجنسية" name="nationality" options={natOpts} search required />
                <input type="hidden" name="currency" value="SAR" />
                <Field label="سعر الشراء (SAR)" name="amount" type="number" step="0.01" min="0" required />
                <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(new Date())} />
                <div><Submit variant="secondary" size="sm">أضف السعر</Submit></div>
              </form>
            </section>
          ) : null}

          {a.kind === "AGENCY" ? (
            <section className="card stack">
              <h2>التسعير</h2>
              <div className="stack-6">
                {a.groups.length ? a.groups.map((g) => (
                  <form key={g.groupId} action={accountAction} className="row between">
                    <Op id={a.id} op="group_remove" back={back} /><input type="hidden" name="groupId" value={g.groupId} />
                    <Link href={`/admin/groups/${g.groupId}`}>{g.group.name}</Link>
                    <Submit variant="ghost" size="sm">أخرجه</Submit>
                  </form>
                )) : <p className="caption">بدون قروب — يتسعّر بالسعر الافتراضي.</p>}
              </div>
              {allGroups.some((g) => !memberOf.has(g.id)) ? (
                <form action={accountAction} className="row">
                  <Op id={a.id} op="group_add" back={back} />
                  <SearchSelect name="groupId" required ariaLabel="القروب" style={{ flex: 1 }} placeholder="اختر القروب"
                    options={allGroups.filter((g) => !memberOf.has(g.id)).map((g) => ({ value: g.id, label: g.name }))} />
                  <Submit variant="secondary" size="sm">أضف للقروب</Submit>
                </form>
              ) : null}
              <h3>سعر خاص (يتقدّم على القروب)</h3>
              {special.length ? <ul className="stack-6">{special.map((p) => <li key={p.id} className="row between"><span><span className="nk-svc-tag">{SERVICES[p.service].short}</span> {p.nationality} · من {dateOnly(p.effectiveFrom)}</span><span className="num">{money(p.amount, p.currency)}</span></li>)}</ul> : null}
              <form action={accountAction} className="stack">
                <Op id={a.id} op="special_price" back={back} />
                <Field label="الخدمة" name="service" options={SERVICE_KEYS.map((k) => ({ value: k, label: SERVICES[k].label }))} />
                <Field label="الجنسية" name="nationality" options={natOpts} search required />
                <Field label="العملة" name="currency" options={["SAR", "AED"]} defaultValue="SAR" />
                <Field label="السعر" name="amount" type="number" step="0.01" min="0" required />
                <Field label="يسري من" name="effectiveFrom" type="date" defaultValue={isoDate(new Date())} />
                <div><Submit variant="secondary" size="sm">احفظ السعر الخاص</Submit></div>
              </form>
            </section>
          ) : null}

          {!supplier ? (
            <section className="card stack">
              <h2>الشعار</h2>
              <div className="nk-logo-box">
                <Avatar name={a.name} logo={a.logoFileId ? `/api/files/${a.logoFileId}` : null} size={64} />
                <span className="caption">يظهر بجانب إشعارات هذا الحساب عندك، عشان تفرّق بين الوكلاء بسرعة.</span>
              </div>
              <form action={accountAction} className="stack-6">
                <Op id={a.id} op="logo" back={back} />
                <input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp" required className="nk-input" />
                <div className="row"><Submit size="sm" variant="secondary">{a.logoFileId ? "غيّر الشعار" : "ارفع الشعار"}</Submit></div>
              </form>
              {a.logoFileId ? <form action={accountAction}><Op id={a.id} op="logo_remove" back={back} /><Submit size="sm" variant="ghost" confirm="تحذف الشعار؟">احذف الشعار</Submit></form> : null}
            </section>
          ) : null}

          <section className="card stack">
            <h2>المستخدمون</h2>
            {a.users.map((x) => (
              <div key={x.id} className="stack-6" style={{ borderBottom: "1px solid var(--line)", paddingBottom: 10 }}>
                <div className="row between">
                  <strong>{x.name}{x.isOwner ? <span className="chip" style={{ marginInlineStart: 6 }}>الرئيسي</span> : null}</strong>
                  {!x.active ? <span className="nk-badge nk-badge-danger"><span className="nk-dot" />معطّل</span> : null}
                </div>
                <div className="caption ltr">{x.email} {x.phone}</div>
                {!x.isOwner && a.kind === "AGENCY" ? <div className="caption">{PERMISSIONS.filter((p) => x.permissions.includes(p.key)).map((p) => p.label).join("، ") || "بدون صلاحيات"}</div> : null}
                <div className="caption">آخر دخول: {dateTime(x.lastLoginAt)}</div>
                <div className="row">
                  <form action={accountAction}><Op id={a.id} op="reset" back={back} /><input type="hidden" name="userId" value={x.id} /><Submit variant="ghost" size="sm" confirm="تولّد كلمة مرور جديدة؟">كلمة مرور جديدة</Submit></form>
                  <form action={accountAction}><Op id={a.id} op="user_toggle" back={back} /><input type="hidden" name="userId" value={x.id} /><Submit variant="ghost" size="sm">{x.active ? "عطّل" : "فعّل"}</Submit></form>
                  <ActionDialog label="غيّر البريد">
                    <form action={accountAction} className="stack">
                      <Op id={a.id} op="user_email" back={back} /><input type="hidden" name="userId" value={x.id} />
                      <p>البريد الحالي: <span dir="ltr">{x.email}</span></p>
                      <Field id={`f-email-${x.id}`} label="البريد الجديد" name="email" type="email" required ltr />
                      <p className="caption">لمن ضاع منه بريده القديم. بيطلع من كل الأجهزة، ويوصله على البريد الجديد رابط لكلمة مرور جديدة، وتنبيه على القديم.</p>
                      <label className="nk-check"><input type="checkbox" name="checked" required /> اتأكدت إنه صاحب الحساب</label>
                      <div><Submit>غيّر البريد</Submit></div>
                    </form>
                  </ActionDialog>
                </div>
              </div>
            ))}
            <div><ActionDialog label="أضف مستخدماً" icon={<UserPlus size={16} aria-hidden />}>
              <form action={accountAction} className="stack">
                <Op id={a.id} op="add_user" back={back} />
                <Field label="الاسم" name="name" required />
                <Field label="البريد" name="email" type="email" required ltr />
                <Field label="الهاتف (واتساب)" name="phone" type="tel" />
                <div><Submit variant="secondary" size="sm">أضف</Submit></div>
              </form>
            </ActionDialog></div>
          </section>

          {a.bankDetails.length ? (
            <section className="card stack">
              <h2>الحساب البنكي للعميل</h2>
              {a.bankDetails.map((b) => <dl key={b.id} className="dl"><dt>البنك</dt><dd>{b.bankName}</dd><dt>الاسم</dt><dd>{b.holderName}</dd><dt>الرقم</dt><dd className="num">{b.accountNumber ?? b.iban}</dd><dt>العملة</dt><dd>{b.currency}</dd></dl>)}
            </section>
          ) : null}

          <section className="card stack">
            <h2>سجل الحساب</h2>
            {a.events.length ? (
              <ul className="timeline">{a.events.map((e) => <li key={e.id}><div><div style={{ fontWeight: 600 }}>{e.action}</div>{e.reason ? <div className="caption">{e.reason}</div> : null}<div className="t">{e.actorName} · {dateTime(e.createdAt)}</div></div></li>)}</ul>
            ) : <Empty>لا يوجد.</Empty>}
          </section>
        </div>
      </div>
    </>
  );
}
