import { Shell, type NavItem } from "@/components/shell";
import { requireSupplier } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const u = await requireSupplier();
  const open = await db.visaRequest.count({ where: { supplierId: u.account.id, status: "in_progress" } });
  const nav: NavItem[] = [
    { href: "/supplier", label: "الطلبات الواردة", exact: true, count: open },
    { href: "/supplier/history", label: "كل الطلبات" },
    { href: "/supplier/statement", label: "كشف الحساب" },
    { href: "/supplier/account", label: "حسابي" },
  ];
  return <Shell nav={nav} who={u.name} sub={`${u.account.name} · مورّد`}>{children}</Shell>;
}
