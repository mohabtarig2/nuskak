import { Shell, type NavEntry } from "@/components/shell";
import { requireSupplier } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const u = await requireSupplier();
  const open = await db.visaRequest.count({ where: { supplierId: u.account.id, status: "in_progress" } });
  const nav: NavEntry[] = [
    { href: "/supplier", label: "الطلبات الواردة", icon: "inbox", exact: true, count: open },
    { href: "/supplier/history", label: "كل الطلبات", icon: "requests" },
    { href: "/supplier/prices", label: "أسعاري", icon: "prices" },
    { label: "الحسابات", icon: "wallet", items: [{ href: "/supplier/statement", label: "كشف الحساب", icon: "statement" }] },
    { href: "/supplier/inbox", label: "الإشعارات", icon: "bell" },
    { href: "/supplier/account", label: "حسابي", icon: "account" },
  ];
  return <Shell nav={nav} who={u.name} sub={`${u.account.name} · مورّد`} accountId={u.account.id} inboxHref="/supplier/inbox" menu={[{ href: "/supplier/account", label: "حسابي", icon: "account" }]}>{children}</Shell>;
}
