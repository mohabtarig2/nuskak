import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { noteSources } from "@/lib/logo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TICK_MS = 4000;          // كل كم نفحص الجديد
const PING_MS = 20000;         // نبضة تحافظ على الاتصال عبر البروكسي
const LIFETIME_MS = 10 * 60e3; // نقفل الاتصال بعد 10 دقائق والمتصفح يعيد الاتصال (ويُعاد فحص الجلسة)

/**
 * إشعارات لحظية (Server-Sent Events): يرسل كل إشعار جديد للمستخدم الحالي فور إنشائه.
 * الإدارة = إشعارات بدون حساب، غيرها = إشعارات حسابه.
 */
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || (u.role !== "ADMIN" && !u.account)) return new Response("Unauthorized", { status: 401 });
  const accountId = u.role === "ADMIN" ? null : u.account!.id;

  // عند إعادة الاتصال يرسل المتصفح آخر id استلمه (= وقت آخر إشعار)
  const sinceParam = req.headers.get("last-event-id") || new URL(req.url).searchParams.get("since");
  let since = sinceParam && !isNaN(Date.parse(sinceParam)) ? new Date(sinceParam) : new Date();
  // لا نرجع أكثر من ساعة للخلف حتى لو طلب المتصفح
  if (Date.now() - since.getTime() > 3600e3) since = new Date(Date.now() - 3600e3);

  const enc = new TextEncoder();
  let closed = false;
  const timers: ReturnType<typeof setInterval>[] = [];

  const stream = new ReadableStream({
    start(ctrl) {
      const send = (chunk: string) => { if (!closed) try { ctrl.enqueue(enc.encode(chunk)); } catch { stop(); } };
      const stop = () => {
        if (closed) return;
        closed = true;
        timers.forEach(clearInterval);
        try { ctrl.close(); } catch { /* مقفول */ }
      };
      req.signal.addEventListener("abort", stop);

      send("retry: 5000\n\n");
      const tick = async () => {
        if (closed) return;
        try {
          const rows = await db.notification.findMany({ where: { accountId, createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 20 });
          if (!rows.length) return;
          since = rows[rows.length - 1].createdAt;
          const unread = await db.notification.count({ where: { accountId, read: false } });
          const from = accountId === null ? await noteSources(rows) : {};
          for (const n of rows) {
            send(`id: ${n.createdAt.toISOString()}\nevent: notification\ndata: ${JSON.stringify({ id: n.id, title: n.title, body: n.body, link: n.link, read: n.read, createdAt: n.createdAt.toISOString(), unread, from: from[n.id] ?? null, kind: n.kind })}\n\n`);
          }
        } catch (e) {
          console.error("[notify-stream]", e instanceof Error ? e.message : e);
        }
      };
      timers.push(setInterval(tick, TICK_MS));
      timers.push(setInterval(() => send(": ping\n\n"), PING_MS));
      setTimeout(stop, LIFETIME_MS);
    },
    cancel() {
      closed = true;
      timers.forEach(clearInterval);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-cache, no-store, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
}
