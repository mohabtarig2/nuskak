import { BellOff, BellRing, Layers, ListChecks, Mail, MessageCircle, ScanLine, X } from "lucide-react";
import { db } from "@/lib/db";
import { requireCustomer } from "@/lib/auth";
import { activeChannels, EVENTS, getIntegrations } from "@/lib/integrations";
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
  const events = EVENTS.filter((e) => cfg.notify.events[e.key]);
  const names = watched.length
    ? Object.fromEntries((await db.visaRequest.findMany({ where: { accountId: u.account.id, passportNo: { in: watched.map((w) => w.passportNo) } }, select: { passportNo: true, fullName: true }, orderBy: { createdAt: "desc" } })).map((r) => [r.passportNo, r.fullName]))
    : {};

  const SCOPES = [
    { v: "none", icon: BellOff, t: "مقفولة", d: "ما يوصلك شي خارج المنصة" },
    { v: "selected", icon: ScanLine, t: "جوازات محددة", d: "تختار الجوازات اللي تتابعها" },
    { v: "all", icon: Layers, t: "كل التأشيرات", d: "كل طلب في الحساب" },
  ];
  const LEVELS = [
    { v: "final", icon: ListChecks, t: "النتيجة فقط", d: "صدرت · رجعت للتعديل · رُفضت · أُلغيت" },
    { v: "every", icon: BellRing, t: "حالة بحالة", d: "كل تحديث على الطلب" },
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

          <h2 style={{ marginTop: 8 }}>نوع الإشعارات</h2>
          <div className="nk-choice-grid is-2">
            {LEVELS.map((s) => (
              <label key={s.v} className="nk-opt">
                <input type="radio" name="level" value={s.v} defaultChecked={acc.notifyLevel === s.v} />
                <s.icon size={22} aria-hidden /><b>{s.t}</b><span className="caption">{s.d}</span>
              </label>
            ))}
          </div>
          {events.length ? <p className="caption">الحالات المتاحة: {events.map((e) => e.label).join(" · ")}</p> : null}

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
            <Field label="بريد الإشعارات" name="notifyEmail" type="email" ltr defaultValue={acc.notifyEmail ?? ""} placeholder={acc.email ?? ""} hint="فاضي = بريد الحساب." />
          </div>
          <Field label="أضف جوازات للمتابعة" name="add" ltr placeholder="P1234567, A7654321" hint="رقم أو أكثر، افصل بينها بفاصلة أو مسافة. تقدر كمان تضغط 🔔 جنب أي طلب في جدول الطلبات." />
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
