import { requireAdmin } from "@/lib/auth";
import { leadsCsv } from "@/lib/contest-csv";

/** قائمة التسويق: بدون تكرار أرقام، والوافقوا على العروض بس */
export async function GET() { await requireAdmin(); return leadsCsv(); }
