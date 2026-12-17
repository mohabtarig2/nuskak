import { db } from "./db";
import { SERVICE_KEYS, SERVICES, type Service } from "./services";

// إعدادات يتحكم فيها الأدمن
export const DEFAULT_SETTINGS = {
  minPassportMonths: 6, // أقل صلاحية مقبولة للجواز عند الإرسال (0 = بدون فحص)
  visaExpiryRemindDays: 7, // تذكير العميل قبل انتهاء التأشيرة بهذه الأيام (0 = بدون تذكير)
  returnDeadlineDays: 7, // مدة إصلاح الطلب المُرجع قبل الإلغاء التلقائي
  directCancelBeforeSupplier: false, // إلغاء مباشر بدون اعتماد قبل التحويل للمورّد
  manualDelivery: false, // «صادرة — بانتظار التسليم» قبل «مقبولة»
  servicesOn: {} as Partial<Record<Service, boolean>>, // تفعيل كل خدمة للمنصة (الغائب = defaultOn في سجل الخدمات)
  minResidenceMonths: 3, // أقل صلاحية للإقامة الإماراتية عند التقديم
  customerInvoiceOn: true, // فاتورة زائرون للعميل (الوكيل/المعتمر) تظهر في بوابته
  agencyInvoiceOn: true, // الوكيل يطبع فاتورة باسم شركته لعملائه
  sdgMarginPct: 3, // هامش الأمان على سعر الجنيه
  sdgLockHours: 6, // مدة تثبيت سعر الجنيه للوكيل
  sdgStaleHours: 30, // يتقفل الدفع بالجنيه لو السعر ما اتحدّث خلالها
  accountsWhatsapp: "", // واتساب قسم الحسابات
  defaultOccupation: "موظف", // تُعبّأ تلقائياً في كل طلب جديد
  defaultMaritalStatus: "أعزب",
  registerOpen: false, // تسجيل معتمر جديد (بريد أو Google)
  joinOpen: true, // نموذج «سجّل بيانات وكالتك» (طلب انضمام، والحساب ننشئه يدوياً)
  homeMode: "login", // الصفحة الرئيسية: login = تحويل لتسجيل الدخول · landing = الصفحة التعريفية
  giftsOn: false, // إهداء العمرة: يظهر للمعتمرين وصفحة /gift
  pilgrimsOpen: true, // استقبال المعتمرين (تسجيل + طلبات جديدة)
  pilgrimsClosedMsg: "استقبال طلبات المعتمرين متوقف مؤقتاً. تابعنا وحنرجع قريباً بإذن الله.",
};
export type Settings = typeof DEFAULT_SETTINGS;

export async function getSettings(): Promise<Settings> {
  const rows = await db.setting.findMany();
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) if (r.key in s) s[r.key] = r.value;
  // توافق مع المفتاحين القديمين (serviceSdOn/serviceAeOn) لو اتحفظوا قبل سجل الخدمات
  if (!rows.some((r) => r.key === "servicesOn")) {
    const legacy: Record<string, boolean> = {};
    for (const r of rows) if (r.key === "serviceSdOn" || r.key === "serviceAeOn") legacy[r.key === "serviceSdOn" ? "SD" : "AE"] = r.value === true;
    s.servicesOn = legacy;
  }
  return s as Settings;
}

/** هل الخدمة مفتوحة للمنصة كلها */
export function serviceOn(s: Settings, k: Service) {
  return s.servicesOn?.[k] ?? SERVICES[k].defaultOn;
}

export async function setSettings(patch: Partial<Settings>) {
  for (const [key, value] of Object.entries(patch)) {
    await db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
  }
}

/** رسالة الإيقاف لو استقبال المعتمرين مقفول، وإلا null */
export async function pilgrimsClosed(): Promise<string | null> {
  const s = await getSettings();
  return s.pilgrimsOpen ? null : s.pilgrimsClosedMsg || DEFAULT_SETTINGS.pilgrimsClosedMsg;
}

const SIGNUP_CLOSED = "التسجيل الجديد متوقف مؤقتاً. لو عندك حساب في زائرون ادخل من صفحة تسجيل الدخول.";
/** رسالة الإيقاف لتسجيل المعتمر الجديد، وإلا null */
export async function registerClosed(): Promise<string | null> {
  const s = await getSettings();
  if (!s.registerOpen) return SIGNUP_CLOSED;
  return s.pilgrimsOpen ? null : s.pilgrimsClosedMsg || DEFAULT_SETTINGS.pilgrimsClosedMsg;
}
/** رسالة الإيقاف لطلبات انضمام الوكلاء، وإلا null */
export async function joinClosed(): Promise<string | null> {
  return (await getSettings()).joinOpen ? null : SIGNUP_CLOSED;
}

/** الخدمات المفتوحة للوكيل: المفعّلة من الإعدادات ∩ المسموحة لحسابه. المعتمر: السودان فقط */
export async function openServices(account: { kind: string; services?: string[] | null }, s?: Settings) {
  const st = s ?? (await getSettings());
  const on = SERVICE_KEYS.filter((k) => serviceOn(st, k));
  if (account.kind === "PILGRIM") return on.filter((k) => SERVICES[k].pilgrims);
  const mine = account.services ?? [];
  return on.filter((k) => mine.includes(k));
}
