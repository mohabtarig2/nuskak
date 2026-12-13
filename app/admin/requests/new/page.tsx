import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { resolveSalePrice } from "@/lib/pricing";
import { balances } from "@/lib/wallet";
import { getSettings, openServices } from "@/lib/settings";
import { isService } from "@/lib/services";
import { ServicePick } from "@/components/service-pick";
import { money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Flash, Notice } from "@/components/ui";
import { RequestForm } from "@/components/request-form";
import { SearchSelect } from "@/components/search-select";
import { adminNewRequestAction } from "@/app/actions/admin";

export const metadata = { title: "طلب باسم وكالة" };

/** الإدارة تقدّم طلب تأشيرة باسم وكالة أو معتمر — يُخصم من رصيد ذلك الحساب بسعره */
export default async function AdminNewRequest({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const accounts = await db.account.findMany({ where: { kind: { in: ["AGENCY", "PILGRIM"] }, active: true }, select: { id: true, name: true, kind: true }, orderBy: [{ kind: "asc" }, { name: "asc" }] });
  const acc = sp.account ? await db.account.findUnique({ where: { id: sp.account } }) : null;
  const valid = acc && acc.kind !== "SUPPLIER";

  const picker = (
    <form className="card stack" method="get">
      <h2>1. اختر الحساب</h2>
      <SearchSelect id="na-account" name="account" required defaultValue={valid ? acc.id : null} placeholder="ابحث باسم الوكالة أو المعتمر"
        options={accounts.map((a) => ({ value: a.id, label: `${a.name} — ${a.kind === "AGENCY" ? "وكالة" : "معتمر"}` }))} />
      <div><button className="nk-btn nk-btn-secondary">{valid ? "غيّر الحساب" : "التالي"}</button></div>
    </form>
  );

  if (!valid) {
    return (
      <>
        <PageHead title="قدّم طلباً باسم وكالة" sub="الطلب يُسجَّل باسم الحساب ويُخصم من رصيده بسعره هو" />
        <Flash sp={sp} />
        {picker}
      </>
    );
  }

  const [nationalities, s, bal] = await Promise.all([db.nationality.findMany({ orderBy: { nameAr: "asc" } }), getSettings(), balances(acc.id)]);
  const open = await openServices(acc, s);
  const service = isService(sp.service) && open.includes(sp.service) ? sp.service : open[0] ?? "SD";
  const first = nationalities.find((n) => (service === "AE" ? n.enabledAe : n.enabled));
  const prices = first ? await Promise.all(["SAR", "AED"].map(async (c) => ({ currency: c, amount: (await resolveSalePrice(acc, first.code, c, service))?.amount ?? null }))) : null;
  const priced = prices?.filter((p) => p.amount !== null) ?? [];
  const balText = bal.filter((b) => b.amount !== 0).map((b) => money(b.amount, b.currency)).join(" · ") || "صفر";

  return (
    <>
      <PageHead title={`طلب باسم ${acc.name}`} sub="يُسجَّل باسم الحساب، يشوفه في طلباته، ويُخصم من رصيده بسعره">
        <Button href={`/admin/accounts/${acc.id}`} variant="ghost">صفحة الحساب</Button>
      </PageHead>
      <Flash sp={sp} />
      {picker}
      <Notice tone="info" title={`رصيد ${acc.name}: ${balText}`}>
        عند «أرسل» يُثبَّت سعر الحساب ويُخصم من رصيده. لو الرصيد ما كفى، يُرسل ويبقى «بانتظار الرصيد» ويكمل تلقائياً بعد الشحن. «احفظ كمسودة» ما بيخصم شي.
      </Notice>
      {open.length > 1 ? <ServicePick services={open} current={service} href={(k) => `/admin/requests/new?account=${acc.id}&service=${k}`} /> : null}
      {!open.length ? <Notice tone="warning" title="لا توجد خدمة مفتوحة لهذا الحساب">فعّل خدمة من الإعدادات أو من صفحة الحساب.</Notice> : null}
      {!first ? <Notice tone="warning" title="لا توجد جنسية مفعّلة لهذه الخدمة">فعّل الجنسية للخدمة من الإعدادات ← الجنسيات (تحتاج سعر بيع وسعر شراء في نفس الخدمة).</Notice> : null}
      {!priced.length ? <Notice tone="warning" title="لا يوجد سعر بيع لهذا الحساب">تقدر تحفظ كمسودة. حدد سعره من «الأسعار» قبل الإرسال.</Notice> : null}
      <RequestForm key={service} action={adminNewRequestAction} mode="new" service={service} nationalities={nationalities} hidden={{ accountId: acc.id }}
        prices={priced.length ? priced : prices}
        agencyName={acc.kind === "AGENCY" ? acc.name : null}
        defaults={{ occupation: s.defaultOccupation, maritalStatus: s.defaultMaritalStatus }}
        contact={acc.phone || acc.email ? { email: acc.email, phone: acc.phone } : null} />
    </>
  );
}
