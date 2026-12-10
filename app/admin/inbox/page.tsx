import { requireAdmin } from "@/lib/auth";
import { InboxPage } from "@/components/inbox";

export const metadata = { title: "الإشعارات" };

export default async function Inbox({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  return <InboxPage accountId={null} base="/admin/inbox" sp={sp} settingsHref="/admin/settings/advanced?tab=notify" />;
}
