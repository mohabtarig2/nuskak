import "server-only";
import { createHash } from "node:crypto";
import { db } from "./db";
import { RuleError } from "./requests";

export const MAX_UPLOAD = 8 * 1024 * 1024;
export const IMG = ["image/jpeg", "image/png", "image/webp"];
export const DOC = [...IMG, "application/pdf"];

/** يتحقق من الملف ويحفظه. يرجع السجل المحفوظ */
export async function storeFile(f: File, opts: { ownerId: string | null; label: string; pdf?: boolean }) {
  const allowed = opts.pdf ? DOC : IMG;
  if (!allowed.includes(f.type)) throw new RuleError(`${opts.label}: الصيغ المسموحة ${opts.pdf ? "JPG أو PNG أو PDF" : "JPG أو PNG"}.`);
  if (f.size > MAX_UPLOAD) throw new RuleError(`${opts.label}: الحجم الأقصى 8 ميجابايت.`);
  const data = Buffer.from(await f.arrayBuffer());
  return db.storedFile.create({
    data: { name: (f.name || "file").slice(0, 200), mime: f.type, size: f.size, data, ownerId: opts.ownerId, hash: createHash("sha256").update(data).digest("hex") },
    select: { id: true, name: true, mime: true, size: true },
  });
}

/** رفع مباشر من الفورم (احتياطي لو المتصفح ما رفع مسبقاً) */
export async function saveUpload(f: FormDataEntryValue | null, opts: { ownerId?: string | null; label: string; pdf?: boolean; required?: boolean }) {
  if (!(f instanceof File) || f.size === 0) {
    if (opts.required) throw new RuleError(`ارفع ${opts.label}.`);
    return null;
  }
  return (await storeFile(f, { ownerId: opts.ownerId ?? null, label: opts.label, pdf: opts.pdf })).id;
}

/**
 * يستلم معرّف ملف رُفع مسبقاً عبر /api/upload ويتحقق أنه يخص الرافع.
 * owner: مالك الملف وقت الرفع (حساب الرافع، أو null للإدارة والزوار).
 * moveTo: ينقل الملكية (مثلاً ملف تأشيرة رفعه المورّد ← يصبح ملك العميل).
 */
export async function claimUpload(v: FormDataEntryValue | null, opts: { owner: string | null; label: string; pdf?: boolean; required?: boolean; moveTo?: string | null; maxAgeHours?: number }) {
  const id = typeof v === "string" ? v.trim() : "";
  if (!id) {
    if (opts.required) throw new RuleError(`ارفع ${opts.label}.`);
    return null;
  }
  const f = await db.storedFile.findUnique({ where: { id }, select: { id: true, ownerId: true, mime: true, createdAt: true } });
  if (!f || f.ownerId !== opts.owner) throw new RuleError(`${opts.label}: الملف غير موجود. ارفعه مرة أخرى.`);
  if (opts.maxAgeHours && Date.now() - f.createdAt.getTime() > opts.maxAgeHours * 36e5) throw new RuleError(`${opts.label}: انتهت صلاحية الرفع. ارفعه مرة أخرى.`);
  if (!(opts.pdf ? DOC : IMG).includes(f.mime)) throw new RuleError(`${opts.label}: صيغة غير مسموحة.`);
  if (opts.moveTo !== undefined && opts.moveTo !== f.ownerId) await db.storedFile.update({ where: { id }, data: { ownerId: opts.moveTo } });
  return id;
}

/** يقبل الطريقتين: معرّف مرفوع مسبقاً (name) أو ملف خام (name + "File") */
export async function takeFile(fd: FormData, name: string, opts: { owner: string | null; label: string; pdf?: boolean; required?: boolean; moveTo?: string | null; maxAgeHours?: number }) {
  const raw = fd.get(`${name}File`);
  if (raw instanceof File && raw.size > 0) return saveUpload(raw, { ownerId: opts.moveTo !== undefined ? opts.moveTo : opts.owner, label: opts.label, pdf: opts.pdf });
  return claimUpload(fd.get(name), opts);
}
