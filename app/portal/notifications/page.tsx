import { BellOff, BellRing, Layers, Mail, MessageCircle, ScanLine, X } from "lucide-react";
import { ShowWhen } from "@/components/show-when";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth";
import { activeChannels, CUSTOMER_EVENTS, customerChannels, getIntegrations } from "@/lib/integrations";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { notifySettingsAction, watchAction } from "@/app/actions/portal";

export const metadata = { title: "الإشعارات" };

export default async function Notifications({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer("track");
  const owner = u.isOwner || u.account.kind === "PILGRIM";
  const [cfg, acc, watched] = await Promise.all([
    getIntegrations(),
    db.account.findUniqueOrThrow({ where: { id: u.account.id } }),
    db.watchedPassport.findMany({ where: { accountId: u.account.id }, orderBy: { createdAt: "desc" } }),
  ]);
  const channels = activeChannels(cfg);
  // الأحداث اللي الإدارة فاتحاها للعملاء: العميل يختار منها اللي عايزه
  const events = CUSTOMER_EVENTS.filter((e) => customerChannels(cfg.notify, e.key).length > 0);
  const names = watched.length
    ? Object.fromEntries((await db.visaRequest.findMany({ where: { accountId: u.account.id, passportNo: { in: watched.map((w) => w.passportNo) } }, select: { passportNo: true, fullName: true }, orderBy: { createdAt: "desc" } })).map((r) => [r.passportNo, r.fullName]))
    : {};

  const SCOPES = [
    { v: "none", icon: BellOff, t: "مقفولة", d: "ما يوصلك شي خارج المنصة" },
    { v: "selected", icon: ScanLine, t: "جوازات محددة", d: "تختار الجوازات اللي تتابعها" },
    { v: "all", icon: Layers, t: "كل التأشيرات", d: "كل طلب في الحساب" },
  ];

  return (
    <>
      <PageHead title="الإشعارات" sub="رسائل واتساب أو بريد تلقائية لما تتغيّر حالة تأشيراتك" />
      <Flash sp={sp} />

      {!channels.length ? (
        <section className="card"><p className="caption">الإشعارات الخارجية غير متاحة حالياً. تقدر تجهّز قائمة الجوازات من الآن، وتشتغل أول ما تفعّلها الإدارة.</p></section>
      ) : null}

      <form action={notifySettingsAction} className="stack">
        <fieldset className="card stack" disabled={!owner}>
          <h2>المتابعة</h2>
          <div className="nk-choice-grid">
            {SCOPES.map((s) => (
              <label key={s.v} className="nk-opt">
                <input type="radio" name="scope" value={s.v} defaultChecked={acc.notifyScope === s.v} />
                <s.icon size={22} aria-hidden /><b>{s.t}</b><span className="caption">{s.d}</span>
              </label>
            ))}
          </div>

          <ShowWhen name="scope" is="none" not keep initial={acc.notifyScope !== "none"}>
          <h2 style={{ marginTop: 8 }}>الإشعارات اللي تصلك</h2>
          <p className="caption" style={{ margin: 0 }}>شيل العلامة من أي حدث ما عايز يوصلك.</p>
          <div className="nk-ev-list">
            {events.map((e) => (
              <label key={e.key} className="nk-ev">
                <input type="checkbox" name={`ev_${e.key}`} defaultChecked={!acc.notifyMuted.includes(e.key) && (acc.notifyLevel === "every" || e.final)} />
                <span><b>{e.label}</b>{e.hint ? <span className="caption"> · {e.hint}</span> : null}</span>
              </label>
            ))}
            <input type="hidden" name="evs" value={events.map((e) => e.key).join(",")} />
          </div>

          <h2 style={{ marginTop: 8 }}>القنوات</h2>
          <div className="nk-choice-grid is-2">
            <label className={`nk-opt is-check${channels.includes("whatsapp") ? "" : " is-off"}`}>
              <input type="checkbox" name="ch_whatsapp" defaultChecked={acc.notifyChannels.includes("whatsapp")} disabled={!channels.includes("whatsapp")} />
              <MessageCircle size={22} aria-hidden /><b>واتساب</b><span className="caption">{channels.includes("whatsapp") ? "مع ملف التأشيرة عند صدورها" : "غير متاح حالياً"}</span>
            </label>
            <label className={`nk-opt is-check${channels.includes("email") ? "" : " is-off"}`}>
              <input type="checkbox" name="ch_email" defaultChecked={acc.notifyChannels.includes("email")} disabled={!channels.includes("email")} />
              <Mail size={22} aria-hidden /><b>البريد الإلكتروني</b><span className="caption">{channels.includes("email") ? "مع ملف التأشيرة مرفقاً" : "غير متاح حالياً"}</span>
            </label>
          </div>
          <div className="grid g2">
            <div className="nk-field">
              <span className="nk-label">رقم واتساب الإشعارات</span>
              {acc.phone ? (
                <div className="nk-send-fixed"><span className="caption">رقم الحساب المسجّل</span><b className="num ltr">{acc.phone}</b></div>
              ) : <span className="nk-err-text">ما في رقم مسجّل للحساب.</span>}
              <span className="caption">الرسائل تصل لرقم الحساب فقط. لتغييره تواصل مع الإدارة.</span>
            </div>
            <ShowWhen name="ch_email" checked keep initial={acc.notifyChannels.includes("email")}><Field label="بريد الإشعارات" name="notifyEmail" type="email" ltr defaultValue={acc.notifyEmail ?? ""} placeholder={acc.email ?? ""} hint="فاضي = بريد الحساب." /></ShowWhen>
          </div>
          </ShowWhen>
          <ShowWhen name="scope" is="selected" initial={acc.notifyScope === "selected"}><Field label="أضف جوازات للمتابعة" name="add" ltr placeholder="P1234567, A7654321" hint="رقم أو أكثر، افصل بينها بفاصلة أو مسافة. تقدر كمان تضغط 🔔 جنب أي طلب في جدول الطلبات." /></ShowWhen>
          {owner ? <div><Submit>احفظ</Submit></div> : <p className="caption">صاحب الحساب فقط يقدر يغيّر هذه الإعدادات.</p>}
        </fieldset>
      </form>

      <section className="card stack">
        <div className="row between"><h2>الجوازات المتابَعة</h2><span className="chip num">{watched.length}</span></div>
        {acc.notifyScope !== "selected" && watched.length ? <p className="caption">القائمة تُستخدم لما تختار «جوازات محددة».</p> : null}
        {watched.length ? (
          <ul className="nk-watch-list">
            {watched.map((w) => (
              <li key={w.id}>
                <BellRing size={16} aria-hidden />
                <span className="num ltr">{w.passportNo}</span>
                {names[w.passportNo] ? <span className="caption ltr">{names[w.passportNo]}</span> : null}
                <form action={watchAction}>
                  <input type="hidden" name="op" value="remove" /><input type="hidden" name="passportNo" value={w.passportNo} />
                  <button className="nk-icon-btn" aria-label={`أوقف متابعة ${w.passportNo}`}><X size={15} aria-hidden /></button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="caption">لا توجد جوازات بعد.</p>}
      </section>
    </>
  );
}
