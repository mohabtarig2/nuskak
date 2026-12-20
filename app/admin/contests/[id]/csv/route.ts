import { requireAdmin } from "@/lib/auth";
import { contestCsv } from "@/lib/contest-csv";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) { await requireAdmin(); return contestCsv((await params).id); }
