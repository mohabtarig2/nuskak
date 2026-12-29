"use client";
import { useRouter } from "next/navigation";
import { SearchSelect } from "../search-select";
import { useMemo, useRef, useState, useTransition } from "react";
import { bookFerryAction, saveFerryCurAction, type BookResult } from "@/app/actions/ferry";
import { FileDrop } from "@/components/upload";
import { CATEGORIES, CUR_LABEL, fareIn, money, stamp, type Cur, type FareView, type Rates } from "@/lib/ferry";
import type { FerryCategory } from "@prisma/client";

type Pax = { key: number; name: string; category: FerryCategory; passportNo: string; file?: string | null };

/** مبدّل العملة: جنيه | ريال | درهم — المتاحة بس */
export function CurSwitch({ curs, cur, onChange }: { curs: Cur[]; cur: Cur; onChange: (c: Cur) => void }) {
  if (curs.length < 2) return null;
  return (
    <div className="nk-seg fr-cur" role="radiogroup" aria-label="العملة">
      {curs.map((c) => (
        <label key={c} className={c === cur ? "is-on" : undefined}>
          <input type="radio" name="curSwitch" value={c} checked={c === cur} onChange={() => onChange(c)} /> {CUR_LABEL[c]}
        </label>
      ))}
    </div>
  );
}

export function FerryBookForm(p: {
  sailingId: string; fares: FareView[]; rates: Rates; curs: Cur[]; initialCur: Cur; balances: Partial<Record<Cur, number>>; holdHours: number;
  prefill?: { klass: string; phone: string; note: string; passengers: Omit<Pax, "key">[]; fromBooking: string };
}) {
  const router = useRouter();
  const classes = useMemo(() => [...new Set(p.fares.map((f) => f.klass))], [p.fares]);
  const [klass, setKlass] = useState(p.prefill?.klass && classes.includes(p.prefill.klass) ? p.prefill.klass : classes[0] ?? "");
  const [cur, setCur] = useState<Cur>(p.curs.includes(p.initialCur) ? p.initialCur : p.curs[0]);
  const seq = useRef(1);
  const [pax, setPax] = useState<Pax[]>(() => (p.prefill?.passengers.length ? p.prefill.passengers.map((x) => ({ ...x, key: seq.current++ })) : [{ key: seq.current++, name: "", category: "ADULT", passportNo: "" }]));
  const [res, setRes] = useState<BookResult | null>(null);
  const [confirmTotal, setConfirmTotal] = useState<number | null>(null);
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const fareOf = (c: FerryCategory) => p.fares.find((f) => f.klass === klass && f.category === c);
  const priceOf = (c: FerryCategory) => { const f = fareOf(c); return f ? fareIn(f, cur, p.rates) : null; };
  const lines = pax.map((x) => priceOf(x.category));
  const total = lines.every((l) => l !== null) ? lines.reduce<number>((s, l) => s + (l ?? 0), 0) : null;
  const rateFrom = cur === "SDG" ? null : p.rates[cur]?.from;
  const manual = cur !== "SDG" && pax.some((x) => { const f = fareOf(x.category); return f && (cur === "SAR" ? f.manualSar : f.manualAed) !== null; });

  function changeCur(c: Cur) { setCur(c); setRes(null); setConfirmTotal(null); saveFerryCurAction(c).catch(() => {}); }
  const set = (k: number, patch: Partial<Pax>) => setPax((all) => all.map((x) => (x.key === k ? { ...x, ...patch } : x)));

  function submit(confirm?: number) {
    if (!form.current?.reportValidity()) return;
    const fd = new FormData(form.current);
    fd.set("expected", String(total ?? 0));
    if (confirm !== undefined) fd.set("confirmTotal", String(confirm));
    start(async () => {
      const r = await bookFerryAction(fd);
      if (r.ok) router.push(r.to);
      else { setRes(r); if ("changed" in r) setConfirmTotal(r.changed.now); }
    });
  }

  return (
    <form ref={form} className="stack-6" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input type="hidden" name="sailingId" value={p.sailingId} />
      <input type="hidden" name="cur" value={cur} />
      <input type="hidden" name="count" value={pax.length} />
      {p.prefill ? <input type="hidden" name="fromBooking" value={p.prefill.fromBooking} /> : null}

      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <h2>الدرجة والعملة</h2>
          <CurSwitch curs={p.curs} cur={cur} onChange={changeCur} />
        </div>
        <div className="fr-classes" role="radiogroup" aria-label="الدرجة">
          {classes.map((k) => {
            const adult = p.fares.find((f) => f.klass === k && f.category === "ADULT");
            const pr = adult ? fareIn(adult, cur, p.rates) : null;
            return (
              <label key={k} className={`fr-class${k === klass ? " on" : ""}`}>
                <input type="radio" name="klass" value={k} checked={k === klass} onChange={() => { setKlass(k); setRes(null); }} />
                <b>{k}</b>
                <span className="caption">{pr !== null ? `الكبير ${money(pr, cur)}` : "—"}</span>
              </label>
            );
          })}
        </div>
      </section>

      <section className="card stack">
        <h2>الركاب</h2>
        {pax.map((x, i) => {
          const pr = lines[i];
          return (
            <fieldset key={x.key} className="fr-pax">
              <legend>الراكب {i + 1}{pr !== null ? <span className="fr-pax-price">{money(pr, cur)}</span> : <span className="nk-error"> الفئة دي ما ليها سعر في «{klass}»</span>}</legend>
              <div className="grid g2">
                <div className="nk-field"><label className="nk-label" htmlFor={`n${x.key}`}>الاسم زي ما في الجواز <span className="nk-req">*</span></label>
                  <input id={`n${x.key}`} className="nk-input" name={`p${i}_name`} required value={x.name} onChange={(e) => set(x.key, { name: e.target.value })} autoComplete="off" /></div>
                <div className="nk-field"><label className="nk-label" htmlFor={`c${x.key}`}>الفئة <span className="nk-req">*</span></label>
                  <SearchSelect id={`c${x.key}`} name={`p${i}_cat`} searchable={false} value={x.category} options={CATEGORIES.map((c) => ({ value: c.value, label: c.label }))}
                    onChange={(v) => { set(x.key, { category: v as FerryCategory }); setRes(null); }} /></div>
                <div className="nk-field"><label className="nk-label" htmlFor={`p${x.key}`}>رقم الجواز <span className="nk-req">*</span></label>
                  <input id={`p${x.key}`} className="nk-input" dir="ltr" name={`p${i}_no`} required minLength={5} value={x.passportNo} onChange={(e) => set(x.key, { passportNo: e.target.value })} autoComplete="off" /></div>
              </div>
              <FileDrop compact kind="doc" name={`p${i}_passport`} label="صورة الجواز" required existing={x.file ? { id: x.file } : null} hint="صورة صفحة البيانات أو PDF." />
              {pax.length > 1 ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => setPax((all) => all.filter((y) => y.key !== x.key))}>شيل الراكب دا</button> : null}
            </fieldset>
          );
        })}
        {pax.length < 20 ? <button type="button" className="nk-btn nk-btn-secondary" onClick={() => setPax((all) => [...all, { key: seq.current++, name: "", category: "ADULT", passportNo: "" }])}>+ أضف راكب</button> : null}
        <div className="grid g2">
          <div className="nk-field"><label className="nk-label" htmlFor="fr-phone">رقم تلفون للتواصل</label><input id="fr-phone" className="nk-input" dir="ltr" name="phone" defaultValue={p.prefill?.phone} /></div>
          <div className="nk-field"><label className="nk-label" htmlFor="fr-note">ملاحظة (اختياري)</label><input id="fr-note" className="nk-input" name="note" defaultValue={p.prefill?.note} /></div>
        </div>
      </section>

      <section className="card stack fr-total">
        <div className="fr-total-row"><span>الإجمالي</span><b>{total !== null ? money(total, cur) : "—"}</b></div>
        <div className="caption">
          {cur === "SDG" ? `بالجنيه: لما تضغط «ادفع بالجنيه» الإجمالي بيتثبّت ${p.holdHours} ساعات، تحوّل فيها وترفع الإشعار.` : rateFrom ? `آخر تحديث لسعر الجنيه: ${stamp(rateFrom)}.` : null}
          {manual ? " في سعر يدوي ثابت لبعض الفئات." : null}
        </div>
        {cur !== "SDG" ? <div className="caption">رصيدك بالـ{CUR_LABEL[cur]}: {money(p.balances[cur] ?? 0, cur)}</div> : null}

        {res && !res.ok && "message" in res ? <div className="nk-notice nk-notice-danger" role="alert"><div className="nk-notice-body">{res.message}</div></div> : null}
        {res && !res.ok && "changed" in res ? (
          <div className="nk-notice nk-notice-warning" role="alert">
            <div className="nk-notice-title">السعر اتغيّر</div>
            <div className="nk-notice-body stack-6">
              <div>كان <s>{money(res.changed.old, res.changed.cur)}</s>، وهسي <b>{money(res.changed.now, res.changed.cur)}</b>. ما خصمنا أي حاجة.</div>
              <div className="row"><button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={pending} onClick={() => { router.refresh(); submit(confirmTotal ?? undefined); }}>موافق، أكمل بالسعر الجديد</button></div>
            </div>
          </div>
        ) : null}
        {res && !res.ok && "short" in res ? (
          <div className="nk-notice nk-notice-warning" role="alert">
            <div className="nk-notice-title">رصيدك بالـ{CUR_LABEL[res.short.cur]} ما بيكفي</div>
            <div className="nk-notice-body stack-6">
              <div>المطلوب {money(res.short.need, res.short.cur)}، ورصيدك {money(res.short.have, res.short.cur)}. الناقص <b>{money(Math.round((res.short.need - res.short.have) * 100) / 100, res.short.cur)}</b>.</div>
              <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                <a className="nk-btn nk-btn-secondary nk-btn-sm" href={`/portal/topup?currency=${res.short.cur}`}>اشحن المحفظة</a>
                {res.short.alts.map((a) => (
                  <button key={a.cur} type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => changeCur(a.cur)}>
                    {a.cur === "SDG" ? `ادفع بالجنيه (${money(a.total, "SDG")})` : `ادفع بالـ${CUR_LABEL[a.cur]} (${money(a.total, a.cur)}${a.have !== null && a.have >= a.total ? "، رصيدك بيكفي" : ""})`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        <button type="submit" className="nk-btn nk-btn-primary" disabled={pending || total === null || !klass}>
          {pending ? "لحظة…" : cur === "SDG" ? "ادفع بالجنيه (تحويل)" : `ادفع ${total !== null ? money(total, cur) : ""} من المحفظة`}
        </button>
      </section>
    </form>
  );
}
