"use client";
import { askConfirm } from "./confirm-dialog";
import { useState } from "react";
import { Bell, Building2, Mail, MessageCircle, Send, User, UserRound, Users } from "lucide-react";
import { SearchSelect } from "./search-select";

type Opt = { value: string; label: string };

const AUD = [
  { key: "agencies", label: "الوكلاء", icon: Building2 },
  { key: "pilgrims", label: "المعتمرون", icon: UserRound },
  { key: "all", label: "الكل", icon: Users },
  { key: "account", label: "حساب محدد", icon: User },
] as const;

const CH = [
  { key: "inapp", label: "داخل المنصة", hint: "يظهر في الرئيسية عند العميل", icon: Bell },
  { key: "email", label: "البريد", hint: "مع زر للرابط لو أضفته", icon: Mail },
  { key: "whatsapp", label: "واتساب", hint: "رسالة كل 2.5 ثانية لحماية الرقم", icon: MessageCircle },
] as const;

/** كتابة إشعار مخصص: المستلمون، طرق الإرسال، المرسل، النص — مع معاينة حيّة */
export function BroadcastComposer({ counts, accounts, active, senders, defaultSender }: {
  counts: Record<string, number>; accounts: Opt[]; active: string[]; senders: Opt[]; defaultSender: string;
}) {
  const [aud, setAud] = useState<string>("agencies");
  const [chs, setChs] = useState<string[]>(["inapp"]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const name = aud === "pilgrims" ? "محمد أحمد" : "وكالة النور";
  const fill = (t: string) => t.replace(/\{\s*(?:الاسم|name)\s*\}/gi, name);
  const n = aud === "account" ? 1 : counts[aud] ?? 0;
  const toggle = (k: string) => setChs((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]));

  return (
    <div className="nk-bc">
      <div className="stack">
        <fieldset className="nk-bc-block">
          <legend>إلى منو؟</legend>
          <div className="nk-bc-aud">
            {AUD.map((a) => (
              <label key={a.key} className="nk-opt is-compact">
                <input type="radio" name="audience" value={a.key} checked={aud === a.key} onChange={() => setAud(a.key)} />
                <a.icon size={20} aria-hidden /><b>{a.label}</b>
                <span className="caption">{a.key === "account" ? "واحد" : `${counts[a.key] ?? 0} حساب`}</span>
              </label>
            ))}
          </div>
          {aud === "account" ? (
            <div style={{ marginTop: 10 }}>
              <SearchSelect id="bc-account" name="accountId" required placeholder="ابحث باسم الحساب" options={accounts} />
            </div>
          ) : null}
        </fieldset>

        <fieldset className="nk-bc-block">
          <legend>طريقة الإرسال</legend>
          <div className="nk-bc-ch">
            {CH.map((c) => {
              const ok = c.key === "inapp" || active.includes(c.key);
              return (
                <label key={c.key} className={`nk-opt is-compact${ok ? "" : " is-off"}`}>
                  <input type="checkbox" name="channels" value={c.key} checked={chs.includes(c.key) && ok} disabled={!ok} onChange={() => toggle(c.key)} />
                  <c.icon size={20} aria-hidden /><b>{c.label}</b>
                  <span className="caption">{ok ? c.hint : "غير مفعّل من الإعدادات المتقدمة"}</span>
                </label>
              );
            })}
          </div>
          {chs.includes("email") ? (
            <label className="nk-bc-from">
              <span className="nk-label">يُرسل البريد من</span>
              <select className="nk-input ltr" name="fromEmail" defaultValue={defaultSender}>
                {senders.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
          ) : null}
        </fieldset>

        <fieldset className="nk-bc-block nk-bc-msg">
          <legend>الرسالة</legend>
          <label className="nk-label" htmlFor="bc-title">العنوان</label>
          <input id="bc-title" className="nk-input" name="title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: تحديث أسعار تأشيرات العمرة" />
          <label className="nk-label" htmlFor="bc-body">النص</label>
          <textarea id="bc-body" className="nk-input" name="body" required rows={6} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder={"السلام عليكم {الاسم}،\n..."} />
          <span className="caption">اكتب <b className="nk-token">{"{الاسم}"}</b> في أي مكان ويتبدّل باسم كل حساب.</span>
          <label className="nk-label" htmlFor="bc-link">رابط (اختياري)</label>
          <input id="bc-link" className="nk-input ltr" name="link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="/portal/new أو https://…" />
        </fieldset>

        <div className="row" style={{ gap: 10 }}>
          <button className="nk-btn nk-btn-primary" disabled={!chs.length}
            onClick={(e) => {
              const btn = e.currentTarget;
              if (btn.dataset.confirmed === "1") return;
              e.preventDefault();
              void askConfirm(`إرسال الإشعار لـ ${n} حساب؟ ما بنقدر نسحبه بعد الإرسال.`, { ok: "أرسل", danger: false }).then((yes) => {
                if (!yes || !btn.form) return;
                btn.dataset.confirmed = "1";
                btn.form.requestSubmit(btn); // يفحص الحقول بنفسه إلا لو الزر formNoValidate
                delete btn.dataset.confirmed;
              });
            }}>
            <Send size={16} aria-hidden />أرسل لـ <span className="num">{n}</span> حساب
          </button>
        </div>
      </div>

      {/* المعاينة */}
      <aside className="nk-bc-preview" aria-label="معاينة">
        <span className="caption">معاينة</span>
        {chs.includes("whatsapp") ? (
          <div className="nk-pv-wa">
            <div className="nk-pv-wa-bubble">
              <b>{fill(title) || "العنوان"}</b>
              <p>{fill(body) || "نص الرسالة يظهر هنا…"}</p>
              {link ? <span className="nk-pv-link ltr">{link}</span> : null}
              <span className="nk-pv-time num">12:30</span>
            </div>
          </div>
        ) : null}
        {chs.includes("email") ? (
          <div className="nk-pv-mail">
            <div className="nk-pv-mail-head">نُسُكَك <i /></div>
            <div className="nk-pv-mail-body">
              <b>{fill(title) || "العنوان"}</b>
              <p>{fill(body) || "نص الرسالة يظهر هنا…"}</p>
              {link ? <span className="nk-pv-btn">افتح في نُسُكَك</span> : null}
            </div>
          </div>
        ) : null}
        {chs.includes("inapp") ? (
          <div className="nk-pv-inapp">
            <Bell size={16} aria-hidden />
            <div><b>{fill(title) || "العنوان"}</b><p className="caption">{fill(body) || "نص الرسالة…"}</p></div>
          </div>
        ) : null}
        {!chs.length ? <p className="caption">اختر طريقة إرسال.</p> : null}
      </aside>
    </div>
  );
}
