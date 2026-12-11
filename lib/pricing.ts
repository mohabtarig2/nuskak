import { db } from "./db";
import type { Account, VisaService } from "@prisma/client";

const now = () => new Date();

/**
 * ترتيب اختيار سعر البيع (القسم 5):
 * سعر خاص بالوكيل ← سعر القروب الذي يسعّر هذه الجنسية والعملة ← السعر الافتراضي.
 * المعتمر له سعر مستقل.
 */
export async function resolveSalePrice(account: Pick<Account, "id" | "kind">, nationality: string, currency: string, service: VisaService = "SD") {
  const base = { service, nationality, currency, active: true, effectiveFrom: { lte: now() } };
  const order = { effectiveFrom: "desc" as const };
  if (account.kind === "PILGRIM") {
    const p = await db.salePrice.findFirst({ where: { ...base, scope: "PILGRIM" }, orderBy: order });
    return p ? { amount: Number(p.amount), source: "سعر المعتمر" } : null;
  }
  const special = await db.salePrice.findFirst({ where: { ...base, scope: "AGENT", accountId: account.id }, orderBy: order });
  if (special) return { amount: Number(special.amount), source: "خاص" };
  const memberships = await db.groupMember.findMany({ where: { accountId: account.id }, select: { groupId: true } });
  if (memberships.length) {
    const g = await db.salePrice.findFirst({
      where: { ...base, scope: "GROUP", groupId: { in: memberships.map((m) => m.groupId) } },
      orderBy: order,
      include: { group: true },
    });
    if (g) return { amount: Number(g.amount), source: `قروب ${g.group?.name}` };
  }
  const d = await db.salePrice.findFirst({ where: { ...base, scope: "DEFAULT" }, orderBy: order });
  return d ? { amount: Number(d.amount), source: "افتراضي" } : null;
}

export async function resolvePurchasePrice(supplierId: string, nationality: string, currency = "SAR", service: VisaService = "SD") {
  return (await resolvePurchase(supplierId, nationality, currency, service))?.amount ?? null;
}

/** سعر الشراء الساري ومن سعّره (آخر سعر يسري، سواء أدخلته الإدارة أو المورّد) */
export async function resolvePurchase(supplierId: string, nationality: string, currency = "SAR", service: VisaService = "SD") {
  const p = await db.purchasePrice.findFirst({
    where: { supplierId, service, nationality, currency, active: true, effectiveFrom: { lte: now() } },
    orderBy: [{ effectiveFrom: "desc" }, { createdAt: "desc" }],
  });
  return p ? { amount: Number(p.amount), source: p.source } : null;
}

/** تسمية مصدر سعر الشراء */
export const priceSourceLabel = (s?: string | null) => (s === "supplier" ? "مسعّرة من المورّد" : s === "admin" ? "إدارة نُسُكَك" : null);

/** أزواج (جنسية، عملة) التي يسعّرها قروب */
async function groupPairs(groupId: string) {
  const rows = await db.salePrice.findMany({ where: { groupId, scope: "GROUP", active: true }, select: { service: true, nationality: true, currency: true }, distinct: ["service", "nationality", "currency"] });
  return new Set(rows.map((r) => `${r.nationality}|${r.currency}|${r.service}`));
}

/**
 * التعارض = قروبين فيهم سعر لنفس الجنسية ونفس العملة.
 * يرجع رسالة المنع أو null.
 */
export async function membershipConflict(accountId: string, targetGroupId: string) {
  const target = await groupPairs(targetGroupId);
  const others = await db.groupMember.findMany({ where: { accountId, groupId: { not: targetGroupId } }, include: { group: true } });
  const nats = await db.nationality.findMany();
  const natName = (c: string) => nats.find((n) => n.code === c)?.nameAr ?? c;
  for (const m of others) {
    const pairs = await groupPairs(m.groupId);
    for (const p of pairs) {
      if (target.has(p)) {
        const [nat, cur, svc] = p.split("|");
        return `الوكيل موجود في قروب «${m.group.name}» وفيه سعر لجنسية ${natName(nat)} بعملة ${cur}${svc === "AE" ? " (خدمة الإمارات)" : ""}. أخرجه منه أولاً أو عدّل التسعيرة.`;
      }
    }
  }
  return null;
}

/** عند تعديل تسعيرة قروب: الوكلاء المشتركين مع قروب آخر يسعّر نفس الجنسية والعملة */
export async function priceEditConflicts(groupId: string, nationality: string, currency: string, service: VisaService = "SD") {
  const members = await db.groupMember.findMany({ where: { groupId }, include: { account: true } });
  const out: string[] = [];
  for (const m of members) {
    const clash = await db.salePrice.findFirst({
      where: { scope: "GROUP", service, nationality, currency, active: true, groupId: { not: groupId }, group: { members: { some: { accountId: m.accountId } } } },
      include: { group: true },
    });
    if (clash) out.push(`${m.account.name} (قروب ${clash.group?.name})`);
  }
  return out;
}

/** تنبيه: سعر بيع أقل من آخر سعر شراء لنفس الجنسية */
export async function underpricedAlerts() {
  const sales = await db.salePrice.findMany({ where: { active: true, effectiveFrom: { lte: now() } }, orderBy: { effectiveFrom: "desc" }, include: { group: true, account: true } });
  const latest = new Map<string, (typeof sales)[number]>();
  for (const s of sales) {
    const k = `${s.service}|${s.scope}|${s.groupId ?? ""}|${s.accountId ?? ""}|${s.nationality}|${s.currency}`;
    if (!latest.has(k)) latest.set(k, s);
  }
  const alerts: string[] = [];
  for (const s of latest.values()) {
    const p = await db.purchasePrice.findFirst({ where: { service: s.service, nationality: s.nationality, currency: s.currency, active: true, effectiveFrom: { lte: now() } }, orderBy: { effectiveFrom: "desc" } });
    if (p && Number(s.amount) < Number(p.amount)) {
      const who = s.scope === "GROUP" ? `قروب «${s.group?.name}»` : s.scope === "AGENT" ? `الوكيل ${s.account?.name}` : s.scope === "PILGRIM" ? "سعر المعتمر" : "السعر الافتراضي";
      alerts.push(`${who}${s.service === "AE" ? " (الإمارات)" : ""} — ${s.nationality} بـ ${s.currency}: ${Number(s.amount)} أقل من الشراء ${Number(p.amount)}`);
    }
  }
  return alerts;
}
