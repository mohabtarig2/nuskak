import Link from "next/link";
import { Bell, ChevronLeft, History, KeyRound, Mail, MessageCircle, Webhook, type LucideIcon } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_CHANNELS, ADMIN_EVENTS, adminChannels, CHANNELS, CUSTOMER_EVENTS, customerChannels, getIntegrations, mailboxes, publicView } from "@/lib/integrations";
import { appUrl, googleRedirectUri } from "@/lib/google";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { registerClosed } from "@/lib/settings";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { WhatsappConnect } from "@/components/whatsapp-connect";
import { EmailPreview } from "@/components/email-preview";
import { advancedAction } from "@/app/actions/admin";
import { adminRecipients } from "@/lib/notify";

export const metadata = { title: "الإعدادات المتقدمة" };

const CH_LABEL: Record<string, string> = { whatsapp: "واتساب", email: "بريد", webhook: "n8n" };
const ST: Record<string, { label: string; cls: string }> = {
  pending: { label: "في الانتظار", cls: "chip" },
  sent: { label: "أُرسلت", cls: "chip chip-success" },
  failed: { label: "فشلت", cls: "chip chip-danger" },
};

function ModeSwitch({ name, value }: { name: string; value: string }) {
  return (
    <div className="nk-mode" role="radiogroup" aria-label="طريقة الإرسال">
      <label><input type="radio" name={name} value="all" defaultChecked={value === "all"} /><span><b>الكل</b><small>كل حدث على كل القنوات</small></span></label>
      <label><input type="radio" name={name} value="custom" defaultChecked={value !== "all"} /><span><b>تخصيص</b><small>حسب الجدول تحت</small></span></label>
    </div>
  );
}

function Toggle({ name, on, label }: { name: string; on: boolean; label: string }) {
  return (
    <label className="nk-switch">
      <input type="checkbox" name={name} defaultChecked={on} role="switch" />
      <span className="nk-switch-track" aria-hidden><span /></span>
      <span>{label}</span>
    </label>
  );
}

const Hidden = ({ op }: { op: string }) => <input type="hidden" name="op" value={op} />;

type C = ReturnType<typeof publicView>;
type Tab = { key: string; label: string; desc: string; icon: LucideIcon; tone: string; status?: (c: C) => { on: boolean; text: string } | null };

/**
 * أقسام الإعدادات المتقدمة. لإضافة إعداد جديد مستقبلاً (تلجرام، SMS، …):
 * أضف عنصراً هنا وقسمه في Section تحت.
 */
const TABS: Tab[] = [
  { key: "whatsapp", label: "واتساب", desc: "ربط رقم المنصة عبر Evolution API", icon: MessageCircle, tone: "is-wa", status: (c) => ({ on: c.whatsapp.enabled, text: c.whatsapp.enabled ? "مفعّل" : "موقوف" }) },
  { key: "email", label: "البريد الإلكتروني", desc: "خادم SMTP لإرسال الرسائل", icon: Mail, tone: "is-mail", status: (c) => ({ on: c.email.enabled, text: c.email.enabled ? "مفعّل" : "موقوف" }) },
  { key: "notify", label: "الإشعارات والتنبيهات", desc: "كل حدث وكل قناة: للعملاء وللإدارة", icon: Bell, tone: "is-gold", status: (c) => c.notify.mode === "all" ? { on: true, text: "الكل على كل القنوات" } : { on: true, text: "مخصّص" } },
  { key: "google", label: "الدخول بـ Google", desc: "دخول المعتمرين وتسجيلهم بحساب Google", icon: KeyRound, tone: "is-mail", status: (c) => ({ on: c.google.enabled, text: c.google.enabled ? "مفعّل" : "موقوف" }) },
  { key: "webhook", label: "n8n", desc: "إرسال الأحداث للأتمتة", icon: Webhook, tone: "is-hook", status: (c) => ({ on: c.webhook.enabled, text: c.webhook.enabled ? "مفعّل" : "موقوف" }) },
  { key: "log", label: "سجل الإرسال", desc: "الرسائل المرسلة والفاشلة", icon: History, tone: "" },
];

export default async function Advanced({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const [raw, failed] = await Promise.all([getIntegrations(), db.outboxMessage.count({ where: { status: "failed", createdAt: { gte: new Date(Date.now() - 7 * 86400_000) } } })]);
  const c = publicView(raw);

  return (
    <>
      <PageHead title="الإعدادات المتقدمة" sub="الربط والإشعارات التلقائية" />
      <Flash sp={sp} />
      <div className="nk-settings">
        <nav className="nk-settings-nav" aria-label="أقسام الإعدادات">
          {TABS.map((t) => {
            const st = t.key === "log" ? (failed ? { on: false, text: `${failed} فشلت` } : null) : t.status?.(c);
            return (
              <Link key={t.key} href={`?tab=${t.key}`} aria-current={t.key === tab.key ? "page" : undefined} className="nk-settings-item">
                <span className={`nk-ic ${t.tone}`}><t.icon size={18} aria-hidden /></span>
                <span className="nk-settings-text"><b>{t.label}</b><span className="caption">{t.desc}</span></span>
                {st ? <span className={`nk-dot-chip${st.on ? " is-on" : t.key === "log" ? " is-bad" : ""}`}>{st.text}</span> : null}
                <ChevronLeft className="nk-settings-arrow" size={16} aria-hidden />
              </Link>
            );
          })}
        </nav>
        <section className="card stack nk-settings-panel">
          <h2 className="nk-h-icon"><span className={`nk-ic ${tab.tone}`}><tab.icon size={18} aria-hidden /></span>{tab.label}<span className="caption">{tab.desc}</span></h2>
          <Section tab={tab.key} c={c} />
        </section>
      </div>
    </>
  );
}

async function Section({ tab, c }: { tab: string; c: C }) {
  if (tab === "whatsapp") {
    const ready = !!(c.whatsapp.url && c.whatsapp.hasKey);
    return (
      <>
        {c.whatsapp.preset ? <p className="nk-ok-text">خادم واتساب (Evolution) شغّال على سيرفر زائرون وجاهز — اضغط «اربط واتساب» وامسح الرمز من جوال الرقم. الإرسال يتفعّل تلقائياً أول ما يرتبط.</p> : null}
        <WhatsappConnect configured={ready} />
        <details className="box" open={!ready}>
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
      </>
    );
  }

  if (tab === "email") {
    return (
      <>
        <form action={advancedAction} className="stack">
          <Hidden op="email" />
          <Toggle name="enabled" on={c.email.enabled} label="تشغيل إرسال البريد" />
          <div className="grid g2">
            <Field label="خادم SMTP" name="host" ltr defaultValue={c.email.host} placeholder="smtp.hostinger.com" required />
            <Field label="المنفذ" name="port" type="number" ltr defaultValue={c.email.port} hint="465 مع SSL، أو 587" />
          </div>
          <Toggle name="secure" on={c.email.secure} label="اتصال آمن SSL" />
          <div className="grid g2">
            <Field label="المستخدم (الصندوق)" name="user" ltr defaultValue={c.email.user} placeholder="support@zairoon.com" required hint="الصندوق الأساسي اللي عليه الأسماء الإضافية. لو غيّرت دومينه، كل عناوين المنصة تتغيّر معه." />
            <Field label="كلمة المرور" name="pass" type="password" ltr autoComplete="off" placeholder={c.email.hasPass ? "محفوظة — اتركها فاضية للإبقاء" : ""} required={!c.email.hasPass} />
          </div>
          <Field label="اسم المرسل" name="fromName" defaultValue={c.email.fromName} />
          <div className="grid g2">
            <Field label="يُرسل من" name="fromEmail" defaultValue={c.email.fromEmail} placeholder="نفس المستخدم"
              options={mailboxes(c.email.user).map((m) => ({ value: m.email, label: `${m.email} — ${m.label}` }))} hint="للرسائل التلقائية. الأسماء الإضافية على صندوق support." />
            <Field label="الردود تصل إلى" name="replyTo" defaultValue={c.email.replyTo} placeholder="نفس المرسل"
              options={mailboxes(c.email.user).filter((m) => !m.email.startsWith("notifications")).map((m) => ({ value: m.email, label: `${m.email} — ${m.label}` }))} hint="لو العميل ضغط «رد» على الرسالة." />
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
        <details className="box" open>
          <summary>شكل الرسائل — معاينة</summary>
          <p className="muted">كل الرسائل تُرسل بنفس القالب: الشعار، نوع الإشعار ولونه، التفاصيل، الأزرار، وتوقيع الفريق باسم القسم المرسِل.</p>
          <EmailPreview />
        </details>
      </>
    );
  }

  if (tab === "notify") {
    const alertTo = await adminRecipients(await getIntegrations());
    return (
      <>
        <p className="caption">تحكّم في كل حدث وكل قناة. <b>«الكل»</b> = كل الأحداث تصل على كل القنوات المفعّلة. <b>«تخصيص»</b> = تختار من الجدول القنوات لكل حدث. القناة لازم تكون مربوطة ومفعّلة (تبويب واتساب / البريد) عشان ترسل.</p>

        <form action={advancedAction} className="stack card">
          <Hidden op="notify" />
          <h3>إشعارات العملاء (الوكلاء والمعتمرين)</h3>
          <p className="caption">داخل المنصة تصلهم دائماً. البريد والواتساب حسب الجدول، وحسب القنوات اللي اختارها العميل نفسه في «إعدادات الإشعارات» (افتراضياً البريد). أحداث الطلب تحتاج العميل يكون مشترك في المتابعة؛ أحداث الدفع تصله دائماً.</p>
          <ModeSwitch name="mode" value={c.notify.mode ?? "custom"} />
          <div className="tbl-wrap"><table className="tbl nk-matrix">
            <thead><tr><th>الحدث</th>{CHANNELS.map((ch) => <th key={ch.key}>{ch.label}</th>)}</tr></thead>
            <tbody>{CUSTOMER_EVENTS.map((e) => {
              const chs = customerChannels({ ...c.notify, mode: "custom" }, e.key);
              return (
                <tr key={e.key}>
                  <td><b>{e.label}</b>{e.hint ? <div className="caption">{e.hint}</div> : null}</td>
                  {CHANNELS.map((ch) => <td key={ch.key}><input type="checkbox" aria-label={`${e.label} — ${ch.label}`} name={`cm_${e.key}_${ch.key}`} defaultChecked={chs.includes(ch.key)} /></td>)}
                </tr>
              );
            })}</tbody>
          </table></div>
          <Toggle name="attachVisa" on={c.notify.attachVisa} label="أرفق ملف التأشيرة مع رسالة «صدرت التأشيرة»" />
          <div><Submit>احفظ إشعارات العملاء</Submit></div>
        </form>

        <form action={advancedAction} className="stack card">
          <Hidden op="admin_alerts" />
          <h3>تنبيهات الإدارة (ليك إنت)</h3>
          <div className="grid g2">
            <Field label="بريد المدير" name="email" type="email" ltr defaultValue={c.admin.email} placeholder={alertTo.emails[0] ?? "you@example.com"} hint="فاضي = بريد حسابات المدراء." />
            <Field label="واتساب المدير" name="whatsapp" type="tel" ltr defaultValue={c.admin.whatsapp} placeholder="+249912345678" hint="مع رمز الدولة. فاضي = جوال حسابات المدراء." />
          </div>
          <ModeSwitch name="mode" value={c.admin.mode ?? "custom"} />
          <div className="tbl-wrap"><table className="tbl nk-matrix">
            <thead><tr><th>الحدث</th>{ADMIN_CHANNELS.map((ch) => <th key={ch.key}>{ch.label}</th>)}</tr></thead>
            <tbody>{ADMIN_EVENTS.map((e) => {
              const chs = adminChannels({ ...c.admin, mode: "custom" }, e.key);
              return (
                <tr key={e.key}>
                  <td><b>{e.label}</b>{e.hint ? <div className="caption">{e.hint}</div> : null}</td>
                  {ADMIN_CHANNELS.map((ch) => <td key={ch.key}><input type="checkbox" aria-label={`${e.label} — ${ch.label}`} name={`am_${e.key}_${ch.key}`} defaultChecked={chs.includes(ch.key)} /></td>)}
                </tr>
              );
            })}</tbody>
          </table></div>
          <p className="caption">التنبيهات تصل حالياً إلى: {alertTo.emails.length ? <span className="ltr">{alertTo.emails.join("، ")}</span> : "لا بريد"} · {alertTo.phones.length ? <span className="num ltr">{alertTo.phones.map((p) => "+" + p).join("، ")}</span> : "لا واتساب (أضف جوالاً لحسابك أو اكتبه هنا)"}</p>
          <div><Submit>احفظ تنبيهات الإدارة</Submit></div>
        </form>
      </>
    );
  }

  if (tab === "google") {
    const closed = await registerClosed();
    return (
      <>
        <p className="caption">المعتمر يدخل أو يفتح حساباً بضغطة واحدة، وبعدها يُطلب منه رقم الواتساب مرة واحدة. الوكالات والموردون والإدارة يدخلون بالبريد وكلمة المرور فقط.</p>
        {closed ? <p className="caption">⚠️ تسجيل المعتمرين الجدد مقفول من <Link href="/admin/settings">الإعدادات</Link>: من عنده حساب يدخل بـ Google، والجديد لا.</p> : null}
        <div className="box stack">
          <b>انسخ هذين في Google Cloud</b>
          <div><div className="caption">Authorized JavaScript origins</div><code className="ltr" dir="ltr" style={{ userSelect: "all", overflowWrap: "anywhere" }}>{appUrl()}</code></div>
          <div><div className="caption">Authorized redirect URIs</div><code className="ltr" dir="ltr" style={{ userSelect: "all", overflowWrap: "anywhere" }}>{googleRedirectUri()}</code></div>
        </div>
        <form action={advancedAction} className="stack">
          <Hidden op="google" />
          <Toggle name="enabled" on={c.google.enabled || !c.google.clientId} label="تشغيل الدخول بـ Google للمعتمرين" />
          <Field label="Client ID" name="clientId" ltr defaultValue={c.google.clientId} placeholder="xxxx.apps.googleusercontent.com" autoComplete="off" required />
          <Field label="Client secret" name="clientSecret" type="password" ltr autoComplete="off" placeholder={c.google.hasSecret ? "محفوظ — اتركه فاضي للإبقاء" : ""} required={!c.google.hasSecret} hint="نفحص المفتاحين مع Google قبل الحفظ." />
          <div><Submit>احفظ</Submit></div>
        </form>
      </>
    );
  }

  if (tab === "webhook") {
    return (
      <>
        {c.webhook.preset ? <p className="nk-ok-text">رابط n8n جاهز من النشر. استورد ملف «n8n/zairoon-workflow.json» في n8n وفعّله، بعدها شغّل الإرسال هنا وجرّب.</p> : null}
        <p className="caption">كل حدث على أي طلب يُرسل لـ n8n كـ JSON (الحدث، بيانات الطلب والعميل، ونص الرسالة الجاهز) — تقدر تبني عليه أي أتمتة: تلجرام، جوجل شيت، تنبيهات للفريق…</p>
        <form action={advancedAction} className="stack">
          <Hidden op="webhook" />
          <Toggle name="enabled" on={c.webhook.enabled} label="إرسال الأحداث لـ n8n" />
          <Field label="رابط Webhook" name="url" ltr defaultValue={c.webhook.url} placeholder="https://n8n.example.com/webhook/zairoon" required />
          <Field label="مفتاح سري (اختياري)" name="secret" type="password" ltr autoComplete="off" placeholder={c.webhook.hasSecret ? "محفوظ — اتركه فاضي للإبقاء" : ""} hint="يصل في الترويسة x-zairoon-secret للتحقق داخل n8n." />
          <div><Submit>احفظ</Submit></div>
        </form>
        {c.webhook.url ? <form action={advancedAction}><Hidden op="webhook_test" /><Submit variant="secondary" size="sm">أرسل حدث تجربة</Submit></form> : null}
      </>
    );
  }

  // سجل الإرسال
  const log = await db.outboxMessage.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  const reqs = await db.visaRequest.findMany({ where: { id: { in: log.map((l) => l.requestId).filter((x): x is string => !!x) } }, select: { id: true, number: true } });
  const num = Object.fromEntries(reqs.map((r) => [r.id, r.number]));
  if (!log.length) return <p className="caption">لا توجد رسائل بعد.</p>;
  return (
    <div className="tbl-wrap"><table className="tbl">
      <thead><tr><th>الوقت</th><th>القناة</th><th>إلى</th><th>الحدث</th><th>الطلب</th><th>الحالة</th><th></th></tr></thead>
      <tbody>{log.map((m) => (
        <tr key={m.id}>
          <td className="caption">{dateTime(m.createdAt)}</td>
          <td>{CH_LABEL[m.channel] ?? m.channel}{m.manual ? <span className="caption"> · يدوي</span> : null}</td>
          <td className="ltr num caption" style={{ maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis" }}>{m.channel === "webhook" ? "n8n" : m.recipient}</td>
          <td>{CUSTOMER_EVENTS.find((e) => e.key === m.event)?.label ?? ADMIN_EVENTS.find((e) => `admin_${e.key}` === m.event)?.label ?? (m.event === "status" ? "تحديث" : m.event)}</td>
          <td className="num">{m.requestId && num[m.requestId] ? <a className="rowlink" href={`/admin/requests/${m.requestId}`}>NSK-{num[m.requestId]}</a> : "—"}</td>
          <td><span className={ST[m.status].cls}>{ST[m.status].label}</span>{m.error ? <div className="caption nk-err-text" style={{ maxWidth: 260 }}>{m.error}</div> : null}</td>
          <td>{m.status === "failed" ? <form action={advancedAction}><Hidden op="outbox_retry" /><input type="hidden" name="id" value={m.id} /><Submit variant="ghost" size="sm">أعد</Submit></form> : null}</td>
        </tr>
      ))}</tbody>
    </table></div>
  );
}
