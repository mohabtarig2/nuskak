import { requireCustomer } from "@/lib/auth";
import { accountPassengersCsv } from "@/lib/ferry-csv";

/** ملف ركاب الحساب نفسه بس */
export async function GET() { const u = await requireCustomer(); return accountPassengersCsv(u.account.id); }
