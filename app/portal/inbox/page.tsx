import { can, requireCustomer } from "@/lib/auth";
import { InboxPage } from "@/components/inbox";

export const metadata = { title: "الإشعارات" };

export default async function Inbox({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  return <InboxPage accountId={u.account.id} base="/portal/inbox" sp={sp} settingsHref={can(u, "track") ? "/portal/notifications" : undefined} />;
}
