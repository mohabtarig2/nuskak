import { Landmark } from "lucide-react";
import { bankBrand } from "@/lib/banks";

/** شارة البنك (لون البنك واسمه المختصر) — تُعرف من الآيبان أو الاسم */
export function BankMark({ name, iban, type, small }: { name?: string | null; iban?: string | null; type?: string | null; small?: boolean }) {
  const b = bankBrand({ name, iban, type });
  const size = small ? 22 : 40;
  if (!b) return <span className="nk-bankmark-logo" style={{ width: size, height: size, background: "var(--brand)", display: "inline-grid", verticalAlign: "middle" }} aria-hidden><Landmark size={small ? 13 : 20} /></span>;
  return (
    <span className="nk-bankmark-logo" role="img" aria-label={b.nameAr} title={b.nameAr}
      style={{ width: "auto", minWidth: size, height: size, padding: small ? "0 6px" : "0 12px", background: b.color, color: b.fg ?? "#fff", display: "inline-grid", verticalAlign: "middle", fontSize: small ? 11 : 15, fontWeight: 800, lineHeight: 1, boxShadow: "inset 0 -3px 0 rgba(0,0,0,.18)" }}>
      {b.short}
    </span>
  );
}
