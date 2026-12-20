import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { ContestEditor } from "@/components/contest-editor";

export const metadata = { title: "مسابقة جديدة" };

export default async function NewContest() {
  await requireAdmin();
  return <><PageHead title="مسابقة جديدة" sub="المشاركة مجانية دائماً. الجائزة منكم، والمشارك ما بيدفع شي." /><ContestEditor /></>;
}
