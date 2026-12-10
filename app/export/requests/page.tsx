import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { describe, LIST_INCLUDE, ORDER, scopeFor, type SP } from "@/lib/request-list";
import { money } from "@/lib/format";
import { BrandHeader, PrintNow, PrintSheetStyle } from "@/components/print-sheet";

export const metadata = { title: "تقرير الطلبات" };
const MAX = 1000;

/** نسخة الطباعة / PDF من جدول الطلبات بنفس الفلترة، بشعار نُسُكَك */
export default async function RequestsReport({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const u = await currentUser();
  if (!u) redirect("/login");
  const scope = scopeFor(u, sp);
  if (!scope) notFound();
  const [rows, supplier] = await Promise.all([
    db.visaRequest.findMany({ where: scope.where, orderBy: ORDER[scope.aud], take: MAX, include: LIST_INCLUDE }),
    scope.aud === "admin" && sp.supplier ? db.account.findUnique({ where: { id: sp.supplier }, select: { name: true } }) : null,
  ]);
  return (
    <main className="sheet">
      <PrintSheetStyle landscape />
      <PrintNow />
      <BrandHeader title="تقرير الطلبات" sub={<>{describe(scope.aud, sp, { supplier: supplier?.name })} · {rows.length}{rows.length === MAX ? `+ (أول ${MAX})` : ""} طلب</>} />
      <table className="sheet-tbl" style={{ marginTop: 16, fontSize: 11 }}>
        <thead><tr>{scope.cols.map((c) => <th key={c.header}>{c.header}</th>)}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.id}>{scope.cols.map((c) => {
            const v = c.value(r);
            return <td key={c.header} className={c.money ? "n num" : undefined}>{v === null || v === "" ? "—" : c.money ? money(v) : v}</td>;
          })}</tr>))}
        </tbody>
      </table>
      <footer className="sheet-foot">نُسُكَك — تأشيرات العمرة الإلكترونية · nuskak.com<br />نُسُكَك منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</footer>
    </main>
  );
}
