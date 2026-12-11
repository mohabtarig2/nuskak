import "server-only";
import { createHash, randomInt } from "node:crypto";
import { Prisma, type RequestStatus } from "@prisma/client";
import { db } from "./db";
import { REQUEST_FILE_KEYS } from "./services";

/**
 * الخصوصية: حذف صور الجوازات والهويات والصور الشخصية تلقائياً بعد مدة من انتهاء الطلب.
 * التشغيل والتعديل والإيقاف يحتاج كلمة مرور المدير + رمز يصل لبريده.
 * الحذف يمسح محتوى الملف فقط (السجل يبقى: الاسم والتاريخ)، والطلب نفسه يبقى بكل بياناته النصية.
 */
export type PrivacyCfg = { enabled: boolean; months: number; includeVisa: boolean; includeExtra: boolean; changedBy?: string; changedAt?: string; lastRunAt?: string; lastPurged?: number };
export const PRIVACY_DEFAULT: PrivacyCfg = { enabled: false, months: 6, includeVisa: false, includeExtra: true };
const KEY = "privacy";
const OTP = "privacy.otp";
const DONE: RequestStatus[] = ["approved", "rejected", "cancelled"];

export async function getPrivacy(): Promise<PrivacyCfg> {
  const r = await db.setting.findUnique({ where: { key: KEY } });
  return { ...PRIVACY_DEFAULT, ...((r?.value as Partial<PrivacyCfg>) ?? {}) };
}
async function setPrivacy(v: PrivacyCfg) {
  await db.setting.upsert({ where: { key: KEY }, create: { key: KEY, value: v as never }, update: { value: v as never } });
}

const h = (code: string, userId: string) => createHash("sha256").update(`${userId}:${code}:${process.env.SESSION_SECRET ?? ""}`).digest("hex");

/** رمز من 6 أرقام صالح 10 دقائق لنفس المدير */
export async function issueOtp(userId: string) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const v = { hash: h(code, userId), userId, exp: Date.now() + 10 * 60e3, tries: 0 };
  await db.setting.upsert({ where: { key: OTP }, create: { key: OTP, value: v }, update: { value: v } });
  return code;
}

export async function checkOtp(userId: string, code: string): Promise<string | null> {
  const r = await db.setting.findUnique({ where: { key: OTP } });
  const v = r?.value as { hash: string; userId: string; exp: number; tries: number } | undefined;
  if (!v || v.userId !== userId || v.exp < Date.now()) return "الرمز منتهي أو غير موجود. اطلب رمزاً جديداً.";
  if (v.tries >= 5) return "محاولات كثيرة. اطلب رمزاً جديداً.";
  if (v.hash !== h(code.replace(/\D/g, ""), userId)) {
    await db.setting.update({ where: { key: OTP }, data: { value: { ...v, tries: v.tries + 1 } } });
    return "الرمز غير صحيح.";
  }
  await db.setting.delete({ where: { key: OTP } });
  return null;
}

export async function savePrivacy(patch: Pick<PrivacyCfg, "enabled" | "months" | "includeVisa" | "includeExtra">, by: string) {
  const cur = await getPrivacy();
  await setPrivacy({ ...cur, ...patch, changedBy: by, changedAt: new Date().toISOString() });
}

function cutoff(months: number) {
  const d = new Date();
  d.setMonth(d.getMonth() - months);
  return d;
}

/** مستندات المتقدم (كل ملفات الطلب ما عدا التأشيرة) */
const DOC_KEYS = REQUEST_FILE_KEYS.filter((k) => k !== "visaFileId");
const DOC_SELECT = Object.fromEntries(DOC_KEYS.map((k) => [k, true])) as Record<(typeof DOC_KEYS)[number], true>;

/** الملفات التي ستُحذف الآن بالإعدادات المعطاة */
export async function purgeCandidates(cfg: Pick<PrivacyCfg, "months" | "includeVisa" | "includeExtra">) {
  const before = cutoff(cfg.months);
  // الطلب منتهٍ، وآخر تحديث له قبل المدة، والتأشيرة (إن وجدت) انتهت قبل المدة
  const reqs = await db.visaRequest.findMany({
    where: { status: { in: DONE }, updatedAt: { lt: before }, OR: [{ visaExpiresAt: null }, { visaExpiresAt: { lt: before } }] },
    select: { ...DOC_SELECT, visaFileId: true, extraFiles: { select: { fileId: true } } },
  });
  const ids = new Set<string>();
  for (const r of reqs) {
    for (const id of [...DOC_KEYS.map((k) => r[k]), cfg.includeVisa ? r.visaFileId : null]) if (id) ids.add(id);
    if (cfg.includeExtra) for (const x of r.extraFiles) if (x.fileId) ids.add(x.fileId);
  }
  if (!ids.size) return [];
  // ملف مستعمل في طلب مفتوح (مسودة منسوخة مثلاً) لا يُحذف
  const all = [...ids];
  const live = await db.visaRequest.findMany({
    where: { status: { notIn: DONE }, OR: REQUEST_FILE_KEYS.map((k) => ({ [k]: { in: all } })) },
    select: { ...DOC_SELECT, visaFileId: true },
  });
  for (const l of live) for (const id of Object.values(l)) if (id) ids.delete(id);
  const files = await db.storedFile.findMany({ where: { id: { in: [...ids] }, purgedAt: null }, select: { id: true, size: true } });
  return files;
}

export async function runPurge(force = false) {
  const cfg = await getPrivacy();
  if (!cfg.enabled) return 0;
  if (!force && cfg.lastRunAt && Date.now() - new Date(cfg.lastRunAt).getTime() < 20 * 36e5) return 0;
  const files = await purgeCandidates(cfg);
  for (let i = 0; i < files.length; i += 200) {
    await db.storedFile.updateMany({ where: { id: { in: files.slice(i, i + 200).map((f) => f.id) } }, data: { data: new Uint8Array(0), size: 0, meta: Prisma.DbNull, purgedAt: new Date() } });
  }
  await setPrivacy({ ...(await getPrivacy()), lastRunAt: new Date().toISOString(), lastPurged: files.length });
  if (files.length) console.log(`[privacy] حُذف محتوى ${files.length} ملفاً`);
  return files.length;
}
