import { db } from "@/lib/db";
import { BASE, readUnsubscribe } from "@/lib/marketing";

/** إلغاء الاشتراك من رسائل التسويق: GET صفحة تأكيد، POST يلغي (زر Gmail بيرسل POST مباشرة) */
const page = (title: string, body: string, form = "") => new Response(`<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} | زائرون</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F3EBDD;font-family:Tahoma,'Segoe UI',Arial,sans-serif;color:#14231C}.c{background:#fff;max-width:440px;margin:20px;padding:34px 28px;border-radius:18px;text-align:center;box-shadow:0 10px 30px rgba(20,35,28,.08)}h1{font-size:22px;margin:0 0 10px}p{color:#4A4436;line-height:1.9;margin:0 0 18px}button,a.b{display:inline-block;border:0;cursor:pointer;background:#D9A852;color:#14231C;font:bold 16px inherit;font-family:inherit;padding:13px 26px;border-radius:12px;text-decoration:none}a.l{color:#7A5A1E;font-size:14px}</style></head>
<body><div class="c"><h1>${title}</h1><p>${body}</p>${form}<p style="margin:18px 0 0"><a class="l" href="${BASE()}">zairoon.com</a></p></div></body></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

const hide = (c: string) => (c.includes("@") ? c.replace(/^(.{2}).*(@.*)$/, "$1•••$2") : `${c.slice(0, 4)}•••${c.slice(-2)}`);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const contact = readUnsubscribe(u.searchParams.get("c") ?? "", u.searchParams.get("s") ?? "");
  if (!contact) return page("الرابط ما صحيح", "الرابط ناقص أو اتغيّر. افتحه من الرسالة نفسها.");
  if (await db.marketingOptOut.findUnique({ where: { contact } })) return page("انت ملغي الاشتراك", `ما حنرسل عروض تانية لـ <b dir="ltr">${hide(contact)}</b>.`);
  return page("إلغاء الاشتراك", `ما عايز عروض زائرون تصلك على <b dir="ltr">${hide(contact)}</b>؟ رسائل طلباتك وتأشيرتك بتصلك عادي.`,
    `<form method="post"><button type="submit">ألغِ الاشتراك</button></form>`);
}

export async function POST(req: Request) {
  const u = new URL(req.url);
  const contact = readUnsubscribe(u.searchParams.get("c") ?? "", u.searchParams.get("s") ?? "");
  if (!contact) return page("الرابط ما صحيح", "الرابط ناقص أو اتغيّر.");
  await db.marketingOptOut.upsert({ where: { contact }, create: { contact }, update: {} });
  // الرسائل الما اترسلت لسه من الحملات نوقفها
  await db.outboxMessage.updateMany({ where: { recipient: contact, campaignId: { not: null }, status: "pending" }, data: { status: "failed", error: "ألغى الاشتراك." } });
  return page("اتلغى الاشتراك", "تمام، ما حنرسل ليك عروض تانية. لو غيرت رأيك، شارك في مسابقة جديدة ووافق على العروض.");
}
