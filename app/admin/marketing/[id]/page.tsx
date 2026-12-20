import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { PageHead } from "@/components/shell";
import { Button, Flash } from "@/components/ui";
import { cleanBlocks } from "@/lib/campaign-email";
import { activeChannels, getIntegrations } from "@/lib/integrations";
import { BASE, campaignPrice, campaignStats, PACE } from "@/lib/marketing";
import { CampaignEditor } from "@/components/campaign-editor";
import { copyCampaignAction, deleteCampaignAction } from "@/app/actions/marketing";

export const metadata = { title: "حملة تسويق" };

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireAdmin();
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) notFound();
  const [contests, cfg, price] = await Promise.all([

    db.contest.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, title: true }, take: 50 }),
    getIntegrations(),
    campaignPrice(),
  ]);
  const on = activeChannels(cfg);
  const stats = c.status === "draft" ? null : await campaignStats(id);
  return (
    <>
      <PageHead title={c.name} sub={c.status === "draft" ? "صمّم الرسالة، جرّبها على إيميلك ورقمك، وبعدين أرسلها." : `اترسلت ${c.sentAt?.toLocaleString("ar", { timeZone: "Africa/Khartoum", dateStyle: "medium", timeStyle: "short" }) ?? ""} بواسطة ${c.actorName}`}>
        <Button href="/admin/marketing">كل الحملات</Button>
        <form action={copyCampaignAction}><input type="hidden" name="id" value={c.id} /><Button type="submit">انسخ الحملة</Button></form>
        {c.status === "draft" ? <form action={deleteCampaignAction}><input type="hidden" name="id" value={c.id} /><Button type="submit" variant="ghost">امسح المسودة</Button></form> : null}
      </PageHead>
      <Flash sp={sp} />
      {stats ? (
        <section className="mk-stats">
          <div><b>{stats.email.sent}</b><span>إيميل وصل{stats.email.pending ? ` · ${stats.email.pending} في الطريق` : ""}{stats.email.failed ? ` · ${stats.email.failed} فشل` : ""}</span></div>
          <div><b>{stats.email.sent ? Math.round((stats.opened / stats.email.sent) * 100) : 0}٪</b><span>فتحوا الإيميل ({stats.opened})</span></div>
          <div><b>{stats.clicked}</b><span>ضغطوا على رابط</span></div>
          <div><b>{stats.whatsapp.sent}</b><span>واتساب وصل{stats.whatsapp.pending ? ` · ${stats.whatsapp.pending} في الطريق` : ""}{stats.whatsapp.failed ? ` · ${stats.whatsapp.failed} فشل` : ""}</span></div>
          <div><b>{c.inapp}</b><span>إشعار في المنصة</span></div>
        </section>
      ) : null}
      <CampaignEditor
        id={c.id}
        locked={c.status !== "draft"}
        base={BASE()}
        price={price}
        on={on.filter((x) => x === "email" || x === "whatsapp") as string[]}
        me={{ email: u.email, phone: u.phone ?? "" }}
        contests={contests}
        pace={PACE}
        initial={{ name: c.name, audience: c.audience, channels: c.channels, subject: c.subject, preheader: c.preheader, blocks: cleanBlocks(c.blocks), waText: c.waText, appTitle: c.appTitle, appBody: c.appBody, link: c.link }}
      />
    </>
  );
}
