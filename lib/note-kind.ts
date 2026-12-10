/**
 * نوع الإشعار ← أيقونة ولون مميّز.
 * يعتمد على kind (مفتاح الحدث أو announcement) لو موجود، وإلا يُستنتج من العنوان
 * — عشان الإشعارات القديمة كمان تتلوّن.
 */
export type NoteType =
  | "announcement" | "issued" | "rejected" | "returned" | "new_request" | "processing"
  | "cancel" | "money_in" | "payment" | "price" | "join" | "visa_update" | "link" | "login" | "general";

export const NOTE_TYPES: Record<NoteType, { label: string }> = {
  announcement: { label: "إعلان" },
  issued: { label: "تأشيرة صادرة" },
  rejected: { label: "رفض أو إلغاء" },
  returned: { label: "مُرجع للتعديل" },
  new_request: { label: "طلب جديد" },
  processing: { label: "قيد الإجراء" },
  cancel: { label: "طلب إلغاء" },
  money_in: { label: "رصيد مُضاف" },
  payment: { label: "دفعية / شحن" },
  price: { label: "أسعار" },
  join: { label: "انضمام" },
  visa_update: { label: "تحديث بيانات" },
  link: { label: "رابط التفعيل" },
  login: { label: "دخول" },
  general: { label: "إشعار" },
};

const BY_KEY: Record<string, NoteType> = {
  announcement: "announcement",
  visa_ready: "issued",
  request_submitted: "new_request",
  request_resubmitted: "new_request",
  cancel_request: "cancel",
  cancel_dropped: "rejected",
  supplier_returned: "returned",
  no_price: "price",
  supplier_price: "price",
  join_request: "join",
  topup_submitted: "payment",
  topup_approved: "money_in",
  topup_rejected: "rejected",
  extra_file: "visa_update",
  agent_link: "link",
  agent_login: "login",
};

const RULES: [RegExp, NoteType][] = [
  [/رفض مورّد|مرفوض|رُفض|ملغي|أُلغي|سقط/, "rejected"],
  [/مقبولة|صدرت|صادرة/, "issued"],
  [/مُرجع|أرجع/, "returned"],
  [/طلب إلغاء/, "cancel"],
  [/اعتُمد الشحن|تعويض|خصم على/, "money_in"],
  [/شحن|دفعية/, "payment"],
  [/سعر|سعّر|الجنيه/, "price"],
  [/انضمام/, "join"],
  [/رابط التفعيل|فعّل حسابه/, "link"],
  [/سجّل دخول/, "login"],
  [/تحديث بيانات|ملف إضافي|أُضيف ملف/, "visa_update"],
  [/نُقل الطلب|أُضيف لحسابك/, "processing"],
  [/قيد الإجراء|قُدِّم رسمياً|أُسندت/, "processing"],
  [/طلب جديد|أُعيد إرسال|مسودة/, "new_request"],
];

export function noteType(title: string, kind?: string | null): NoteType {
  if (kind && BY_KEY[kind]) return BY_KEY[kind];
  for (const [re, t] of RULES) if (re.test(title)) return t;
  return "general";
}
