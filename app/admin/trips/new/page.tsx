import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { TripEditor } from "@/components/trip-editor";

export const metadata = { title: "فوج جديد" };

export default async function NewTrip() {
  await requireAdmin();
  return <><PageHead title="فوج أو عرض جديد" /><TripEditor /></>;
}
