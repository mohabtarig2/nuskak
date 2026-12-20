"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { actorName, requireAdmin } from "@/lib/auth";
import { mailRaw, waNumber, waSend } from "@/lib/channels";
import { getIntegrations } from "@/lib/integrations";
import { cleanBlocks, TEMPLATES } from "@/lib/campaign-email";
import { audienceCounts, campaignEmail, campaignPrice, sendCampaign, waMessage } from "@/lib/marketing";
import { RuleError } from "@/lib/requests";

export type MkResult = { ok: boolean; message: string };

const CH = ["email", "whatsapp", "inapp"];
const s = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "");

function readDraft(input: unknown) {
  const x = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const audience = s(x.audience, 60);
  return {
    name: s(x.name, 100).trim() || "حملة بدون اسم",
    audience: audience === "pilgrims" || audience === "contest" || /^contest:[\w-]{1,40}$/.test(audience) ? audience : "contest",
    channels: Array.isArray(x.channels) ? x.channels.filter((c): c is string => typeof c === "string" && CH.includes(c)) : [],
    subject: s(x.subject, 200), preheader: s(x.preheader, 200),
    blocks: cleanBlocks(x.blocks),
    waText: s(x.waText, 1500), appTitle: s(x.appTitle, 120), appBody: s(x.appBody, 600),
    link: s(x.link, 500).trim(),
  };
}

export async function newCampaignAction(fd: FormData) {
  await requireAdmin();
  const t = TEMPLATES.find((x) => x.key === fd.get("template")) ?? TEMPLATES[0];
  const c = await db.campaign.create({
    data: { name: t.key === "blank" ? "حملة جديدة" : t.name, channels: ["email", "whatsapp", "inapp"], subject: t.subject, preheader: t.preheader, blocks: t.blocks, waText: t.waText, appTitle: t.appTitle, appBody: t.appBody, link: t.link },
  });
  redirect(`/admin/marketing/${c.id}`);
}

export async function copyCampaignAction(fd: FormData) {
  await requireAdmin();
  const o = await db.campaign.findUnique({ where: { id: String(fd.get("id")) } });
  if (!o) redirect("/admin/marketing");
  const c = await db.campaign.create({
    data: { name: `${o.name} (نسخة)`.slice(0, 100), audience: o.audience, channels: o.channels, subject: o.subject, preheader: o.preheader, blocks: o.blocks ?? [], waText: o.waText, appTitle: o.appTitle, appBody: o.appBody, link: o.link },
  });
  redirect(`/admin/marketing/${c.id}`);
}

export async function deleteCampaignAction(fd: FormData) {
  await requireAdmin();
  await db.campaign.deleteMany({ where: { id: String(fd.get("id")), status: "draft" } });
  redirect("/admin/marketing?ok=" + encodeURIComponent("اتمسحت المسودة."));
}

export async function saveCampaignAction(id: string, input: unknown): Promise<MkResult> {
  await requireAdmin();
  const d = readDraft(input);
  const r = await db.campaign.updateMany({ where: { id, status: "draft" }, data: d });
  if (!r.count) return { ok: false, message: "الحملة اترسلت وما بتتعدّل. انسخها لو عايز تعدّل." };
  revalidatePath("/admin/marketing");
  return { ok: true, message: "اتحفظت." };
}

export async function countAudienceAction(audience: string) {
  await requireAdmin();
  try { return await audienceCounts(audience); } catch { return { people: 0, email: 0, whatsapp: 0, inapp: 0 }; }
}

/** تجربة: ترسل للإيميل أو الرقم اللي تكتبه انت، فوراً، بدون الجمهور */
export async function testCampaignAction(input: unknown, to: { email?: string; phone?: string }): Promise<MkResult> {
  const u = await requireAdmin();
  const d = readDraft(input);
  const cfg = await getIntegrations();
  const name = (u.name || "").split(/\s+/)[0] || "حبيبنا";
  const done: string[] = [];
  const price = await campaignPrice();
  try {
    if (to.email) {
      if (!cfg.email.enabled) throw new RuleError("البريد موقوف من الإعدادات المتقدمة.");
      if (!d.subject.trim() || !d.blocks.length) throw new RuleError("الإيميل محتاج عنوان ومحتوى.");
      const m = campaignEmail(d, to.email.trim(), name, price);
      await mailRaw(cfg.email, to.email.trim(), { ...m, subject: `[تجربة] ${m.subject}` });
      done.push("الإيميل");
    }
    if (to.phone) {
      if (!cfg.whatsapp.enabled) throw new RuleError("الواتساب موقوف من الإعدادات المتقدمة.");
      const n = waNumber(to.phone);
      if (!n) throw new RuleError("اكتب الرقم بمفتاح الدولة، مثلاً +249…");
      if (!d.waText.trim()) throw new RuleError("اكتب نص رسالة الواتساب.");
      await waSend(cfg.whatsapp, n, waMessage(d, name, n, price));
      done.push("الواتساب");
    }
  } catch (e) {
    return { ok: false, message: (done.length ? `وصل ${done.join(" و")}، لكن: ` : "") + (e instanceof Error ? e.message : String(e)) };
  }
  if (!done.length) return { ok: false, message: "اكتب إيميل أو رقم للتجربة." };
  return { ok: true, message: `وصلت تجربة ${done.join(" و")}. شوفها قبل ما ترسل للكل.` };
}

export async function sendCampaignAction(id: string, input: unknown): Promise<MkResult> {
  const u = await requireAdmin();
  const d = readDraft(input);
  const saved = await db.campaign.updateMany({ where: { id, status: "draft" }, data: d });
  if (!saved.count) return { ok: false, message: "الحملة اترسلت قبل كدا." };
  try {
    const r = await sendCampaign(id, actorName(u));
    revalidatePath("/admin/marketing");
    const parts = [r.email && `${r.email} إيميل`, r.whatsapp && `${r.whatsapp} واتساب`, r.inapp && `${r.inapp} إشعار في المنصة`].filter(Boolean);
    if (!parts.length) return { ok: true, message: "ما في زول في الجمهور ده عنده القنوات اللي اخترتها." };
    const end = r.end ? ` آخر رسالة حوالي ${r.end.toLocaleString("ar", { timeZone: "Africa/Khartoum", weekday: "long", hour: "numeric", minute: "2-digit" })}.` : "";
    return { ok: true, message: `اتجهزت الحملة: ${parts.join("، ")}. الرسائل بتطلع بالتدريج عشان ما تتحسب سبام.${end}` };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    throw e;
  }
}
