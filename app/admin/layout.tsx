import { Shell, type NavEntry } from "@/components/shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  const [review, topups, joins, cancels, ferry] = await Promise.all([
    db.visaRequest.count({ where: { status: { in: ["under_review", "supplier_returned"] } } }),
    db.topUp.count({ where: { status: "PENDING" } }),
    db.joinRequest.count({ where: { status: "NEW" } }),
    db.visaRequest.count({ where: { cancelRequested: true } }),
    db.ferryBooking.count({ where: { status: "PENDING" } }),
  ]);
  // مرتّبة حسب الشغل اليومي: الطلبات والعملاء أول، وبعدها القروش، والمحتوى، والإعدادات آخر شي
  const nav: NavEntry[] = [
    { href: "/admin", label: "الرئيسية", icon: "home", exact: true },
    { label: "الطلبات", icon: "requests", items: [
      { href: "/admin/review", label: "قائمة المراجعة", icon: "review", count: review + cancels },
      { href: "/admin/requests", label: "كل الطلبات", icon: "request" },
      { href: "/admin/suppliers", label: "الموردون", icon: "suppliers" },
      { href: "/admin/replies", label: "الردود الجاهزة", icon: "replies" },
    ] },
    { label: "العملاء", icon: "customers", items: [
      { href: "/admin/accounts", label: "الوكلاء والمعتمرون", icon: "customers" },
      { href: "/admin/join", label: "طلبات الانضمام", icon: "join", count: joins },
      { href: "/admin/groups", label: "قروبات التسعير", icon: "groups" },
      { href: "/admin/users", label: "حالات المستخدمين", icon: "account" },
      { href: "/admin/activity", label: "نشاط الوكلاء", icon: "history" },
    ] },
    { label: "البواخر", icon: "ferry", items: [
      { href: "/admin/ferry", label: "الحجوزات", icon: "request", count: ferry, exact: true },
      { href: "/admin/ferry/sailings", label: "الرحلات", icon: "trips" },
      { href: "/admin/ferry/prices", label: "الأسعار والعبّارات", icon: "prices" },
    ] },
    { label: "الحسابات والأسعار", icon: "wallet", items: [
      { href: "/admin/topups", label: "الشحن والمحافظ", icon: "topup", count: topups },
      { href: "/admin/reports", label: "كشوف الحساب والأرباح", icon: "reports" },
      { href: "/admin/receiving", label: "حسابات الاستلام", icon: "bank" },
      { href: "/admin/pricing", label: "الأسعار", icon: "prices" },
      { href: "/admin/rates", label: "سعر الجنيه", icon: "rates" },
    ] },
    { label: "المحتوى والتسويق", icon: "content", items: [
      { href: "/admin/visits", label: "الزيارات والمصادر", icon: "visits" },
      { href: "/admin/trips", label: "العروض والأفواج", icon: "trips" },
      { href: "/admin/marketing", label: "حملات التسويق", icon: "campaign" },
      { href: "/admin/contests", label: "المسابقات", icon: "contest" },
      { href: "/admin/gifts", label: "إهداء العمرة", icon: "gift" },
      { href: "/admin/articles", label: "المقالات", icon: "articles" },
      { href: "/admin/settings/landing", label: "الصفحة التعريفية", icon: "landing" },
    ] },
    { label: "الإشعارات", icon: "bell", items: [
      { href: "/admin/inbox", label: "صندوق الإشعارات", icon: "inbox" },
      { href: "/admin/notifications", label: "إرسال إعلان", icon: "bell" },
      { href: "/admin/settings/messages", label: "قوالب الرسائل", icon: "message" },
    ] },
    { label: "الإعدادات", icon: "settings", items: [
      { href: "/admin/settings", label: "الإعدادات العامة", icon: "settings", exact: true },
      { href: "/admin/settings/advanced", label: "الإعدادات المتقدمة", icon: "advanced" },
      { href: "/admin/privacy", label: "الخصوصية", icon: "shield" },
    ] },
  ];
  return <Shell nav={nav} who={u.name} sub="فريق الإدارة" accountId={null} inboxHref="/admin/inbox" menu={[{ href: "/admin/notifications", label: "إرسال إعلان", icon: "bell" }, { href: "/admin/settings", label: "الإعدادات", icon: "settings" }]}>{children}</Shell>;
}
