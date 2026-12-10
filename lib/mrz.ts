import "server-only";

/**
 * قراءة سطري MRZ من صورة الجواز عبر خدمة mrz-service (PassportEye + Tesseract)
 * داخل الخادم نفسه — صور الجوازات لا تخرج لأي جهة خارجية.
 */
const URL_ = (process.env.MRZ_SERVICE_URL || "").replace(/\/$/, "");

// ISO 3166 alpha-3 (في الجواز) ← alpha-2 (رموز الجنسيات عندنا)
const ISO3: Record<string, string> = {
  SDN: "SD", EGY: "EG", YEM: "YE", ERI: "ER", ETH: "ET", SOM: "SO", TCD: "TD", NGA: "NG", PAK: "PK", IND: "IN", BGD: "BD", IDN: "ID",
  SSD: "SS", LBY: "LY", TUN: "TN", DZA: "DZ", MAR: "MA", MRT: "MR", JOR: "JO", SYR: "SY", LBN: "LB", IRQ: "IQ", PSE: "PS", SAU: "SA",
  ARE: "AE", KWT: "KW", QAT: "QA", BHR: "BH", OMN: "OM", TUR: "TR", AFG: "AF", MYS: "MY", NER: "NE", MLI: "ML", SEN: "SN", GMB: "GM",
  GIN: "GN", KEN: "KE", UGA: "UG", TZA: "TZ", DJI: "DJ", COM: "KM", GBR: "GB", USA: "US", CAN: "CA", AUS: "AU", DEU: "DE", FRA: "FR",
};

export type PassportRead = {
  valid: boolean;
  fields: Partial<Record<"fullName" | "passportNo" | "nationality" | "birthDate" | "gender" | "passportExpiry" | "issuer" | "birthPlace" | "passportIssuedAt", string>>;
  unsure: string[];
};

function yymmdd(v: string | null | undefined, kind: "birth" | "expiry") {
  if (!v || !/^\d{6}$/.test(v)) return null;
  const yy = Number(v.slice(0, 2));
  const now = new Date().getFullYear() % 100;
  const year = kind === "expiry" ? 2000 + yy : yy > now ? 1900 + yy : 2000 + yy;
  const mm = v.slice(2, 4), dd = v.slice(4, 6);
  if (Number(mm) < 1 || Number(mm) > 12 || Number(dd) < 1 || Number(dd) > 31) return null;
  return `${year}-${mm}-${dd}`;
}

/** مسافة التحرير بين كلمتين (لتجاوز أخطاء القراءة البسيطة) */
function lev(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = t;
    }
  }
  return d[b.length];
}
// الكلمة المقصوصة في MRZ هي آخر الأسماء الأولى، فتقع في وسط الاسم بعد ترتيبه — نقبلها كبداية كلمة
const sameWord = (m: string, v: string) =>
  m === v || lev(m, v) <= Math.max(1, Math.floor(m.length / 5)) || (m.length >= 4 && v.startsWith(m));

/**
 * الاسم من نص الصفحة يُقبل فقط إذا طابق كلمات اسم MRZ بالترتيب (مع سماح لخطأ قراءة بسيط
 * ولكلمة مقصوصة) — فيكمّل الاسم المقصوص ويصحّح أخطاء MRZ دون أن يخترع اسماً.
 */
function fullerName(mrzWords: string[], vizName: string): string | null {
  // حرف منفرد في نص الصفحة غالباً شائبة من OCR (ظل أو ختم)، لا جزء من الاسم
  const v = vizName.split(" ").filter((w) => w.length > 1);
  if (!mrzWords.length || v.length < mrzWords.length || v.length < 2) return null;
  let j = 0;
  for (let i = 0; i < mrzWords.length; i++) {
    while (j < v.length && !sameWord(mrzWords[i], v[j])) j++;
    if (j === v.length) return null;
    j++;
  }
  return v.join(" ");
}

const latin = (v?: string | null) => (v ?? "").replace(/[^A-Z' -]/gi, "").replace(/\s+/g, " ").trim().toUpperCase();

export function mrzConfigured() {
  return !!URL_;
}

export async function readPassport(data: Buffer, mime: string, natNames: Record<string, string>): Promise<PassportRead | null> {
  if (!URL_ || !mime.startsWith("image/")) return null;
  const body = JSON.stringify({ image_base64: data.toString("base64"), mime_type: mime });
  let res: Response | null = null;
  // محاولة ثانية: uvicorn يغلق الاتصالات الخاملة بعد 5 ثوانٍ، فقد يفشل أول طلب على اتصال قديم
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try {
      res = await fetch(`${URL_}/read`, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(60000) });
    } catch (e) {
      if ((e as Error).name === "TimeoutError") return null;
    }
  }
  if (!res?.ok) return null;
  const r = (await res.json()) as {
    found: boolean; valid: boolean; checks?: Record<string, boolean>;
    fields?: { issuing_country?: string; surname?: string; given_names?: string; passport_number?: string; nationality?: string; date_of_birth?: string; sex?: string; expiration_date?: string; mrz_line_1?: string };
    viz?: { full_name?: string; place_of_birth?: string; place_of_issue?: string; date_of_issue?: string };
  };
  if (!r.found || !r.fields) return { valid: false, fields: {}, unsure: [] };
  const f = r.fields;
  const out: PassportRead["fields"] = {};
  const viz = r.viz ?? {};
  const name = latin([f.given_names, f.surname].filter(Boolean).join(" "));
  // سطر الاسم في MRZ ممتلئ لآخره = الاسم غالباً مقصوص
  const l1 = (f.mrz_line_1 ?? "").replace(/\s/g, "");
  const truncated = l1.length >= 44 && !l1.endsWith("<");
  // الاسم في MRZ كامل إذا انتهى السطر بـ < : هو المرجع، ونص الصفحة لا يُستعمل إلا لإكمال اسم مقصوص
  const full = truncated ? fullerName(name.split(" ").filter(Boolean), latin(viz.full_name)) : null;
  // ما قدرنا نكمّل اسماً مقصوصاً ← يراجعه المدخل
  const nameUnsure = truncated && !full;
  if (full) out.fullName = full;
  else if (name) out.fullName = name;
  const no = (f.passport_number ?? "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  if (no) out.passportNo = no;
  const nat = ISO3[(f.nationality ?? "").toUpperCase()];
  if (nat) out.nationality = nat;
  const issuing = ISO3[(f.issuing_country ?? "").toUpperCase()];
  const poi = latin(viz.place_of_issue);
  if (poi) out.issuer = poi;
  else if (issuing) out.issuer = natNames[issuing] ?? issuing;
  const pob = latin(viz.place_of_birth);
  if (pob) out.birthPlace = pob;
  const bd = yymmdd(f.date_of_birth, "birth");
  if (bd) out.birthDate = bd;
  const ex = yymmdd(f.expiration_date, "expiry");
  if (ex) out.passportExpiry = ex;
  if (f.sex === "M" || f.sex === "F") out.gender = f.sex;
  // تاريخ الإصدار مقبول فقط إذا كان بين الميلاد والانتهاء وليس في المستقبل
  const di = viz.date_of_issue;
  if (di && /^\d{4}-\d{2}-\d{2}$/.test(di) && di <= new Date().toISOString().slice(0, 10) && (!bd || di > bd) && (!ex || di < ex)) out.passportIssuedAt = di;
  const c = r.checks ?? {};
  const unsure = [
    ...(c.number === false ? ["passportNo"] : []),
    ...(c.date_of_birth === false ? ["birthDate"] : []),
    ...(c.expiration_date === false ? ["passportExpiry"] : []),
    ...(nameUnsure ? ["fullName"] : []),
    // من نص الصفحة: بلا أرقام تحقق، فتُراجع دائماً
    ...(poi ? ["issuer"] : []),
    ...(out.birthPlace ? ["birthPlace"] : []),
    ...(out.passportIssuedAt ? ["passportIssuedAt"] : []),
  ];
  return { valid: !!r.valid, fields: out, unsure };
}

/** رقم التأشيرة وتاريخاها من ملف التأشيرة (PDF أو صورة). null = الخدمة غير متاحة */
export async function readVisa(data: Buffer, mime: string): Promise<{ visaNumber?: string; visaApplicationNo?: string; visaIssuedAt?: string; visaExpiresAt?: string } | null> {
  if (!URL_) return null;
  try {
    const res = await fetch(`${URL_}/visa`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: data.toString("base64"), mime_type: mime }), signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return null;
    const r = (await res.json()) as { fields?: { visa_number?: string; application_no?: string; issued_at?: string; expires_at?: string } };
    const f = r.fields ?? {};
    const out: { visaNumber?: string; visaApplicationNo?: string; visaIssuedAt?: string; visaExpiresAt?: string } = {};
    if (f.visa_number) out.visaNumber = f.visa_number;
    if (f.application_no) out.visaApplicationNo = f.application_no;
    if (f.issued_at) out.visaIssuedAt = f.issued_at;
    if (f.expires_at) out.visaExpiresAt = f.expires_at;
    return out;
  } catch {
    return null;
  }
}

/** الصورة الشخصية مقصوصة من صورة الجواز. null = الخدمة غير متاحة، false = ما في وجه واضح */
export async function cropFace(data: Buffer, mime: string): Promise<Buffer | false | null> {
  if (!URL_) return null;
  if (!mime.startsWith("image/")) return false;
  try {
    const res = await fetch(`${URL_}/face`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: data.toString("base64"), mime_type: mime }), signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return null;
    const r = (await res.json()) as { found?: boolean; image_base64?: string };
    return r.found && r.image_base64 ? Buffer.from(r.image_base64, "base64") : false;
  } catch {
    return null;
  }
}

async function post<T>(path: string, data: Buffer, mime: string, ms = 30000): Promise<T | null> {
  if (!URL_) return null;
  try {
    const res = await fetch(`${URL_}${path}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_base64: data.toString("base64"), mime_type: mime }), signal: AbortSignal.timeout(ms),
    });
    if (!res.ok) return null;
    const r = (await res.json()) as T & { ok?: boolean };
    return r.ok === false ? null : r;
  } catch {
    return null;
  }
}

export type PhotoCheck = { width: number; height: number; faces: number; face_ratio: number; bg_brightness: number; bg_uniformity: number; sharpness: number };
/** فحص الصورة الشخصية. null = الخدمة غير متاحة أو الملف ليس صورة */
export async function checkPhoto(data: Buffer, mime: string) {
  if (!mime.startsWith("image/")) return null;
  return post<PhotoCheck>("/photo_check", data, mime);
}

/** نص إيصال التحويل والأرقام الظاهرة فيه */
export async function readReceipt(data: Buffer, mime: string) {
  return post<{ text: string; numbers: number[] }>("/receipt", data, mime, 45000);
}
