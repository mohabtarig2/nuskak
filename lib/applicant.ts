import "server-only";
import { Prisma } from "@prisma/client";
import { RETURNABLE_FIELDS, RuleError } from "./requests";
import { takeFile } from "./files";
import { intlPhone, PHONE_ERROR } from "./phone";
import { parseDate, str } from "./format";
import { AE_FILES, cleanEid, EID_ERROR, EMIRATES, isService } from "./services";

/**
 * يقرأ بيانات المتقدم من الفورم. allowed = الحقول المسموح تعديلها (عند الإرجاع).
 * issues: لو أُعطيت، الحقل الغلط يُتجاهل وتُضاف رسالته هنا بدل ما يوقف كل شي —
 * فيُحفظ الباقي (والملفات المرفوعة) ولا يضطر المستخدم يعيد البيانات من الأول.
 */
export async function readApplicant(fd: FormData, ownerId: string | null, allowed?: string[], moveTo?: string, issues?: string[]) {
  const ok = (k: string) => !allowed || allowed.includes(k);
  const data: Prisma.VisaRequestUpdateInput = {};
  const bad = (msg: string) => { if (!issues) throw new RuleError(msg); issues.push(msg); };
  const file = async (name: string, opts: Parameters<typeof takeFile>[2]) => {
    try { return await takeFile(fd, name, opts); } catch (e) { if (e instanceof RuleError && issues) { issues.push(e.message); return null; } throw e; }
  };
  const text = (k: "fullName" | "passportNo" | "birthPlace" | "issuer" | "occupation" | "maritalStatus" | "email" | "phone" | "gender") => {
    if (!ok(k) || !fd.has(k)) return;
    let v = str(fd.get(k));
    if (k === "fullName") v = v.toUpperCase().replace(/\s+/g, " ");
    if (k === "passportNo") v = v.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (k === "email") v = v.toLowerCase();
    (data as Record<string, unknown>)[k] = v;
  };
  (["fullName", "passportNo", "birthPlace", "issuer", "occupation", "maritalStatus", "email", "phone", "gender"] as const).forEach(text);
  for (const k of ["birthDate", "passportIssuedAt", "passportExpiry"] as const) if (ok(k) && fd.has(k)) (data as Record<string, unknown>)[k] = parseDate(fd.get(k));
  if (!allowed && fd.has("nationality")) data.nationality = str(fd.get("nationality"));
  if (ok("passportFileId")) {
    const id = await file("passportFileId", { owner: ownerId, label: "صورة صفحة الجواز", pdf: true, ...(moveTo ? { moveTo } : {}) });
    if (id) data.passportFileId = id;
  }
  if (ok("photoFileId")) {
    const id = await file("photoFileId", { owner: ownerId, label: "الصورة الشخصية", ...(moveTo ? { moveTo } : {}) });
    if (id) data.photoFileId = id;
  }
  // الضامن (لسند نفاذ)
  if (ok("guarantorIdNo") && fd.has("guarantorIdNo")) {
    const v = toLatinDigits(str(fd.get("guarantorIdNo"))).replace(/\D/g, "");
    if (v && !/^[12]\d{9}$/.test(v)) bad("رقم هوية/إقامة الضامن: 10 أرقام تبدأ بـ 1 (مواطن) أو 2 (مقيم).");
    else data.guarantorIdNo = v || null;
  }
  if (ok("guarantorPhone") && fd.has("guarantorPhone")) {
    const v = saudiMobile(str(fd.get("guarantorPhone")));
    if (v === false) bad("جوال الضامن: رقم سعودي مثل 05XXXXXXXX (المربوط بالإقامة في أبشر).");
    else data.guarantorPhone = v;
  }
  if (ok("guarantorIdFileId")) {
    const id = await file("guarantorIdFileId", { owner: ownerId, label: "صورة هوية الضامن", pdf: true, ...(moveTo ? { moveTo } : {}) });
    if (id) data.guarantorIdFileId = id;
  }
  // مقيم الإمارات: الهوية الإماراتية والمستندات
  if (!allowed && isService(fd.get("service"))) data.service = fd.get("service") as "SD" | "AE";
  if (ok("eidNo") && fd.has("eidNo")) {
    const v = cleanEid(str(fd.get("eidNo")));
    if (v === false) bad(EID_ERROR);
    else data.eidNo = v;
  }
  if (ok("eidExpiry") && fd.has("eidExpiry")) data.eidExpiry = parseDate(fd.get("eidExpiry"));
  if (ok("emirate") && fd.has("emirate")) { const v = str(fd.get("emirate")); data.emirate = EMIRATES.includes(v) ? v : null; }
  for (const f of AE_FILES) {
    if (!ok(f.key)) continue;
    const id = await file(f.key, { owner: ownerId, label: f.label, pdf: true, ...(moveTo ? { moveTo } : {}) });
    if (id) (data as Record<string, unknown>)[f.key] = id;
  }
  if (fd.has("clientMark")) data.clientMark = str(fd.get("clientMark")).slice(0, 80) || null;
  if (data.phone) {
    const p = intlPhone(data.phone);
    if (p === false) { bad("رقم هاتف المتقدم: " + PHONE_ERROR); if (issues) delete data.phone; }
    else data.phone = p;
  }
  if (data.passportNo !== undefined && data.passportNo && !/^[A-Z0-9]{5,15}$/.test(String(data.passportNo))) { bad("رقم الجواز: من 5 إلى 15 حرفاً ورقماً لاتينياً."); if (issues) delete data.passportNo; }
  if (data.fullName !== undefined && data.fullName && !/^[A-Z' -]+$/.test(String(data.fullName))) { bad("الاسم الكامل بالأحرف اللاتينية كما في الجواز."); if (issues) delete data.fullName; }
  return data;
}

/** مصدر البيانات: ocr للحقول المقروءة من الجواز (وأكّدها المستخدم)، manual للباقي */
export function sources(fd: FormData, prev?: unknown, changed?: string[]) {
  const out: Record<string, string> = { ...((prev as Record<string, string>) ?? {}) };
  const ocr = fd.get("ocr_confirm") === "true" ? str(fd.get("ocrFields")).split(",").filter(Boolean) : [];
  for (const k of changed ?? Object.keys(RETURNABLE_FIELDS).concat("nationality")) out[k] = ocr.includes(k) ? "ocr" : "manual";
  for (const k of ocr) out[k] = "ocr";
  return out;
}

export function readElig(fd: FormData, byName: string, agencyName: string | null) {
  const b = (k: string) => (fd.get(k) === "true" ? true : fd.get(k) === "false" ? false : null);
  return {
    eligDeported: b("elig_deported"),
    eligActiveVisa: b("elig_activeVisa"),
    eligAck: fd.get("elig_ack") === "true",
    eligAt: new Date(),
    eligByName: byName,
    eligAgencyName: agencyName,
  };
}


/** أرقام عربية/فارسية ← لاتينية */
export function toLatinDigits(s: string) {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
}

/** جوال سعودي ← 05XXXXXXXX. فاضي = null، غير صالح = false */
export function saudiMobile(raw: string): string | null | false {
  let d = toLatinDigits(raw).replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00966")) d = d.slice(5);
  else if (d.startsWith("966")) d = d.slice(3);
  if (d.startsWith("5") && d.length === 9) d = "0" + d;
  return /^05\d{8}$/.test(d) ? d : false;
}
