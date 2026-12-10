import "server-only";
import { db } from "./db";
import { RuleError } from "./requests";
import { storeFile } from "./files";

/** يحفظ شعار الحساب (صورة فقط، 2 ميجا كحد أقصى) ويحذف القديم */
export async function setAccountLogo(accountId: string, f: FormDataEntryValue | null) {
  if (!(f instanceof File) || f.size === 0) throw new RuleError("اختر صورة الشعار.");
  if (f.size > 2 * 1024 * 1024) throw new RuleError("الشعار: الحجم الأقصى 2 ميجابايت.");
  const saved = await storeFile(f, { ownerId: accountId, label: "الشعار" });
  const old = await db.account.findUnique({ where: { id: accountId }, select: { logoFileId: true } });
  await db.account.update({ where: { id: accountId }, data: { logoFileId: saved.id } });
  if (old?.logoFileId) await db.storedFile.delete({ where: { id: old.logoFileId } }).catch(() => {});
}

export async function removeAccountLogo(accountId: string) {
  const old = await db.account.findUnique({ where: { id: accountId }, select: { logoFileId: true } });
  if (!old?.logoFileId) return;
  await db.account.update({ where: { id: accountId }, data: { logoFileId: null } });
  await db.storedFile.delete({ where: { id: old.logoFileId } }).catch(() => {});
}

export type NoteSource = { name: string; logo: string | null };

/**
 * لإشعارات الإدارة: من أي وكيل جاء الإشعار؟ يُستنتج من رابطه
 * (/admin/requests/:id ← صاحب الطلب، /admin/accounts/:id، /admin/topups?account=:id)
 */
export async function noteSources(rows: { id: string; link: string | null }[]): Promise<Record<string, NoteSource>> {
  const reqOf = new Map<string, string>(), accOf = new Map<string, string>();
  for (const r of rows) {
    const l = r.link ?? "";
    const m = l.match(/^\/admin\/requests\/([^/?#]+)/);
    if (m) { reqOf.set(r.id, m[1]); continue; }
    const a = l.match(/^\/admin\/(?:accounts|suppliers)\/([^/?#]+)/) ?? l.match(/[?&]account=([^&#]+)/);
    if (a) accOf.set(r.id, a[1]);
  }
  if (!reqOf.size && !accOf.size) return {};
  const reqs = reqOf.size ? await db.visaRequest.findMany({ where: { id: { in: [...new Set(reqOf.values())] } }, select: { id: true, accountId: true } }) : [];
  const reqAcc = new Map(reqs.map((r) => [r.id, r.accountId]));
  for (const [nid, rid] of reqOf) { const acc = reqAcc.get(rid); if (acc) accOf.set(nid, acc); }
  const accs = await db.account.findMany({ where: { id: { in: [...new Set(accOf.values())] } }, select: { id: true, name: true, logoFileId: true } });
  const byId = new Map(accs.map((a) => [a.id, { name: a.name, logo: a.logoFileId ? `/api/files/${a.logoFileId}` : null }]));
  const out: Record<string, NoteSource> = {};
  for (const [nid, aid] of accOf) { const s = byId.get(aid); if (s) out[nid] = s; }
  return out;
}
