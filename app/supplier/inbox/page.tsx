import { requireSupplier } from "@/lib/auth";
import { InboxPage } from "@/components/inbox";

export const metadata = { title: "الإشعارات" };

export default async function Inbox({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireSupplier();
  return <InboxPage accountId={u.account.id} base="/supplier/inbox" sp={sp} />;
}
