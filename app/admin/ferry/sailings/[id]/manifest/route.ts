import { requireAdmin } from "@/lib/auth";
import { manifestCsv } from "@/lib/ferry-csv";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) { await requireAdmin(); return manifestCsv((await params).id); }
