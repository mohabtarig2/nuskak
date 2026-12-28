import { Prisma, type LedgerType } from "@prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient;

/** قفل على مستوى الحساب داخل المعاملة لمنع الخصم المزدوج */
export async function lockAccount(tx: Tx, accountId: string) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${accountId}))`;
}

export async function balanceOf(tx: Tx | typeof db, accountId: string, currency: string) {
  const r = await tx.ledgerEntry.aggregate({ where: { accountId, currency }, _sum: { amount: true } });
  return Number(r._sum.amount ?? 0);
}

export async function balances(accountId: string) {
  const rows = await db.ledgerEntry.groupBy({ by: ["currency"], where: { accountId }, _sum: { amount: true } });
  const pending = await db.topUp.groupBy({ by: ["currency"], where: { accountId, status: "PENDING" }, _sum: { amount: true } });
  const out: Record<string, { amount: number; pending: number }> = { SAR: { amount: 0, pending: 0 }, AED: { amount: 0, pending: 0 } };
  for (const r of rows) out[r.currency] = { amount: Number(r._sum.amount ?? 0), pending: 0 };
  for (const p of pending) (out[p.currency] ??= { amount: 0, pending: 0 }).pending = Number(p._sum.amount ?? 0);
  return Object.entries(out).map(([currency, v]) => ({ currency, ...v }));
}

export async function addEntry(
  tx: Tx,
  e: { accountId: string; currency: string; amount: number | Prisma.Decimal; type: LedgerType; actorName: string; requestId?: string; topupId?: string; ferryId?: string; note?: string },
) {
  return tx.ledgerEntry.create({ data: { ...e, amount: new Prisma.Decimal(e.amount.toString()) } });
}

export const LEDGER_LABELS: Record<LedgerType, string> = {
  TOPUP: "شحن رصيد",
  CHARGE: "خصم طلب",
  REFUND: "استرجاع",
  COMPENSATION: "تعويض",
  ADJUSTMENT: "تسوية",
  PURCHASE: "سعر شراء طلب",
  PAYMENT: "دفعة للمورّد",
};
