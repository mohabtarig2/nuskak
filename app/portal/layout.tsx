import { Shell, type NavEntry, type NavItem } from "@/components/shell";
import { can, requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { hasTrips } from "@/lib/trips-store";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const u = await requireCustomer();
  const acc = u.account;
  const scope = can(u, "all_requests") ? {} : { createdById: u.id };
  const returned = await db.visaRequest.count({ where: { accountId: acc.id, status: "returned", ...scope } });
  const gifts = acc.kind === "PILGRIM" && ((await getSettings()).giftsOn || (await db.gift.count({ where: { buyerId: acc.id } })) > 0);
  const trips = await hasTrips(u);
  const money: NavItem[] = [
    ...(can(u, "wallet") || can(u, "topup") || can(u, "statement") ? [{ href: "/portal/wallet", label: acc.kind === "PILGRIM" ? "محفظتي" : "المحفظة وكشف الحساب", icon: "wallet" as const }] : []),
    ...(can(u, "topup") ? [{ href: "/portal/topup", label: "شحن الرصيد", icon: "topup" as const }] : []),
    ...(u.isOwner || acc.kind === "PILGRIM" ? [{ href: "/portal/bank", label: acc.kind === "PILGRIM" ? "حسابي البنكي" : "الحساب البنكي", icon: "bank" as const }] : []),
  ];
  const nav: NavEntry[] = [
    { href: "/portal", label: "الرئيسية", icon: "home", exact: true },
    ...(can(u, "submit") ? [{ href: "/portal/new", label: "قدّم طلب جديد", icon: "new" as const }] : []),
    ...(can(u, "track") ? [{ href: "/portal/requests", label: acc.kind === "PILGRIM" ? "طلباتي" : "الطلبات", icon: "requests" as const, count: returned }] : []),
    ...(gifts ? [{ href: "/portal/gifts", label: "أهدِ عمرة", icon: "gift" as const }] : []),
    ...(can(u, "submit") ? [{ href: "/portal/ferry", label: "تذاكر البواخر", icon: "ferry" as const }] : []),
    ...(trips ? [{ href: "/offers", label: "العروض والأفواج", icon: "trips" as const }] : []),
    ...(money.length > 1 ? [{ label: "الحسابات", icon: "wallet" as const, items: money }] : money),
    ...(acc.kind === "AGENCY" && can(u, "staff") ? [{ href: "/portal/staff", label: "الموظفون والصلاحيات", icon: "staff" as const }] : []),
    { href: "/portal/inbox", label: "الإشعارات", icon: "inbox" },
    { href: "/portal/account", label: "حسابي", icon: "account" },
  ];
  const sub = acc.kind === "AGENCY" ? (u.isOwner ? acc.name : `${acc.name} · موظف`) : "معتمر";
  return <Shell nav={nav} who={u.name} sub={sub} accountId={acc.id} inboxHref="/portal/inbox" menu={[{ href: "/portal/account", label: "حسابي", icon: "account" }, ...(can(u, "track") ? [{ href: "/portal/notifications", label: "إعدادات الإشعارات", icon: "settings" as const }] : [])]}>{children}</Shell>;
}
