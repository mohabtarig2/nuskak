import "server-only";
import { db } from "./db";
import { RuleError } from "./requests";

const MAX = 8 * 1024 * 1024;
const IMG = ["image/jpeg", "image/png", "image/webp"];
const DOC = [...IMG, "application/pdf"];

export async function saveUpload(f: FormDataEntryValue | null, opts: { ownerId?: string | null; label: string; pdf?: boolean; required?: boolean }) {
  if (!(f instanceof File) || f.size === 0) {
    if (opts.required) throw new RuleError(`ارفع ${opts.label}.`);
    return null;
  }
  const allowed = opts.pdf ? DOC : IMG;
  if (!allowed.includes(f.type)) throw new RuleError(`${opts.label}: الصيغ المسموحة ${opts.pdf ? "JPG أو PNG أو PDF" : "JPG أو PNG"}.`);
  if (f.size > MAX) throw new RuleError(`${opts.label}: الحجم الأقصى 8 ميجابايت.`);
  const data = Buffer.from(await f.arrayBuffer());
  const row = await db.storedFile.create({ data: { name: f.name.slice(0, 200), mime: f.type, size: f.size, data, ownerId: opts.ownerId ?? null } });
  return row.id;
}
