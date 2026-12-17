import Link from "next/link";
import type { TripView } from "@/lib/trips-store";
import { nights, nightsText, seatsText, TRIP_STATE } from "@/lib/trips";

/** حالة المقاعد بالرقم الحقيقي من الحجوزات */
export const seatsLine = (t: TripView) => (t.state !== "open" ? TRIP_STATE[t.state].label : t.left === null ? "الحجز مفتوح" : `باقي ${seatsText(t.left)}`);

export function TripCards({ items }: { items: TripView[] }) {
  return (
    <div className="zs-trips">
      {items.map((t) => {
        const n = nights(t);
        return (
          <article key={t.id} className={`zs-trip${t.state === "open" ? "" : " is-off"}`}>
            <div className="zs-trip-when"><b>{t.when || "الموعد على راحتك"}</b><span>{[t.fromCity && `من ${t.fromCity}`, t.transport, n ? nightsText(n) : ""].filter(Boolean).join(" · ")}</span></div>
            <h3><Link href={`/offers/${encodeURIComponent(t.slug)}`}>{t.title}</Link></h3>
            {t.excerpt ? <p>{t.excerpt}</p> : null}
            <div className="zs-trip-foot"><span><b>{t.price}</b>{t.oldPrice ? <> <s>{t.oldPrice}</s></> : null}<small>{t.wholesale ? "سعر الوكالات للمقعد" : "للشخص"}</small></span><span className="zs-seats">{seatsLine(t)}</span></div>
          </article>
        );
      })}
    </div>
  );
}
