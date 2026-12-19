"use client";
import { useState } from "react";
import Link from "next/link";
import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import { DateParts } from "@/components/date-parts";
import { hit } from "@/lib/hits";

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const addMonths = (d: Date, n: number) => { const x = new Date(d); x.setUTCMonth(x.getUTCMonth() + n); return x; };
const fmt = (d: Date) => d.toLocaleDateString("ar-SD-u-nu-latn", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const mo = (n: number) => (n >= 3 && n <= 10 ? `${n} أشهر` : `${n} شهر`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
/** الفرق بالأشهر الكاملة */
const monthsBetween = (a: Date, b: Date) => {
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth();
  if (b.getUTCDate() < a.getUTCDate()) m -= 1;
  return m;
};

/** هل الجواز صالح للعمرة؟ لازم يكون ساري {months} أشهر على الأقل من يوم الوصول */
export function PassportCheck({ months, giftsOn }: { months: number; giftsOn: boolean }) {
  const todayIso = iso(new Date());
  const [expiry, setExpiry] = useState("");
  const [travel, setTravel] = useState(iso(addMonths(day(todayIso), 1)));
  const [shown, setShown] = useState(false);

  const today = day(todayIso);
  let res: null | { tone: "ok" | "warn" | "bad"; title: string; body: string } = null;
  if (expiry && travel) {
    const e = day(expiry), t = day(travel) < today ? today : day(travel), need = addMonths(t, months), last = addMonths(e, -months);
    if (e <= today) res = { tone: "bad", title: "جوازك منتهي", body: `انتهى في ${fmt(e)}. لازم تجدّده قبل ما تقدّم على التأشيرة.` };
    else if (e >= need) res = { tone: "ok", title: "جوازك صالح للعمرة", body: `بيكون فاضل فيه ${mo(monthsBetween(t, e))} بعد سفرك، والمطلوب ${mo(months)}. تقدر تقدّم هسي.` };
    else if (last >= today) res = { tone: "warn", title: "جوازك صالح، بس الوقت ضيّق", body: `عشان يكون ساري ${mo(months)}، لازم توصل السعودية قبل ${fmt(last)}. لو سفرك بعد التاريخ ده، جدّد الجواز أول.` };
    else res = { tone: "bad", title: "جوازك محتاج تجديد", body: `ينتهي ${fmt(e)}، يعني أقل من ${mo(months)}. السعودية بتطلب الجواز ساري ${mo(months)} على الأقل، فجدّده قبل ما تقدّم.` };
  }
  const check = () => { setShown(true); if (res) hit("#pass"); };
  const Icon = res?.tone === "ok" ? CircleCheck : res?.tone === "warn" ? CircleAlert : CircleX;

  return (
    <div className="zs-tool-box">
      <div className="nk-field">
        <label className="nk-label" htmlFor="pc-exp">تاريخ انتهاء الجواز</label>
        <DateParts id="pc-exp" name="expiry" onValue={(v) => { setExpiry(v); setShown(false); }} />
        <span className="zs-tool-hint">مكتوب في صفحة البيانات تحت «تاريخ الانتهاء».</span>
      </div>
      <div className="nk-field">
        <label className="nk-label" htmlFor="pc-trv">متين ناوي تسافر؟ (تقريباً)</label>
        <DateParts id="pc-trv" name="travel" defaultValue={travel} onValue={(v) => { setTravel(v); setShown(false); }} />
      </div>
      <button type="button" className="zs-btn gold" onClick={check} disabled={!expiry}>افحص جوازي</button>
      {shown && res ? (
        <div className={`zs-tool-res ${res.tone}`} role="status">
          <Icon size={30} aria-hidden />
          <div>
            <h2>{res.title}</h2>
            <p>{res.body}</p>
            {res.tone === "bad" ? <p><Link href="/blog/passport-photo">لما تجدّد، صوّر جوازك صاح من أول مرة</Link></p> : (
              <div className="zs-dua-acts"><Link className="zs-btn gold sm" href="/register">قدّم على التأشيرة</Link>{giftsOn ? <Link className="zs-mini" href="/gift">أو أهدي عمرة لزول عزيز عليك</Link> : null}</div>
            )}
          </div>
        </div>
      ) : shown && !expiry ? <p className="zs-tool-hint" role="status">اكتب تاريخ انتهاء الجواز كامل.</p> : null}
    </div>
  );
}
