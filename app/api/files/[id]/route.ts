import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { can, currentUser } from "@/lib/auth";
import { REQUEST_FILE_KEYS } from "@/lib/services";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await currentUser();
  if (!u) return new NextResponse("غير مصرّح", { status: 401 });
  const f = await db.storedFile.findUnique({ where: { id } });
  if (!f) return new NextResponse("غير موجود", { status: 404 });

  let ok = u.role === "ADMIN";
  if (!ok && u.account) {
    const acc = u.account;
    if (acc.kind === "SUPPLIER") {
      // المورّد يرى ملفات الطلبات المحوّلة له فقط
      ok = !!(await db.visaRequest.findFirst({
        where: { supplierId: acc.id, OR: [...REQUEST_FILE_KEYS.map((k) => ({ [k]: id })), { extraFiles: { some: { fileId: id } } }] },
      }));
    } else if (f.ownerId === acc.id) {
      const visaOf = await db.visaRequest.findFirst({ where: { visaFileId: id } });
      ok = visaOf ? can(u, "visas") : true;
    }
  }
  if (!ok) return new NextResponse("غير مصرّح", { status: 403 });
  if (f.purgedAt) return new NextResponse(`حُذف هذا الملف تلقائياً حفاظاً على الخصوصية (${f.purgedAt.toISOString().slice(0, 10)}).`, { status: 410, headers: { "Content-Type": "text/plain; charset=utf-8" } });

  const download = new URL(req.url).searchParams.has("download");
  return new NextResponse(f.data, {
    headers: {
      "Content-Type": f.mime,
      "Content-Length": String(f.size),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      // لا تخزين: الملف يُفحص صاحبه في كل طلب (وإلا يبقى ظاهراً من الكاش بعد الخروج أو بحساب آخر)
      "Cache-Control": "private, no-store",
      Vary: "Cookie",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
