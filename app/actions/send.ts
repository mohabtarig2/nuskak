"use server";
import { db } from "@/lib/db";
import { actorName, can, currentUser } from "@/lib/auth";
import { str } from "@/lib/format";
import { activeChannels, getIntegrations, type Channel } from "@/lib/integrations";
import { sendManual } from "@/lib/notify";

export type SendState = { ok?: string; error?: string; at?: number } | null;

/** زر «إرسال» في جداول الطلبات: يرسل التأشيرة (أو تحديث الطلب) على واتساب أو البريد */
export async function sendAction(_prev: SendState, fd: FormData): Promise<SendState> {
  const u = await currentUser();
  if (!u) return { error: "سجّل الدخول أولاً." };
  const id = str(fd.get("id"));
  const channel = str(fd.get("channel")) as Channel;
  const to = str(fd.get("to"));
  const r = await db.visaRequest.findUnique({ where: { id }, select: { id: true, accountId: true, createdById: true, status: true, visaFileId: true } });
  if (!r) return { error: "الطلب غير موجود." };

  // الصلاحية: الإدارة، أو العميل صاحب الطلب
  const admin = u.role === "ADMIN";
  const owner = !!u.account && u.account.kind !== "SUPPLIER" && u.account.id === r.accountId && can(u, "track") && (can(u, "all_requests") || r.createdById === u.id);
  if (!admin && !owner) return { error: "ما عندك صلاحية على هذا الطلب." };
  const withVisa = fd.get("withVisa") === "on" && r.status === "approved" && !!r.visaFileId && (admin || can(u, "visas"));

  const cfg = await getIntegrations();
  if (!activeChannels(cfg).includes(channel)) return { error: "هذه القناة غير مفعّلة." };
  // واتساب للعميل: رقم الحساب المسجّل فقط، مهما أُرسل من الفورم
  let dest = to;
  if (channel === "whatsapp" && !admin) {
    const acc = await db.account.findUnique({ where: { id: r.accountId }, select: { phone: true } });
    if (!acc?.phone) return { error: "ما في رقم واتساب مسجّل لحسابك. تواصل مع الإدارة لإضافته." };
    dest = acc.phone;
  }
  if (!dest) return { error: channel === "whatsapp" ? "اكتب رقم واتساب." : "اكتب البريد." };

  const err = await sendManual({ requestId: r.id, channel, to: dest, withVisa, actorName: actorName(u), accountId: r.accountId });
  return err ? { error: err, at: Date.now() } : { ok: channel === "whatsapp" ? "وصلت على واتساب ✓" : "أُرسل البريد ✓", at: Date.now() };
}
