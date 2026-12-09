import { readFile } from "node:fs/promises";
import path from "node:path";
import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { describe, EXPORT_MAX, LIST_INCLUDE, ORDER, scopeFor, type SP } from "@/lib/request-list";

/** تنزيل جدول الطلبات Excel بنفس الفلترة المختارة، بشعار نُسُكَك */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return new NextResponse("سجّل الدخول أولاً.", { status: 401 });
  const sp = Object.fromEntries(new URL(req.url).searchParams) as SP;
  const scope = scopeFor(u, sp);
  if (!scope) return new NextResponse("غير مصرّح", { status: 403 });
  const [rows, supplier] = await Promise.all([
    db.visaRequest.findMany({ where: scope.where, orderBy: ORDER[scope.aud], take: EXPORT_MAX, include: LIST_INCLUDE }),
    scope.aud === "admin" && sp.supplier ? db.account.findUnique({ where: { id: sp.supplier }, select: { name: true } }) : null,
  ]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "نُسُكَك";
  const ws = wb.addWorksheet("الطلبات", { views: [{ rightToLeft: true, state: "frozen", ySplit: 5 }] });
  const cols = scope.cols;
  ws.columns = cols.map((c) => ({ width: c.width }));

  // الرأس: الشعار + العنوان + الفلتر
  try {
    const logo = wb.addImage({ buffer: (await readFile(path.join(process.cwd(), "public", "logo.png"))) as unknown as ExcelJS.Buffer, extension: "png" });
    ws.addImage(logo, { tl: { col: 0, row: 0 }, ext: { width: 56, height: 56 } });
  } catch { /* بدون شعار لو الملف غير موجود */ }
  const last = String.fromCharCode(64 + Math.min(cols.length, 26));
  ws.mergeCells(`B1:${last}1`);
  ws.getCell("B1").value = "نُسُكَك — تقرير الطلبات";
  ws.getCell("B1").font = { bold: true, size: 16, color: { argb: "FF14231C" } };
  ws.mergeCells(`B2:${last}2`);
  ws.getCell("B2").value = describe(scope.aud, sp, { supplier: supplier?.name });
  ws.getCell("B2").font = { color: { argb: "FF5B5446" } };
  ws.mergeCells(`B3:${last}3`);
  ws.getCell("B3").value = `عدد الطلبات: ${rows.length}${rows.length === EXPORT_MAX ? ` (أول ${EXPORT_MAX})` : ""} · ${new Date().toLocaleString("ar-EG-u-nu-latn", { timeZone: "Asia/Riyadh" })}`;
  ws.getCell("B3").font = { color: { argb: "FF5B5446" }, size: 10 };
  ws.getRow(1).height = 24;
  ws.getRow(2).height = 18;

  const head = ws.getRow(5);
  head.values = cols.map((c) => c.header);
  head.height = 22;
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFF3EBDD" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF14231C" } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
  rows.forEach((r, i) => {
    const row = ws.getRow(6 + i);
    row.values = cols.map((c) => c.value(r) ?? "");
    cols.forEach((c, j) => { if (c.money) row.getCell(j + 1).numFmt = "#,##0.##"; });
    if (i % 2) row.eachCell((cell) => { cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFBF7F0" } }; });
  });
  ws.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5, column: cols.length } };

  const buf = await wb.xlsx.writeBuffer();
  const name = `nuskak-requests-${new Date().toISOString().slice(0, 10)}.xlsx`;
  return new NextResponse(Buffer.from(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
