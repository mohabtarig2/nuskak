import "server-only";
import type { ReceivingAccount, TopUp } from "@prisma/client";
import { db } from "./db";
import { fileMeta } from "./doc-checks";

/**
 * مطابقة إشعار الشحن آلياً قبل اعتماده:
 * المبلغ ظاهر في الإيصال؟ رقم حسابنا؟ رقم العملية؟ وهل الإيصال أو رقم العملية مكرر في شحنة سابقة؟
 * القراءة (OCR) تتم مرة وتُحفظ مع الملف.
 */
export type Check = { ok: boolean | null; text: string; href?: string };

const digits = (v?: string | null) => (v ?? "").replace(/\D/g, "");

/** شحنات أخرى (غير مرفوضة) بنفس الإيصال أو نفس رقم العملية */
export async function duplicates(t: Pick<TopUp, "id" | "receiptFileId" | "transferRef">) {
  const f = await db.storedFile.findUnique({ where: { id: t.receiptFileId }, select: { hash: true } });
  const sameFiles = f?.hash ? (await db.storedFile.findMany({ where: { hash: f.hash, id: { not: t.receiptFileId } }, select: { id: true } })).map((x) => x.id) : [];
  const or = [
    ...(sameFiles.length ? [{ receiptFileId: { in: sameFiles } }] : []),
    ...(t.transferRef ? [{ transferRef: t.transferRef }] : []),
  ];
  if (!or.length) return [];
  return db.topUp.findMany({ where: { id: { not: t.id }, status: { not: "REJECTED" }, OR: or }, include: { account: { select: { id: true, name: true } } }, take: 5 });
}

/** يرجع التحقق قبل الحفظ: رسالة المنع أو null */
export async function duplicateProblem(receiptFileId: string, transferRef: string | null) {
  const d = await duplicates({ id: "-", receiptFileId, transferRef });
  if (!d.length) return null;
  return transferRef && d.some((x) => x.transferRef === transferRef)
    ? `رقم العملية ${transferRef} مستخدم في إشعار شحن سابق. لو في خطأ تواصل مع قسم الحسابات.`
    : "هذا الإيصال رُفع من قبل في إشعار شحن آخر.";
}

export async function reconcile(t: TopUp & { receivingAccount: ReceivingAccount }, compute: boolean) {
  const checks: Check[] = [];
  const dups = await duplicates(t);
  for (const d of dups) {
    checks.push({ ok: false, text: `${d.transferRef && d.transferRef === t.transferRef ? "رقم العملية" : "نفس الإيصال"} مستخدم في شحنة ${d.status === "APPROVED" ? "معتمدة" : "معلّقة"} لـ ${d.account.name} (${Number(d.amount)} ${d.currency})`, href: `/admin/accounts/${d.account.id}` });
  }
  const r = await fileMeta(t.receiptFileId, "receipt", compute);
  if (!r) {
    checks.push({ ok: null, text: "ما اتقرأ الإيصال آلياً بعد — طابقه بالنظر." });
    return { checks, matched: false };
  }
  const pay = Number(t.payAmount);
  const hasAmount = r.numbers.some((n) => Math.abs(n - pay) < 0.01);
  checks.push(hasAmount ? { ok: true, text: `المبلغ ${pay} ${t.payCurrency} ظاهر في الإيصال` } : { ok: false, text: `ما لقينا المبلغ ${pay} ${t.payCurrency} في الإيصال${r.numbers.length ? ` (أرقام ظاهرة: ${r.numbers.filter((n) => n >= 10 && n < 1e7).slice(0, 6).join("، ")})` : ""}` });
  const textDigits = digits(r.text);
  const acc = [t.receivingAccount.iban, t.receivingAccount.accountNumber, t.receivingAccount.phone].map(digits).filter((d) => d.length >= 4);
  if (acc.length) {
    const hit = acc.some((d) => textDigits.includes(d.slice(-4)));
    checks.push(hit ? { ok: true, text: "آخر أرقام حسابنا ظاهرة في الإيصال" } : { ok: null, text: "رقم حسابنا ما ظاهر (بعض البنوك تخفيه) — تأكد من اسم المستفيد" });
  }
  const holder = t.receivingAccount.holderName.toUpperCase().split(/\s+/).filter((w) => w.length > 2);
  if (holder.length) {
    const up = r.text.toUpperCase();
    const n = holder.filter((w) => up.includes(w)).length;
    if (n >= Math.min(2, holder.length)) checks.push({ ok: true, text: "اسم المستفيد ظاهر في الإيصال" });
  }
  if (t.transferRef) {
    checks.push(textDigits.includes(digits(t.transferRef)) && digits(t.transferRef).length >= 4 || r.text.toUpperCase().includes(t.transferRef.toUpperCase())
      ? { ok: true, text: `رقم العملية ${t.transferRef} ظاهر في الإيصال` }
      : { ok: false, text: `رقم العملية ${t.transferRef} ما ظاهر في الإيصال` });
  }
  const matched = !dups.length && hasAmount && checks.every((c) => c.ok !== false);
  return { checks, matched };
}
