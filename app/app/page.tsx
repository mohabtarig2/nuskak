import { redirect } from "next/navigation";
import { currentUser, homeFor } from "@/lib/auth";

/** /app ← لوحة المستخدم حسب نوعه */
export default async function AppHome() {
  const u = await currentUser();
  redirect(u ? homeFor(u) : "/login");
}
