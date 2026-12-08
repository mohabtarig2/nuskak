import type { LedgerEntry } from "@prisma/client";
import { dateTime, money } from "@/lib/format";
import { LEDGER_LABELS } from "@/lib/wallet";
import { Empty } from "./ui";

/** كشف الحساب: كل ريال له أثر */
export function LedgerTable({ rows, showActor = true }: { rows: LedgerEntry[]; showActor?: boolean }) {
  if (!rows.length) return <Empty>لا توجد حركات.</Empty>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>التاريخ</th><th>الحركة</th><th>البيان</th>{showActor ? <th>بواسطة</th> : null}<th>المبلغ</th></tr></thead>
      <tbody>{rows.map((e) => (
        <tr key={e.id}>
          <td className="caption">{dateTime(e.createdAt)}</td>
          <td>{LEDGER_LABELS[e.type]}</td>
          <td className="caption">{e.note}</td>
          {showActor ? <td className="caption">{e.actorName}</td> : null}
          <td className="n num" style={{ color: Number(e.amount) < 0 ? "var(--danger)" : "var(--success)" }}>{Number(e.amount) > 0 ? "+" : ""}{money(e.amount, e.currency)}</td>
        </tr>))}
      </tbody></table></div>
  );
}
