import { Shell, type NavItem } from "@/components/shell";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireAdmin();
  const [review, topups, joins, cancels, unread] = await Promise.all([
    db.visaRequest.count({ where: { status: { in: ["under_review", "supplier_returned"] } } }),
    db.topUp.count({ where: { status: "PENDING" } }),
    db.joinRequest.count({ where: { status: "NEW" } }),
    db.visaRequest.count({ where: { cancelRequested: true } }),
    db.notification.count({ where: { accountId: null, read: false } }),
  ]);
  const nav: NavItem[] = [
    { href: "/admin", label: "الرئيسية", exact: true, count: unread },
    { href: "/admin/review", label: "قائمة المراجعة", count: review + cancels },
    { href: "/admin/requests", label: "كل الطلبات" },
    { href: "/admin/topups", label: "الشحن والمحافظ", count: topups },
    { href: "/admin/accounts", label: "الوكلاء والمعتمرون" },
    { href: "/admin/join", label: "طلبات الانضمام", count: joins },
    { href: "/admin/groups", label: "قروبات التسعير" },
    { href: "/admin/suppliers", label: "الموردون" },
    { href: "/admin/pricing", label: "الأسعار" },
    { href: "/admin/rates", label: "سعر الجنيه" },
    { href: "/admin/reports", label: "كشوف الحساب والأرباح" },
    { href: "/admin/receiving", label: "حسابات الاستلام" },
    { href: "/admin/settings", label: "الإعدادات" },
  ];
  return <Shell nav={nav} who={u.name} sub="فريق الإدارة">{children}</Shell>;
}
