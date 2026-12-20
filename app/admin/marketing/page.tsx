import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { Empty, Flash } from "@/components/ui";
import { TEMPLATES } from "@/lib/campaign-email";
import { newCampaignAction } from "@/app/actions/marketing";

export const metadata = { title: "حملات التسويق" };

const CH: Record<string, string> = { email: "إيميل", whatsapp: "واتساب", inapp: "المنصة" };
const ST: Record<string, [string, string]> = { draft: ["مسودة", "neutral"], sending: ["بتترسل", "warning"], sent: ["اترسلت", "success"] };

export default async function Marketing({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [rows, consent, optOut] = await Promise.all([
    db.campaign.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.contestEntry.groupBy({ by: ["phone"], where: { marketing: true } }).then((r) => r.length),
    db.marketingOptOut.count(),
  ]);
  const ids = rows.filter((r) => r.status !== "draft").map((r) => r.id);
  const stats = ids.length ? await db.outboxMessage.groupBy({ by: ["campaignId", "channel", "status"], where: { campaignId: { in: ids } }, _count: true }) : [];
  const opens = ids.length ? await db.outboxMessage.groupBy({ by: ["campaignId"], where: { campaignId: { in: ids }, channel: "email", openedAt: { not: null } }, _count: true }) : [];
  const st = (id: string, ch: string, s?: string) => stats.filter((x) => x.campaignId === id && x.channel === ch && (!s || x.status === s)).reduce((a, x) => a + x._count, 0);
  return (
    <>
      <PageHead title="حملات التسويق" sub={`عروض بإيميل مصمم وواتساب وإشعار في المنصة. عندك ${consent} زول وافق على العروض من المسابقات${optOut ? `، و${optOut} ألغوا الاشتراك` : ""}.`} />
      <Flash sp={sp} />
      <section className="card">
        <h2 className="mk-h">ابدأ حملة جديدة</h2>
        <form action={newCampaignAction} className="mk-tpls">
          {TEMPLATES.map((t) => (
            <button key={t.key} name="template" value={t.key} className="mk-tpl">
              <b>{t.name}</b>
              <span>{t.key === "blank" ? "ابدأ من الصفر" : t.subject.replace("{name}، ", "")}</span>
            </button>
          ))}
        </form>
      </section>
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الحملة</th><th>القنوات</th><th>الحالة</th><th>الإيميل</th><th>الفتح</th><th>الواتساب</th><th>المنصة</th></tr></thead>
            <tbody>{rows.map((c) => {
              const s = ST[c.status] ?? ST.draft;
              const es = st(c.id, "email", "sent"), et = st(c.id, "email");
              const op = opens.find((o) => o.campaignId === c.id)?._count ?? 0;
              return (
                <tr key={c.id}>
                  <td><Link href={`/admin/marketing/${c.id}`}>{c.name}</Link><div className="mk-sub">{(c.sentAt ?? c.createdAt).toLocaleDateString("ar", { day: "numeric", month: "short" })}</div></td>
                  <td>{c.channels.map((x) => CH[x]).join("، ") || "—"}</td>
                  <td><span className={`nk-badge nk-badge-${s[1]}`}><span className="nk-dot" />{s[0]}</span></td>
                  <td className="num">{c.status === "draft" ? "—" : `${es} من ${et}`}</td>
                  <td className="num">{c.status === "draft" || !es ? "—" : `${Math.round((op / es) * 100)}٪`}</td>
                  <td className="num">{c.status === "draft" ? "—" : `${st(c.id, "whatsapp", "sent")} من ${st(c.id, "whatsapp")}`}</td>
                  <td className="num">{c.status === "draft" ? "—" : c.inapp}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>ما في حملات لسه. اختار قالب فوق وعدّله بالطريقة الدايرها.</Empty>}
      </section>
    </>
  );
}
