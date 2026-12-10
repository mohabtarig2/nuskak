import "server-only";
import type { Prisma, VisaRequest } from "@prisma/client";
import { db } from "./db";
import { checkPhoto, mrzConfigured, readPassport, readReceipt, type PassportRead, type PhotoCheck } from "./mrz";
import { isoDate } from "./format";

/**
 * فحص المستندات قبل الإرسال:
 * - صلاحية الجواز (أقل مدة من الإعدادات)
 * - مطابقة البيانات المكتوبة لسطر MRZ في صورة الجواز
 * - الصورة الشخصية: المقاس، الوجه، الخلفية، الوضوح
 * الأخطاء (error) تمنع الإرسال، والتنبيهات (warn) للمراجعة فقط.
 * نتائج القراءة تُحفظ مع الملف (meta) فلا تتكرر.
 */
export type DocIssue = { level: "error" | "warn"; text: string };
export type ReceiptRead = { text: string; numbers: number[] };
type Meta = { passport?: PassportRead | null; photo?: PhotoCheck | null; receipt?: ReceiptRead | null; [k: string]: unknown };

const metaOf = (v: Prisma.JsonValue | null) => ((v && typeof v === "object" && !Array.isArray(v) ? v : {}) as Meta);

/** يقرأ نتيجة محفوظة، أو يحسبها مرة ويحفظها (compute=false: المحفوظ فقط) */
export async function fileMeta<K extends "passport" | "photo" | "receipt">(fileId: string | null | undefined, key: K, compute: boolean): Promise<Meta[K] | undefined> {
  if (!fileId) return undefined;
  const f = await db.storedFile.findUnique({ where: { id: fileId }, select: { meta: true, mime: true, purgedAt: true, ...(compute ? { data: true } : {}) } });
  if (!f || f.purgedAt) return undefined;
  const m = metaOf(f.meta);
  if (key in m || !compute || !mrzConfigured() || (!f.mime.startsWith("image/") && key !== "receipt")) return m[key] as Meta[K] | undefined;
  const data = Buffer.from((f as { data: Uint8Array }).data);
  let out: Meta[K] | null;
  if (key === "photo") out = (await checkPhoto(data, f.mime)) as Meta[K] | null;
  else if (key === "receipt") out = (await readReceipt(data, f.mime)) as Meta[K] | null;
  else {
    const nats = await db.nationality.findMany({ select: { code: true, nameAr: true } });
    out = (await readPassport(data, f.mime, Object.fromEntries(nats.map((n) => [n.code, n.nameAr])))) as Meta[K] | null;
  }
  if (out === null) return undefined; // الخدمة غير متاحة: نجرب في المرة الجاية
  await saveMeta(fileId, { [key]: out });
  return out;
}

export async function saveMeta(fileId: string, patch: Record<string, unknown>) {
  const f = await db.storedFile.findUnique({ where: { id: fileId }, select: { meta: true } });
  if (!f) return;
  await db.storedFile.update({ where: { id: fileId }, data: { meta: { ...metaOf(f.meta), ...patch } as Prisma.InputJsonValue } });
}

const norm = (v?: string | null) => (v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const words = (v?: string | null) => (v ?? "").toUpperCase().replace(/[^A-Z ]/g, " ").split(/\s+/).filter((w) => w.length > 1);
const d10 = (v?: Date | string | null) => (v ? (typeof v === "string" ? v : isoDate(v)) : "");

function addMonths(d: Date, n: number) {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

type R = Pick<VisaRequest, "passportFileId" | "photoFileId" | "passportNo" | "fullName" | "birthDate" | "passportExpiry" | "nationality" | "gender">;

export async function reviewDocs(r: R, opts: { minPassportMonths: number; compute: boolean }): Promise<DocIssue[]> {
  const out: DocIssue[] = [];
  const today = new Date(new Date().toISOString().slice(0, 10));

  // ١) صلاحية الجواز
  if (opts.minPassportMonths > 0 && r.passportExpiry && r.passportExpiry >= today && r.passportExpiry < addMonths(today, opts.minPassportMonths)) {
    out.push({ level: "error", text: `صلاحية الجواز أقل من ${opts.minPassportMonths} أشهر (ينتهي ${isoDate(r.passportExpiry)}). جدّد الجواز قبل التقديم.` });
  }

  // ٢) مطابقة MRZ
  const p = await fileMeta(r.passportFileId, "passport", opts.compute);
  if (p && Object.keys(p.fields).length) {
    const f = p.fields;
    const sure = (k: string) => p.valid && !p.unsure.includes(k);
    const cmp = (k: "passportNo" | "birthDate" | "passportExpiry", label: string, typed: string, read?: string) => {
      if (!read || !typed || typed === read) return;
      out.push({ level: sure(k) ? "error" : "warn", text: `${label} المكتوب (${typed}) يختلف عن المقروء من الجواز (${read}).` });
    };
    cmp("passportNo", "رقم الجواز", norm(r.passportNo), norm(f.passportNo) || undefined);
    cmp("birthDate", "تاريخ الميلاد", d10(r.birthDate), f.birthDate);
    cmp("passportExpiry", "تاريخ انتهاء الجواز", d10(r.passportExpiry), f.passportExpiry);
    if (f.nationality && r.nationality && f.nationality !== r.nationality) out.push({ level: "warn", text: `الجنسية المختارة (${r.nationality}) غير جنسية الجواز (${f.nationality}).` });
    if (f.gender && r.gender && f.gender !== r.gender) out.push({ level: "warn", text: "الجنس المختار يختلف عن المقروء من الجواز." });
    const typed = new Set(words(r.fullName));
    const missing = words(f.fullName).filter((w) => !typed.has(w) && ![...typed].some((t) => t.startsWith(w) || w.startsWith(t)));
    if (missing.length) out.push({ level: "warn", text: `الاسم المكتوب لا يحتوي كلمات من اسم الجواز: ${missing.join(" ")}.` });
  } else if (p && !Object.keys(p.fields).length) {
    out.push({ level: "warn", text: "ما قدرنا نقرأ سطر MRZ من صورة الجواز — راجع البيانات يدوياً وتأكد أن الصورة واضحة وكاملة." });
  }

  // ٣) الصورة الشخصية
  const ph = await fileMeta(r.photoFileId, "photo", opts.compute);
  if (ph) {
    if (ph.width < 200 || ph.height < 200) out.push({ level: "error", text: `الصورة الشخصية صغيرة جداً (${ph.width}×${ph.height}). المطلوب 200×200 بكسل على الأقل.` });
    if (ph.faces === 0) out.push({ level: "warn", text: "ما ظهر وجه واضح في الصورة الشخصية. لازم الوجه كامل ومن الأمام." });
    else if (ph.faces > 1) out.push({ level: "warn", text: "في الصورة الشخصية أكثر من وجه." });
    else if (ph.face_ratio < 0.25) out.push({ level: "warn", text: "الوجه صغير في الصورة الشخصية — قصّ الصورة على الرأس والكتفين." });
    if (ph.width > ph.height * 1.1) out.push({ level: "warn", text: "الصورة الشخصية بالعرض — المطلوب صورة طولية (رأس وكتفين)." });
    if (ph.bg_brightness < 170 || ph.bg_uniformity > 45) out.push({ level: "warn", text: "خلفية الصورة الشخصية غير بيضاء أو غير متجانسة. المطلوب خلفية بيضاء سادة." });
    if (ph.sharpness < 30) out.push({ level: "warn", text: "الصورة الشخصية غير واضحة (مهزوزة أو مضغوطة)." });
  }
  return out;
}
