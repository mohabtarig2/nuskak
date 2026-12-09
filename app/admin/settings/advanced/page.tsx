import { Bell, Mail, MessageCircle, Send, Webhook } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { EVENTS, getIntegrations, publicView } from "@/lib/integrations";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { WhatsappConnect } from "@/components/whatsapp-connect";
import { advancedAction } from "@/app/actions/admin";

export const metadata = { title: "الإعدادات المتقدمة" };

const CH_LABEL: Record<string, string> = { whatsapp: "واتساب", email: "بريد", webhook: "n8n" };
const ST: Record<string, { label: string; cls: string }> = {
  pending: { label: "في الانتظار", cls: "chip" },
  sent: { label: "أُرسلت", cls: "chip chip-success" },
  failed: { label: "فشلت", cls: "chip chip-danger" },
};

function Toggle({ name, on, label }: { name: string; on: boolean; label: string }) {
  return (
    <label className="nk-switch">
      <input type="checkbox" name={name} defaultChecked={on} role="switch" />
      <span className="nk-switch-track" aria-hidden><span /></span>
      <span>{label}</span>
    </label>
  );
}

function Hidden({ op }: { op: string }) {
  return <input type="hidden" name="op" value={op} />;
}

export default async function Advanced({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const [raw, log, stats] = await Promise.all([
    getIntegrations(),
    db.outboxMessage.findMany({ orderBy: { createdAt: "desc" }, take: 40 }),
    db.outboxMessage.groupBy({ by: ["status"], _count: true, where: { createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } } }),
  ]);
  const c = publicView(raw);
  const count = (s: string) => stats.find((x) => x.status === s)?._count ?? 0;
  const reqs = await db.visaRequest.findMany({ where: { id: { in: log.map((l) => l.requestId).filter((x): x is string => !!x) } }, select: { id: true, number: true } });
  const num = Object.fromEntries(reqs.map((r) => [r.id, r.number]));

  return (
    <>
      <PageHead title="الإعدادات المتقدمة" sub="ربط واتساب والبريد و n8n، والإشعارات التلقائية للعملاء" />
      <Flash sp={sp} />

      <div className="nk-int-strip">
        {([
          ["واتساب", c.whatsapp.enabled, MessageCircle],
          ["البريد", c.email.enabled, Mail],
          ["n8n", c.webhook.enabled, Webhook],
        ] as const).map(([l, on, Icon]) => (
          <div key={l} className={`nk-int-pill${on ? " is-on" : ""}`}><Icon size={18} aria-hidden /><span>{l}</span><b>{on ? "مفعّل" : "موقوف"}</b></div>
        ))}
        <div className="nk-int-pill is-stat"><Send size={18} aria-hidden /><span>آخر 7 أيام</span><b className="num">{count("sent")} أُرسلت · {count("failed")} فشلت · {count("pending")} تنتظر</b></div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        {/* واتساب */}
        <section className="card stack" id="whatsapp">
          <h2 className="nk-h-icon"><span className="nk-ic is-wa"><MessageCircle size={18} aria-hidden /></span>واتساب <span className="caption">Evolution API</span></h2>
          <WhatsappConnect configured={!!(c.whatsapp.url && c.whatsapp.hasKey)} />
          <details className="box" open={!c.whatsapp.url || !c.whatsapp.hasKey}>
            <summary>بيانات الربط</summary>
            <form action={advancedAction} className="stack">
              <Hidden op="whatsapp" />
              <Toggle name="enabled" on={c.whatsapp.enabled} label="تشغيل إرسال واتساب" />
              <Field label="رابط Evolution API" name="url" ltr defaultValue={c.whatsapp.url} placeholder="https://api.example.com" required />
              <div className="grid g2">
                <Field label="مفتاح API" name="apiKey" type="password" ltr autoComplete="off" placeholder={c.whatsapp.hasKey ? "محفوظ — اتركه فاضي للإبقاء" : ""} required={!c.whatsapp.hasKey} />
                <Field label="اسم الجلسة (Instance)" name="instance" ltr defaultValue={c.whatsapp.instance} hint="حروف إنجليزية وأرقام فقط." />
              </div>
              <div><Submit>احفظ</Submit></div>
            </form>
          </details>
        </section>

        {/* البريد */}
        <section className="card stack" id="email">
          <h2 className="nk-h-icon"><span className="nk-ic is-mail"><Mail size={18} aria-hidden /></span>البريد الإلكتروني <span className="caption">SMTP</span></h2>
          <form action={advancedAction} className="stack">
            <Hidden op="email" />
            <Toggle name="enabled" on={c.email.enabled} label="تشغيل إرسال البريد" />
            <div className="grid g2">
              <Field label="خادم SMTP" name="host" ltr defaultValue={c.email.host} placeholder="smtp.hostinger.com" required />
              <Field label="المنفذ" name="port" type="number" ltr defaultValue={c.email.port} hint="465 مع SSL، أو 587" />
            </div>
            <Toggle name="secure" on={c.email.secure} label="اتصال آمن SSL" />
            <div className="grid g2">
              <Field label="المستخدم (البريد)" name="user" ltr defaultValue={c.email.user} placeholder="no-reply@nuskak.com" required />
              <Field label="كلمة المرور" name="pass" type="password" ltr autoComplete="off" placeholder={c.email.hasPass ? "محفوظة — اتركها فاضية للإبقاء" : ""} required={!c.email.hasPass} />
            </div>
            <div className="grid g2">
              <Field label="اسم المرسل" name="fromName" defaultValue={c.email.fromName} />
              <Field label="بريد المرسل" name="fromEmail" ltr defaultValue={c.email.fromEmail} hint="فاضي = نفس المستخدم" />
            </div>
            <div><Submit>احفظ</Submit></div>
          </form>
          {c.email.host && c.email.hasPass ? (
            <form action={advancedAction} className="row nk-test-row">
              <Hidden op="email_test" />
              <input className="nk-input ltr" name="to" type="email" required placeholder="you@example.com" aria-label="بريد التجربة" />
              <Submit variant="secondary" size="sm">أرسل تجربة</Submit>
            </form>
          ) : null}
        </section>

        {/* الأحداث */}
        <section className="card stack" id="notify">
          <h2 className="nk-h-icon"><span className="nk-ic"><Bell size={18} aria-hidden /></span>الإشعارات المتاحة للعملاء</h2>
          <p className="caption">اختر الحالات اللي يقدر العميل يشترك فيها. العميل يختار بعدها: كل التأشيرات أو جوازات محددة، وحالة بحالة أو النتيجة فقط. <b>الافتراضي لكل عميل: مقفول.</b></p>
          <form action={advancedAction} className="stack">
            <Hidden op="notify" />
            <div className="nk-ev-list">
              {EVENTS.map((e) => (
                <label key={e.key} className="nk-ev">
                  <input type="checkbox" name={`ev_${e.key}`} defaultChecked={c.notify.events[e.key]} />
                  <span><b>{e.label}</b>{e.hint ? <span className="caption">{e.hint}</span> : null}</span>
                  {e.final ? <span className="chip">نتيجة</span> : null}
                </label>
              ))}
            </div>
            <Toggle name="attachVisa" on={c.notify.attachVisa} label="أرفق ملف التأشيرة مع رسالة «صدرت التأشيرة»" />
            <div><Submit>احفظ</Submit></div>
          </form>
        </section>

        {/* n8n */}
        <section className="card stack" id="webhook">
          <h2 className="nk-h-icon"><span className="nk-ic is-hook"><Webhook size={18} aria-hidden /></span>n8n <span className="caption">Webhook</span></h2>
          <p className="caption">كل حدث على أي طلب يُرسل لـ n8n كـ JSON (الحدث، بيانات الطلب والعميل، ونص الرسالة الجاهز) — تقدر تبني عليه أي أتمتة: تلجرام، جوجل شيت، تنبيهات للفريق…</p>
          <form action={advancedAction} className="stack">
            <Hidden op="webhook" />
            <Toggle name="enabled" on={c.webhook.enabled} label="إرسال الأحداث لـ n8n" />
            <Field label="رابط Webhook" name="url" ltr defaultValue={c.webhook.url} placeholder="https://n8n.example.com/webhook/nuskak" required />
            <Field label="مفتاح سري (اختياري)" name="secret" type="password" ltr autoComplete="off" placeholder={c.webhook.hasSecret ? "محفوظ — اتركه فاضي للإبقاء" : ""} hint="يصل في الترويسة x-nuskak-secret للتحقق داخل n8n." />
            <div className="row" style={{ gap: 8 }}><Submit>احفظ</Submit></div>
          </form>
          {c.webhook.url ? (
            <form action={advancedAction}><Hidden op="webhook_test" /><Submit variant="secondary" size="sm">أرسل حدث تجربة</Submit></form>
          ) : null}
        </section>
      </div>

      <section className="card" id="log">
        <h2>سجل الإرسال</h2>
        {log.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الوقت</th><th>القناة</th><th>إلى</th><th>الحدث</th><th>الطلب</th><th>الحالة</th><th></th></tr></thead>
            <tbody>{log.map((m) => (
              <tr key={m.id}>
                <td className="caption">{dateTime(m.createdAt)}</td>
                <td>{CH_LABEL[m.channel] ?? m.channel}{m.manual ? <span className="caption"> · يدوي</span> : null}</td>
                <td className="ltr num caption" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{m.channel === "webhook" ? "n8n" : m.recipient}</td>
                <td>{EVENTS.find((e) => e.key === m.event)?.label ?? (m.event === "status" ? "تحديث" : m.event === "test" ? "تجربة" : m.event)}</td>
                <td className="num">{m.requestId && num[m.requestId] ? <a className="rowlink" href={`/admin/requests/${m.requestId}`}>NSK-{num[m.requestId]}</a> : "—"}</td>
                <td><span className={ST[m.status].cls}>{ST[m.status].label}</span>{m.error ? <div className="caption nk-err-text" style={{ maxWidth: 260 }}>{m.error}</div> : null}</td>
                <td>{m.status === "failed" ? <form action={advancedAction}><Hidden op="outbox_retry" /><input type="hidden" name="id" value={m.id} /><Submit variant="ghost" size="sm">أعد</Submit></form> : null}</td>
              </tr>
            ))}</tbody>
          </table></div>
        ) : <p className="caption">لا توجد رسائل بعد.</p>}
      </section>
    </>
  );
}
