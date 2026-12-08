import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { db } from "./db";
import type { Settings } from "./settings";

/** آخر سعر معتمد للجنيه: السعر المعتمد = سعر المرجع × (1 + هامش الأمان) */
export async function currentRate(base: string, s: Settings) {
  const r = await db.exchangeRate.findFirst({ where: { base, quote: "SDG" }, orderBy: { createdAt: "desc" } });
  if (!r) return { usable: false as const, rate: null, row: null };
  const fresh = Date.now() - r.createdAt.getTime() < s.sdgStaleHours * 36e5;
  return { usable: fresh, rate: Number(r.rate), row: r };
}

const sign = (s: string) => createHmac("sha256", process.env.SESSION_SECRET ?? "dev").update(s).digest("base64url");

/** تثبيت السعر للوكيل: توقيع خادم حتى لا يُعدَّل السعر من المتصفح */
export function makeLock(accountId: string, rateId: string, lockedAt: number) {
  return `${rateId}.${lockedAt}.${sign(`${accountId}|${rateId}|${lockedAt}`)}`;
}

/** يرجع السعر المثبّت إن كان صالحاً، وإلا null (يُعاد الحساب بالسعر الجديد) */
export async function readLock(token: string, accountId: string, s: Settings) {
  const [rateId, at, sig] = token.split(".");
  if (!rateId || !at || !sig) return null;
  const good = sign(`${accountId}|${rateId}|${at}`);
  if (good.length !== sig.length || !timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  const lockedAt = Number(at);
  const until = lockedAt + s.sdgLockHours * 36e5;
  if (until < Date.now()) return null;
  // الأدمن ألغى تثبيت كل الأسعار المعلّقة
  const unlocked = await db.setting.findUnique({ where: { key: "sdgUnlockedAt" } });
  if (unlocked && Number(unlocked.value) > lockedAt) return null;
  const row = await db.exchangeRate.findUnique({ where: { id: rateId } });
  return row ? { rate: Number(row.rate), until: new Date(until) } : null;
}
