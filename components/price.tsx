import type { PriceEdit } from "@prisma/client";
import { dateTime, money } from "@/lib/format";

/** السعر، ولو خُفّض يدوياً: السعر الأصلي مشطوب و«مخصوم X من السعر الأصلي» */
export function PriceTag({ price, original, currency }: { price: unknown; original?: unknown; currency?: string | null }) {
  if (price === null || price === undefined) return <>—</>;
  const off = original !== null && original !== undefined ? Number(original) - Number(price) : 0;
  return (
    <span className="nk-price">
      <span className="num">{money(price, currency)}</span>
      {off > 0 ? <> <s className="num caption">{money(original)}</s> <span className="chip chip-success">مخصوم {money(off)} من السعر الأصلي</span></> : null}
    </span>
  );
}

export function PriceHistory({ edits }: { edits: PriceEdit[] }) {
  if (!edits.length) return null;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>السعر</th><th>من</th><th>إلى</th><th>السبب</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
      <tbody>{edits.map((e) => (
        <tr key={e.id}>
          <td>{e.kind === "sale" ? "البيع (العميل)" : "الشراء (الشركة)"}</td>
          <td className="num">{money(e.oldValue, e.currency)}</td>
          <td className="num">{money(e.newValue, e.currency)}</td>
          <td>{e.reason}</td>
          <td className="caption">{e.actorName}</td>
          <td className="caption">{dateTime(e.createdAt)}</td>
        </tr>))}
      </tbody></table></div>
  );
}
