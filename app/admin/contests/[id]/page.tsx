import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { cleanQuestions, contestState, STATE_LABEL } from "@/lib/contests";
import { db } from "@/lib/db";
import { dateTime, isoDate } from "@/lib/format";
import { sourceName } from "@/lib/sources";
import { drawWinnerAction } from "@/app/actions/contests";
import { PageHead } from "@/components/shell";
import { Submit } from "@/components/client";
import { Button, Empty, Flash, Notice } from "@/components/ui";
import { SourceIcon } from "@/components/source-icon";
import { ContestEditor } from "@/components/contest-editor";

export const metadata = { title: "مسابقة" };

export default async function EditContest({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  await requireAdmin();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const c = await db.contest.findUnique({ where: { id }, include: { entries: { orderBy: { createdAt: "desc" }, take: 500 } } });
  if (!c) notFound();
  const all = await db.contestEntry.count({ where: { contestId: id } });
  const right = await db.contestEntry.count({ where: { contestId: id, total: { gt: 0 }, score: { equals: db.contestEntry.fields.total } } });
  // كم زول دخل من رابط كل مشارك، ومنو دعا منو
  const refs = await db.contestEntry.groupBy({ by: ["refId"], where: { contestId: id, refId: { not: null } }, _count: true });
  const invites = new Map(refs.map((r) => [r.refId as string, r._count]));
  const names = new Map((await db.contestEntry.findMany({ where: { id: { in: c.entries.map((e) => e.refId).filter((x): x is string => !!x) } }, select: { id: true, first: true, father: true } })).map((e) => [e.id, `${e.first} ${e.father}`]));
  const top = [...invites.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const w = c.winnerId ? c.entries.find((e) => e.id === c.winnerId) ?? await db.contestEntry.findUnique({ where: { id: c.winnerId } }) : null;
  const st = contestState(c, all), [stLabel, stTone] = STATE_LABEL[st];
  const ctl = (op: string, label: string, confirm?: string, variant: "primary" | "secondary" | "ghost" = "secondary") => (
    <form action={drawWinnerAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value={op} /><Submit size="sm" variant={variant} confirm={confirm}>{label}</Submit></form>
  );
  return (
    <>
      <PageHead title={c.title} sub={`${all} مشارك، منهم ${right} جاوبوا كل الأسئلة صح.`}>
        {all ? <Button href={`/admin/contests/${c.id}/csv`}>نزّل المشاركين (Excel)</Button> : null}
      </PageHead>
      <Flash sp={sp} />
      <section className="card">
        <div className="card-head"><h2>التحكم</h2><span className={`nk-badge nk-badge-${stTone}`}><span className="nk-dot" />{stLabel}</span></div>
        <div className="row" style={{ gap: 8 }}>
          {c.paused ? ctl("resume", "شغّلها تاني", undefined, "primary") : ctl("pause", "أوقفها مؤقتاً", "توقف التسجيل الجديد؟ الصفحة بتفضل ظاهرة، والمشاركين بيشوفوا روابطهم.")}
          <span className="caption">{c.maxEntries ? `المشاركين ${all} من ${c.maxEntries}${all >= c.maxEntries ? "، العدد اكتمل والتسجيل اتقفل" : `، باقي ${c.maxEntries - all}`}.` : "بدون حد لعدد المشاركين. تقدر تحدده تحت في «أقصى عدد مشاركين»."}</span>
        </div>
      </section>
      <section className="card">
        <div className="card-head"><h2>الفائز</h2></div>
        {w ? (
          <Notice tone="success" title={`الفائز: ${w.first} ${w.father} ${w.grand}`}>
            واتساب: <bdi dir="ltr">{w.phone}</bdi> · {w.email}. اسمه المختصر ظاهر في صفحة المسابقة، والمسابقة اتقفلت.
            <form action={drawWinnerAction} style={{ marginTop: 8 }}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="clear" /><Submit size="sm" variant="ghost" confirm="تشيل الفائز وترجع المسابقة مفتوحة؟">شيل الفائز</Submit></form>
          </Notice>
        ) : (
          <form action={drawWinnerAction} className="row"><input type="hidden" name="id" value={c.id} />
            <Submit disabled={!right} confirm="القرعة بتختار فائز عشوائي من الجاوبوا كل الأسئلة صح، وبتقفل المسابقة. نبدأ؟">اعمل قرعة</Submit>
            <span className="caption">{right ? `بتختار واحد عشوائي من ${right} جاوبوا صح.` : "لسه ما في زول جاوب كل الأسئلة صح."} أو اختار الفائز بيدك من لستة المشاركين تحت، بزر «اختاره فائز».</span>
          </form>
        )}
      </section>
      {top.length ? <section className="card">
        <div className="card-head"><h2>أكتر ناس جابوا مشاركين</h2></div>
        <ol className="stack" style={{ margin: 0, paddingInlineStart: 20 }}>{top.map(([rid, n]) => { const e = c.entries.find((x) => x.id === rid); return <li key={rid}>{e ? `${e.first} ${e.father} ${e.grand}` : "مشارك"}: <b>{n}</b> {n === 1 ? "زول" : "ناس"}{e ? <span className="caption"> · <bdi dir="ltr">{e.phone}</bdi></span> : null}</li>; })}</ol>
      </section> : null}
      <section className="card">
        <div className="card-head"><h2>المشاركين</h2><span>{all > 500 ? "آخر 500، والباقي في ملف Excel" : null}</span></div>
        {c.entries.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الاسم</th><th>واتساب والإيميل</th><th>المدينة</th><th>اعتمر قبل؟</th><th>النتيجة</th><th>دعا</th><th>جا من</th><th>الوقت</th><th><span className="sr">اختيار</span></th></tr></thead>
            <tbody>{c.entries.map((e) => (
              <tr key={e.id}>
                <td>{e.first} {e.father} {e.grand}{e.id === c.winnerId ? <div className="caption">🏆 الفائز</div> : null}{e.marketing ? null : <div className="caption">ما وافق على العروض</div>}</td>
                <td><bdi dir="ltr">{e.phone}</bdi><div className="caption"><bdi dir="ltr">{e.email}</bdi></div></td>
                <td>{e.city || "—"}</td>
                <td>{e.umrahBefore === null ? "—" : e.umrahBefore ? "أيوه" : "لسه"}</td>
                <td><span className={`nk-badge nk-badge-${e.score === e.total ? "success" : "neutral"}`}>{e.score} من {e.total}</span></td>
                <td className="num">{invites.get(e.id) ?? 0}</td>
                <td>{e.refId && names.get(e.refId) ? <span>رابط {names.get(e.refId)}</span> : e.source ? <span className="row" style={{ gap: 6, flexWrap: "nowrap" }}><SourceIcon k={e.source} size={20} />{sourceName(e.source)}</span> : "—"}</td>
                <td>{dateTime(e.createdAt)}</td>
                <td>{e.id === c.winnerId ? null : (
                  <form action={drawWinnerAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="pick" /><input type="hidden" name="entryId" value={e.id} />
                    <Submit size="sm" variant="ghost" confirm={`تختار ${e.first} ${e.father} ${e.grand} فائز؟${c.winnerId ? " الفائز الحالي بيتشال." : ""} المسابقة بتتقفل واسمه بيظهر في صفحتها.`}>اختاره فائز</Submit>
                  </form>
                )}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <Empty>ما في مشاركين لسه. انشر رابط المسابقة في صفحاتك وقروبات واتساب.</Empty>}
      </section>
      <ContestEditor key={c.updatedAt.toISOString()} initial={{ id: c.id, slug: c.slug, title: c.title, prize: c.prize, body: c.body, endsAt: isoDate(c.endsAt), ask: c.ask, maxEntries: c.maxEntries ? String(c.maxEntries) : "", published: c.published, questions: cleanQuestions(c.questions) }} />
    </>
  );
}
