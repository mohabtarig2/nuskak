import { Shell, type NavItem } from "@/components/shell";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const u = await requireCustomer();
  const acc = u.account;
  const scope = can(u, "all_requests") ? {} : { createdById: u.id };
  const [returned, unread] = await Promise.all([
    db.visaRequest.count({ where: { accountId: acc.id, status: "returned", ...scope } }),
    db.notification.count({ where: { accountId: acc.id, read: false } }),
  ]);
  const nav: NavItem[] = [
    { href: "/portal", label: "الرئيسية", exact: true, count: unread },
    ...(can(u, "submit") ? [{ href: "/portal/new", label: "قدّم طلب جديد" }] : []),
    ...(can(u, "track") ? [{ href: "/portal/requests", label: acc.kind === "PILGRIM" ? "طلباتي" : "الطلبات", count: returned }] : []),
    ...(can(u, "wallet") || can(u, "topup") || can(u, "statement") ? [{ href: "/portal/wallet", label: acc.kind === "PILGRIM" ? "محفظتي" : "المحفظة وكشف الحساب" }] : []),
    ...(acc.kind === "AGENCY" && can(u, "staff") ? [{ href: "/portal/staff", label: "الموظفون والصلاحيات" }] : []),
    ...(u.isOwner || acc.kind === "PILGRIM" ? [{ href: "/portal/bank", label: acc.kind === "PILGRIM" ? "حسابي البنكي" : "الحساب البنكي" }] : []),
    { href: "/portal/account", label: "حسابي" },
  ];
  const sub = acc.kind === "AGENCY" ? (u.isOwner ? acc.name : `${acc.name} · موظف`) : "معتمر";
  return <Shell nav={nav} who={u.name} sub={sub}>{children}</Shell>;
}
