import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { landingPrice } from "@/lib/landing-store";
import { cleanReplies, DEFAULT_REPLIES } from "@/lib/replies";
import { PageHead } from "@/components/shell";
import { Notice } from "@/components/ui";
import { Replies } from "@/components/replies";

export const metadata = { title: "الردود الجاهزة" };

export default async function RepliesPage() {
  await requireAdmin();
  const [row, price] = await Promise.all([db.setting.findUnique({ where: { key: "replies" } }), landingPrice()]);
  return (
    <>
      <PageHead title="الردود الجاهزة" sub="انسخ الرد والصقه في واتساب. السعر فيه هو سعر المعتمر الحالي." />
      {!price ? <Notice tone="warning" title="سعر المعتمر غير محدد">الردود الفيها السعر ما بتتنسخ قبل ما تضيفه من <Link href="/admin/pricing">صفحة الأسعار</Link>.</Notice> : null}
      <Replies initial={row ? cleanReplies(row.value) : DEFAULT_REPLIES} price={price} />
    </>
  );
}
