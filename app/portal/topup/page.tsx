import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { currentRate, makeLock } from "@/lib/rates";
import { dateTime, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { BankAccountCard, Field, Flash, Notice } from "@/components/ui";
import { BankCardActions, ConfirmGate, Submit } from "@/components/client";
import { topupAction } from "@/app/actions/portal";
import { giftNeed } from "@/lib/gifts";
import { GiftSteps } from "@/components/gift-steps";
import { FileDrop } from "@/components/upload";

export const metadata = { title: "شحن الرصيد" };

export default async function TopUp({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer("topup");
  const s = await getSettings();
  const currency = sp.currency === "AED" ? "AED" : "SAR";
  const pay = sp.pay === "SDG" ? "SDG" : currency;
  // جاي من هدية منتظرة: المبلغ المتبقي جاهز، ويرجع ليها بعد رفع الإشعار
  const gift = sp.gift ? await db.gift.findFirst({ where: { id: sp.gift, buyerId: u.account.id, currency, status: "AWAITING" } }) : null;
  const need = gift ? (await giftNeed(gift)).need : 0;
  const amount = Number(sp.amount ?? "") || (need > 0 ? need : null);
  const g = gift ? `&gift=${gift.id}` : "";
  const accounts = await db.receivingAccount.findMany({ where: { active: true, currency: pay }, orderBy: { createdAt: "asc" } });
  const rate = pay === "SDG" ? await currentRate(currency, s) : null;
  const lockedAt = Date.now();
  const lock = rate?.row ? makeLock(u.account.id, rate.row.id, lockedAt) : "";
  const until = new Date(lockedAt + s.sdgLockHours * 36e5);
  const sdg = rate?.rate && amount ? Math.round(amount * rate.rate) : null;
  const wa = s.accountsWhatsapp ? `https://wa.me/${s.accountsWhatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`السلام عليكم، أبغى أتأكد من مبلغ الشحن بالجنيه: ${amount ?? ""} ${currency}${sdg ? ` = ${sdg} SDG` : ""}`)}` : null;
  const step1 = `/portal/topup?currency=${currency}&pay=${pay}${g}`;

  return (
    <>
      <PageHead title="شحن الرصيد" sub="اختر العملة ← حوّل على الحساب ← ارفع الإشعار ← تعتمد الإدارة ويزيد رصيدك." />
      {gift ? <GiftSteps at={2} /> : null}
      <Flash sp={sp} />
      {gift ? <Notice tone="info" title={`هديتك إلى ${gift.greetName}`}>{need > 0 ? <>باقي ليها <strong>{money(need, currency)}</strong>. حوّل المبلغ وارفع الإشعار، والهدية تجهز تلقائياً بعد الاعتماد.</> : "إشعارك وصل وبانتظار الاعتماد، ما محتاج تحوّل تاني."} <Link href={`/portal/gifts/${gift.id}`}>شوف الهدية</Link></Notice> : null}

      <section className="card">
        <h2>1. عملة المحفظة وطريقة الدفع</h2>
        <div className="row">
          {(gift ? [currency] as const : (["SAR", "AED"] as const)).map((c) => <Link key={c} className={`nk-btn ${currency === c ? "nk-btn-primary" : "nk-btn-secondary"}`} href={`/portal/topup?currency=${c}&pay=${pay === "SDG" ? "SDG" : c}${g}`}>محفظة {c}</Link>)}
        </div>
        <div className="row">
          <Link className={`nk-btn nk-btn-sm ${pay !== "SDG" ? "nk-btn-primary" : "nk-btn-secondary"}`} href={`/portal/topup?currency=${currency}&pay=${currency}${g}`}>حوّل بـ {currency}</Link>
          <Link className={`nk-btn nk-btn-sm ${pay === "SDG" ? "nk-btn-primary" : "nk-btn-secondary"}`} href={`/portal/topup?currency=${currency}&pay=SDG${g}`}>اشحن بالجنيه السوداني</Link>
        </div>
        {pay === "SDG" ? <p className="caption">الجنيه عملة دفع فقط: المبلغ يُضاف لمحفظتك بالـ {currency} عشان رصيدك ما يخسر قيمته.</p> : null}
      </section>

      {pay === "SDG" && !rate?.usable ? (
        <Notice tone="warning" title="الدفع بالجنيه مقفول مؤقتاً">سعر صرف اليوم لم يُحدَّث بعد. جرّب لاحقاً أو حوّل بـ {currency}.</Notice>
      ) : !accounts.length ? (
        <Notice tone="warning">لا يوجد حساب استلام متاح لهذه العملة حالياً. تواصل مع زائرون.</Notice>
      ) : pay === "SDG" && !amount ? (
        <form className="card" action="/portal/topup">
          <h2>2. المبلغ المطلوب بالـ {currency}</h2>
          <input type="hidden" name="currency" value={currency} /><input type="hidden" name="pay" value="SDG" />{gift ? <input type="hidden" name="gift" value={gift.id} /> : null}
          <div className="grid g2"><Field label={`المبلغ بالـ ${currency}`} name="amount" type="number" ltr required step="1" min="1" hint={`سعر اليوم: 1 ${currency} = ${rate?.rate} SDG`} /></div>
          <div><button className="nk-btn nk-btn-primary">احسب المبلغ بالجنيه</button></div>
        </form>
      ) : (
        <form action={topupAction} className="stack-6">
          <input type="hidden" name="currency" value={currency} />
          <input type="hidden" name="payCurrency" value={pay} />
          {gift ? <input type="hidden" name="gift" value={gift.id} /> : null}
          {pay === "SDG" ? <input type="hidden" name="lock" value={lock} /> : null}

          {pay === "SDG" && sdg ? (
            <section className="card">
              <h2>2. المبلغ بالجنيه</h2>
              <div className="stat dark" style={{ maxWidth: 420 }}>
                <span className="k">حوّل بالضبط</span>
                <span className="v" dir="ltr" style={{ textAlign: "right" }}>{money(sdg)} <span className="num" style={{ fontSize: 15, color: "#D9A852" }}>SDG</span></span>
                <span className="s">مقابل <span className="num">{money(amount, currency)}</span> · سعر {rate!.rate} · صالح حتى {dateTime(until)}</span>
              </div>
              <input type="hidden" name="amount" value={amount ?? ""} />
              <Notice tone="warning" title="قبل ما تحوّل، ارجع لقسم الحسابات في زائرون وتأكد من المبلغ بالجنيه.">
                سعر الجنيه ممكن يتغير في أي لحظة، والمبلغ المعروض صالح فقط حتى <strong>{dateTime(until)}</strong>. أي تحويل بعد انتهاء المدة أو بدون تأكيد يُحسب بسعر لحظة الاعتماد، وممكن يطلع رصيدك بالريال أقل من المتوقع.
                {wa ? <div style={{ marginTop: 8 }}><a className="nk-btn nk-btn-secondary nk-btn-sm" href={wa} target="_blank" rel="noreferrer">تواصل مع الحسابات</a></div> : null}
              </Notice>
              {gift ? null : <Link href={step1}>غيّر المبلغ</Link>}
            </section>
          ) : (
            <section className="card">
              <h2>2. المبلغ</h2>
              <div className="grid g2"><Field label={`المبلغ بالـ ${currency}`} name="amount" type="number" ltr required step="0.01" min="1" defaultValue={amount ?? undefined} /></div>
            </section>
          )}

          <section className="card">
            <h2>3. حوّل على أحد الحسابات</h2>
            <div className="row" style={{ alignItems: "flex-start" }}>
              {accounts.map((a, i) => (
                <div key={a.id} className="stack" style={{ gap: 10 }}>
                  <label className="nk-check"><input type="radio" name="receivingAccountId" value={a.id} defaultChecked={i === 0} required /> حوّلت على هذا الحساب</label>
                  <BankAccountCard id={`card-${a.id}`} type={a.type} bankName={a.bankName} accountName={a.holderName} accountNumber={a.accountNumber} iban={a.iban} phone={a.phone} branch={a.branch} currency={a.currency} note={a.note} />
                  <BankCardActions targetId={`card-${a.id}`} copyText={a.iban ?? a.accountNumber ?? a.phone} fileName={`zairoon-${a.currency}-${a.bankName}`} />
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <h2>4. ارفع الإشعار</h2>
            {pay === "SDG" ? (
              <ConfirmGate label="تأكدت من المبلغ بالجنيه مع قسم الحسابات">
                <div className="grid g2" style={{ marginBottom: 12 }}>
                  <Field label="رقم العملية / المرجع" name="transferRef" ltr placeholder="مثلاً: 2512100345" hint="موجود في الإشعار. يسرّع المطابقة ويمنع تكرار نفس التحويل." autoComplete="off" />
                  <Field label="اسم المحوِّل (اختياري)" name="payerName" hint="لو التحويل من حساب باسم شخص آخر." autoComplete="off" />
                </div>
                <FileDrop name="receipt" kind="receipt" label="صورة إشعار التحويل" required hint="لقطة شاشة أو صورة الإشعار، أو PDF. تُضغط تلقائياً." />
                <div><Submit size="lg">ارفع الإشعار</Submit></div>
              </ConfirmGate>
            ) : (
              <>
                <div className="grid g2" style={{ marginBottom: 12 }}>
                  <Field label="رقم العملية / المرجع" name="transferRef" ltr placeholder="مثلاً: 2512100345" hint="موجود في الإشعار. يسرّع المطابقة ويمنع تكرار نفس التحويل." autoComplete="off" />
                  <Field label="اسم المحوِّل (اختياري)" name="payerName" hint="لو التحويل من حساب باسم شخص آخر." autoComplete="off" />
                </div>
                <FileDrop name="receipt" kind="receipt" label="صورة إشعار التحويل" required hint="لقطة شاشة أو صورة الإشعار، أو PDF. تُضغط تلقائياً." />
                <div><Submit size="lg">ارفع الإشعار</Submit></div>
              </>
            )}
          </section>
        </form>
      )}
    </>
  );
}
