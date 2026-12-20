import { requireAdmin } from "@/lib/auth";
import { contestCsv } from "@/lib/contest-csv";

export async function GET() { await requireAdmin(); return contestCsv(); }
