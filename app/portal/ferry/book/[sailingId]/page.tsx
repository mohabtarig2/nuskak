import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayLabel, type Cur } from "@/lib/ferry";
import { audienceOf, availableCurs, currentRates, faresFor, ferryCfg, preferredCur, sailingBookable, seatsLeft, seatsTaken, withSurcharge } from "@/lib/ferry-store";
import { balanceOf } from "@/lib/wallet";
import { FerryBookForm } from "@/components/ferry/book-form";
import { PageHead } from "@/components/shell";
import { Notice } from "@/components/ui";

export const metadata = { title: "احجز تذكرة باخرة" };

export default async function BookFerry({ params, searchParams }: { params: Promise<{ sailingId: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ sailingId }, sp] = await Promise.all([params, searchParams]);
  const u = await requireCustomer();
  const s = await db.ferrySailing.findUnique({ where: { id: sailingId }, include: { ship: true } });
  if (!s || !s.ship.active) notFound();
  const aud = audienceOf(u);
  const [rawFares, rates, cfg, pref, sar, aed, taken] = await Promise.all([faresFor(aud, [s.shipId]), currentRates(), ferryCfg(), preferredCur(u.id), balanceOf(db, u.account.id, "SAR"), balanceOf(db, u.account.id, "AED"), seatsTaken(db, [s.id])]);
  const fares = rawFares.map((f) => withSurcharge(f, Number(s.surcharge)));
  const left = seatsLeft(s, taken.get(s.id) ?? 0);
  const curs = availableCurs(cfg, rates);
  // «غيّر العملة» من حجز منتظر إشعار: نفس الركاب والبيانات
  const from = sp.from ? await db.ferryBooking.findFirst({ where: { id: sp.from, accountId: u.account.id, status: "HELD", sailingId }, include: { passengers: true } }) : null;
  const head = <PageHead title={`${s.ship.name} · ${dayLabel(s.departAt, true)}`} sub={`${s.fromPort} ← ${s.toPort}${s.ship.note ? ` · ${s.ship.note}` : ""}`}><Link className="nk-btn nk-btn-secondary" href="/portal/ferry">رجوع للجدول</Link></PageHead>;
  if (!sailingBookable(s, cfg.cutoffHours)) return <>{head}<Notice tone="warning" title="الحجز في الرحلة دي اتقفل">اختار يوم تاني من <Link href="/portal/ferry">الجدول</Link>.</Notice></>;
  if (left === 0) return <>{head}<Notice tone="warning" title="الرحلة دي اكتملت">ما فاضل فيها مقاعد. اختار يوم تاني من <Link href="/portal/ferry">الجدول</Link>.</Notice></>;
  if (!fares.length) return <>{head}<Notice tone="warning" title="الأسعار ما متاحة لحسابك لسه">{aud === "public" ? "أسعار المعتمرين للعبّارة دي لسه ما اتنزّلت. كلّمنا في واتساب ونحجز ليك." : "ما في أسعار للعبّارة دي لسه."}</Notice></>;
  return (
    <>
      {head}
      {left !== null && left <= 10 ? <Notice tone="warning" title={`فاضل ${left} مقعد بس`}>احجز بدري قبل ما تكمل.</Notice> : null}
      {from ? <Notice title="بتعدّل حجز منتظر إشعار">لما ترسل، الحجز القديم ({from.code}) بيتلغى ويتعمل الجديد.</Notice> : null}
      <FerryBookForm sailingId={s.id} fares={fares} rates={rates} curs={curs} initialCur={(pref ?? (from?.currency as Cur | undefined) ?? "SDG") as Cur} holdHours={cfg.holdHours}
        balances={{ SAR: sar, AED: aed }}
        prefill={from ? { klass: from.klass, phone: from.phone ?? "", note: from.note, fromBooking: from.id, passengers: from.passengers.map((p) => ({ name: p.name, category: p.category, passportNo: p.passportNo, file: p.passportFileId })) } : undefined} />
    </>
  );
}
