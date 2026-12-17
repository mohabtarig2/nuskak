import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { resolveSalePrice } from "@/lib/pricing";
import { getSettings, openServices, pilgrimsClosed } from "@/lib/settings";
import { isService, SERVICES } from "@/lib/services";
import { ServicePick } from "@/components/service-pick";
import { PageHead } from "@/components/shell";
import { Flash, Notice } from "@/components/ui";
import { RequestForm } from "@/components/request-form";
import { createRequestAction } from "@/app/actions/portal";

export const metadata = { title: "طلب تأشيرة جديد" };

export default async function NewRequest({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer("submit");
  const closed = u.account.kind === "PILGRIM" ? await pilgrimsClosed() : null;
  if (closed) return (<><PageHead title="طلب تأشيرة جديد" /><Notice tone="warning" title="التقديم متوقف مؤقتاً">{closed}</Notice></>);
  const [nationalities, s] = await Promise.all([db.nationality.findMany({ orderBy: { nameAr: "asc" } }), getSettings()]);
  const gift = sp.gift ? await db.gift.findFirst({ where: { id: sp.gift, claimedById: u.account.id, status: "CLAIMED" } }) : null;
  if (sp.gift && !gift) return (<><PageHead title="طلب تأشيرة جديد" /><Notice tone="warning" title="الإهداء غير متاح">الإهداء غير موجود في حسابك أو قُدِّم به طلب من قبل.</Notice></>);
  const open = (await openServices(u.account, s)).filter((k) => !gift || k === "SD");
  if (!open.length) return (<><PageHead title="طلب تأشيرة جديد" /><Notice tone="warning" title="التقديم متوقف مؤقتاً">لا توجد خدمة مفتوحة لحسابك حالياً. تواصل مع زائرون.</Notice></>);
  const service = isService(sp.service) && open.includes(sp.service) ? sp.service : open.length === 1 ? open[0] : null;
  if (!service) {
    return (
      <>
        <PageHead title="طلب تأشيرة جديد" sub="اختر الخدمة أولاً" />
        <Flash sp={sp} />
        <ServicePick services={open} href={(k) => `/portal/new?service=${k}`} />
      </>
    );
  }
  const first = gift ? nationalities.find((n) => n.code === "SD" && n.enabled) : nationalities.find((n) => (service === "AE" ? n.enabledAe : n.enabled));
  const prices = first
    ? await Promise.all(["SAR", "AED"].map(async (c) => ({ currency: c, amount: (await resolveSalePrice(u.account, first.code, c, service))?.amount ?? null })))
    : null;
  const priced = prices?.filter((p) => p.amount !== null) ?? [];
  return (
    <>
      <PageHead title={`طلب جديد — ${SERVICES[service].label}`} sub="كل متقدم له طلب منفصل. الحقول المعلّمة بـ * إلزامية للإرسال." />
      <Flash sp={sp} />
      {open.length > 1 ? <ServicePick services={open} current={service} href={(k) => `/portal/new?service=${k}`} /> : null}
      {!first ? <Notice tone="warning">لا توجد جنسيات مفعّلة حالياً في «{SERVICES[service].label}». تواصل مع زائرون.</Notice> : null}
      {first && !gift && !priced.length ? <Notice tone="warning" title="لا يوجد سعر لحسابك بعد">تقدر تحفظ الطلب كمسودة، والإرسال يتفعّل بعد ما تحدد زائرون سعرك.</Notice> : null}
      <RequestForm key={service} action={createRequestAction} mode="new" nationalities={gift ? nationalities.filter((n) => n.code === "SD") : nationalities} service={service} gift={gift} hidden={gift ? { giftId: gift.id } : undefined}
        prices={can(u, "wallet") ? (priced.length ? priced : prices) : (priced.length ? priced.map((p) => ({ currency: p.currency, amount: null })) : null)}
        agencyName={u.account.kind === "AGENCY" ? u.account.name : null}
        defaults={{ occupation: s.defaultOccupation, maritalStatus: s.defaultMaritalStatus }}
        contact={(u.account.phone ?? u.phone) ? { email: u.account.email ?? u.email, phone: u.account.phone ?? u.phone } : null} />
    </>
  );
}
