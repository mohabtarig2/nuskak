// صلاحيات موظفي الوكيل — القسم 9 من قواعد المنصة
export const PERMISSIONS = [
  { key: "submit", label: "رفع الطلبات", hint: "تقديم طلبات تأشيرة جديدة والإجابة على أسئلة الأهلية", def: true },
  { key: "track", label: "متابعة الطلبات", hint: "عرض الطلبات وحالاتها", def: true },
  { key: "visas", label: "رؤية التأشيرات وتنزيلها", hint: "فتح ملف التأشيرة المقبولة وطباعته وتنزيله", def: true },
  { key: "all_requests", label: "رؤية كل طلبات الوكالة", hint: "بدونها يشوف الطلبات اللي رفعها هو فقط", def: false },
  { key: "wallet", label: "رؤية الرصيد والأسعار", hint: "عرض المحفظة وسعر الطلب", def: false },
  { key: "topup", label: "شحن الرصيد", hint: "رفع إشعارات التحويل", def: false },
  { key: "statement", label: "كشف الحساب", hint: "عرض وتنزيل كشف الحساب", def: false },
  { key: "staff", label: "إدارة الموظفين", hint: "إضافة وتعطيل موظفين وتعديل صلاحياتهم", def: false },
] as const;

export type Permission = (typeof PERMISSIONS)[number]["key"];
export const ALL_PERMISSIONS = PERMISSIONS.map((p) => p.key) as Permission[];
export const DEFAULT_STAFF_PERMISSIONS = PERMISSIONS.filter((p) => p.def).map((p) => p.key) as Permission[];
