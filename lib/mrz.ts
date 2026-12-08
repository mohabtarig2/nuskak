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
  fields: Partial<Record<"fullName" | "passportNo" | "nationality" | "birthDate" | "gender" | "passportExpiry" | "issuer", string>>;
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
      res = await fetch(`${URL_}/read`, { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: AbortSignal.timeout(25000) });
    } catch (e) {
      if ((e as Error).name === "TimeoutError") return null;
    }
  }
  if (!res?.ok) return null;
  const r = (await res.json()) as {
    found: boolean; valid: boolean; checks?: Record<string, boolean>;
    fields?: { issuing_country?: string; surname?: string; given_names?: string; passport_number?: string; nationality?: string; date_of_birth?: string; sex?: string; expiration_date?: string };
  };
  if (!r.found || !r.fields) return { valid: false, fields: {}, unsure: [] };
  const f = r.fields;
  const out: PassportRead["fields"] = {};
  const name = [f.given_names, f.surname].filter(Boolean).join(" ").replace(/[^A-Z' -]/gi, "").replace(/\s+/g, " ").trim().toUpperCase();
  if (name) out.fullName = name;
  const no = (f.passport_number ?? "").replace(/[^A-Z0-9]/gi, "").toUpperCase();
  if (no) out.passportNo = no;
  const nat = ISO3[(f.nationality ?? "").toUpperCase()];
  if (nat) out.nationality = nat;
  const issuing = ISO3[(f.issuing_country ?? "").toUpperCase()];
  if (issuing) out.issuer = natNames[issuing] ?? issuing;
  const bd = yymmdd(f.date_of_birth, "birth");
  if (bd) out.birthDate = bd;
  const ex = yymmdd(f.expiration_date, "expiry");
  if (ex) out.passportExpiry = ex;
  if (f.sex === "M" || f.sex === "F") out.gender = f.sex;
  const c = r.checks ?? {};
  const unsure = [
    ...(c.number === false ? ["passportNo"] : []),
    ...(c.date_of_birth === false ? ["birthDate"] : []),
    ...(c.expiration_date === false ? ["passportExpiry"] : []),
  ];
  return { valid: !!r.valid, fields: out, unsure };
}
