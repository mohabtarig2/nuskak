import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { siteBase } from "@/lib/articles-store";
import { currentUser } from "@/lib/auth";
import { bankOf, CLOSED_MSG, contestState, pickQuestions, shortName } from "@/lib/contests";
import { db } from "@/lib/db";
import { memo, PUBLIC_TTL } from "@/lib/memo";
import { dateOnly, dateTime } from "@/lib/format";
import { ContestSteps } from "@/components/site/contest-steps";
import { ContestMine } from "@/components/site/contest-mine";
import { logoutAction } from "@/app/actions/auth";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string>> };
// المسابقة نفسها تتحفظ نص دقيقة (الصفحة الأكتر زيارة وقت الإعلان)، وبيانات المشارك دايماً جديدة
const find = async (slug: string) => { const s = decodeURIComponent(slug); return memo(`contest:${s}`, PUBLIC_TTL, () => db.contest.findFirst({ where: { slug: s, published: true } })); };

export async function generateMetadata({ params, searchParams }: P): Promise<Metadata> {
  const c = await find((await params).slug);
  if (!c) return {};
  const ref = (await searchParams).ref;
  const inv = ref && /^[a-z0-9]{6,12}$/.test(ref) ? await db.contestEntry.findFirst({ where: { code: ref, contestId: c.id }, select: { first: true } }) : null;
  const url = `${siteBase()}/contests/${encodeURIComponent(c.slug)}`;
  const title = inv ? `${inv.first} دعاك لـ${c.title}` : c.title;
  const description = c.prize ? `شارك مجاناً، والجائزة ${c.prize}.` : "شارك مجاناً في مسابقة زائرون.";
  return { title, description, alternates: { canonical: url }, openGraph: { title, description, url, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

export default async function ContestPage({ params, searchParams }: P) {
  const [c, sp, u] = await Promise.all([params.then((p) => find(p.slug)), searchParams, currentUser()]);
  if (!c) notFound();
  const st = contestState(c, await memo(`contest-n:${c.id}`, 10_000, () => db.contestEntry.count({ where: { contestId: c.id } }))), open = st === "open", over = st === "won" || st === "ended";
  const pilgrim = u && u.role !== "ADMIN" && u.account?.kind === "PILGRIM" ? u : null;
  const mine = pilgrim ? await db.contestEntry.findUnique({ where: { contestId_userId: { contestId: c.id, userId: pilgrim.id } } }) : null;
  const invited = mine ? await db.contestEntry.findMany({ where: { refId: mine.id }, orderBy: { createdAt: "desc" }, select: { first: true, father: true, createdAt: true } }) : [];
  const refCode = sp.ref && /^[a-z0-9]{6,12}$/.test(sp.ref) ? sp.ref : undefined;
  const inviter = refCode && !mine ? await db.contestEntry.findFirst({ where: { code: refCode, contestId: c.id }, select: { first: true, father: true } }) : null;
  const w = c.winnerId ? await db.contestEntry.findUnique({ where: { id: c.winnerId } }) : null;
  return (
    <section className="zs-sec"><div className="zs-wrap narrow">
      <h1 className="zs-gift-h">{c.title}</h1>
      {c.endsAt && open ? <p className="zs-gift-lead">آخر يوم للمشاركة: {dateOnly(c.endsAt)}</p> : null}
      {u && !pilgrim ? (
        <form action={logoutAction} className="zs-ct-box zs-ct-done">
          <input type="hidden" name="next" value={`/contests/${encodeURIComponent(c.slug)}`} />
          <p>انت داخل بحساب {u.role === "ADMIN" ? "الإدارة" : "وكالة"}، والمسابقة للمعتمرين. عشان تشارك أو تجرّب زر Gmail، اطلع من الحساب ده.</p>
          <button className="zs-btn gold">اطلع وجرّب بـ Gmail</button>
        </form>
      ) : null}
      {mine ? <ContestMine name={mine.first} title={c.title} prize={c.prize} link={`${siteBase()}/c/${mine.code}`} score={mine.score} total={mine.total}
        invited={invited.map((x) => ({ name: `${x.first} ${x.father}`, at: dateTime(x.createdAt) }))} /> : null}
      {!mine && open && (!u || pilgrim) ? <ContestSteps slug={c.slug} title={c.title} prize={c.prize} questions={pickQuestions(bankOf(c), c.ask)} refCode={refCode}
        inviter={inviter ? `${inviter.first} ${inviter.father}` : undefined} me={pilgrim?.googleId ? { name: pilgrim.name, email: pilgrim.email, phone: pilgrim.phone ?? "" } : null} emailOnly={pilgrim && !pilgrim.googleId ? pilgrim.email : undefined} /> : null}
      {over ? <div className="zs-ct-box zs-ct-done" style={{ marginTop: mine ? 16 : 0 }}><Trophy size={40} aria-hidden /><h2>المسابقة انتهت</h2>{w ? <p>مبروك للفائز: <b>{shortName(w)}</b></p> : <p>بنعلن الفائز هنا قريب إن شاء الله.</p>}<p><Link href="/contests">شوف المسابقات التانية</Link></p></div> : null}
      {!open && !over && !mine ? <div className="zs-ct-box zs-ct-done"><Trophy size={40} aria-hidden /><h2>{st === "full" ? "اكتمل العدد" : "موقوفة مؤقتاً"}</h2><p>{CLOSED_MSG[st]}</p><p><Link href="/contests">شوف المسابقات التانية</Link></p></div> : null}
      {c.body ? <div className="zs-ct-terms"><h2>الشروط والتفاصيل</h2>{c.body.split(/\n+/).map((l, k) => <p key={k}>{l}</p>)}</div> : null}
      <p className="zs-tool-hint">المشاركة مجانية، وما بنطلب منك أي قروش. بياناتك عندنا بس وما بنشاركها مع أي زول.</p>
    </div></section>
  );
}
