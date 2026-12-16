import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { activeChannels, getIntegrations, mailboxes } from "@/lib/integrations";
import { AUDIENCES, audienceWhere } from "@/lib/broadcast";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Flash } from "@/components/ui";
import { BroadcastComposer } from "@/components/broadcast-composer";
import { broadcastAction } from "@/app/actions/admin";

export const metadata = { title: "الإعلانات" };

const CH: Record<string, string> = { inapp: "داخل المنصة", email: "بريد", whatsapp: "واتساب" };

export default async function Notifications({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [cfg, agencies, pilgrims, accounts, history] = await Promise.all([
    getIntegrations(),
    db.account.count({ where: audienceWhere("agencies") }),
    db.account.count({ where: audienceWhere("pilgrims") }),
    db.account.findMany({ where: audienceWhere("all"), select: { id: true, name: true, kind: true, phone: true }, orderBy: { name: "asc" } }),
    db.broadcast.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  const stats = history.length
    ? await db.outboxMessage.groupBy({ by: ["broadcastId", "status"], _count: true, where: { broadcastId: { in: history.map((h) => h.id) } } })
    : [];
  const stat = (id: string, s: string) => stats.find((x) => x.broadcastId === id && x.status === s)?._count ?? 0;
  const names = Object.fromEntries(accounts.map((a) => [a.id, a.name]));
  const boxes = mailboxes(cfg.email.user);
  const senders = (cfg.email.senders.length ? cfg.email.senders : boxes.map((m) => m.email)).map((e) => ({
    value: e, label: `${e}${boxes.find((m) => m.email === e) ? ` — ${boxes.find((m) => m.email === e)!.label}` : ""}`,
  }));

  return (
    <>
      <PageHead title="الإعلانات" sub="قناة إعلانات للوكلاء والمعتمرين: داخل المنصة، بالبريد، أو واتساب — تراجع الشكل النهائي وتأكد قبل الإرسال" />
      <Flash sp={sp} />
      <form action={broadcastAction} className="card">
        <BroadcastComposer
          counts={{ agencies, pilgrims, all: agencies + pilgrims }}
          accounts={accounts.map((a) => ({ value: a.id, label: `${a.name} — ${a.kind === "AGENCY" ? "وكيل" : "معتمر"}${a.phone ? ` · ${a.phone}` : ""}` }))}
          active={activeChannels(cfg)}
          senders={senders}
          defaultSender={cfg.email.senders.find((s) => s.startsWith("info@")) ?? cfg.email.fromEmail}
        />
      </form>

      <section className="card">
        <h2>الإعلانات المُرسلة</h2>
        {history.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الوقت</th><th>العنوان</th><th>إلى</th><th>الطرق</th><th>الحالة</th><th>بواسطة</th></tr></thead>
            <tbody>{history.map((h) => {
              const sent = stat(h.id, "sent"), failed = stat(h.id, "failed"), pending = stat(h.id, "pending");
              return (
                <tr key={h.id}>
                  <td className="caption">{dateTime(h.createdAt)}</td>
                  <td><b>{h.title}</b><div className="caption" style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.body}</div></td>
                  <td>{h.audience === "account" ? names[h.accountId ?? ""] ?? "حساب" : AUDIENCES.find((a) => a.key === h.audience)?.label}<div className="caption num">{h.recipients} حساب</div></td>
                  <td>{h.channels.map((c) => <span key={c} className="chip" style={{ marginInlineEnd: 4 }}>{CH[c] ?? c}</span>)}</td>
                  <td className="caption num">
                    {h.channels.some((c) => c !== "inapp") ? <>
                      <span className="nk-ok-text">{sent} أُرسلت</span>
                      {pending ? <> · {pending} في الطريق</> : null}
                      {failed ? <> · <a className="nk-err-text" href="/admin/settings/advanced?tab=log">{failed} فشلت</a></> : null}
                      {h.skipped ? <> · {h.skipped} بدون عنوان</> : null}
                    </> : <span className="nk-ok-text">ظهر داخل المنصة</span>}
                  </td>
                  <td className="caption">{h.actorName}</td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <p className="caption">ما أرسلت أي إعلان بعد.</p>}
      </section>
    </>
  );
}
