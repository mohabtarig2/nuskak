"use client";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, PartyPopper, Trophy } from "lucide-react";
import { enterContestAction } from "@/app/actions/contests";
import { arDigits } from "@/lib/articles";
import type { PublicQuestion } from "@/lib/contests";
import { hit } from "@/lib/hits";
import { PhoneInput } from "@/components/phone-input";

const NAME = /^[\p{L}\s'-]{2,40}$/u;

/** المسابقة خطوة بخطوة: الاسم ← واتساب ← الإيميل ← بيانات بسيطة ← الأسئلة ← تأكيد */
export function ContestSteps({ slug, title, prize, questions, me, refCode, inviter, emailOnly }: {
  slug: string; title: string; prize: string; questions: PublicQuestion[];
  /** الحساب المسجّل: الاسم والإيميل والرقم من حسابه. null = لازم يسجّل أول */
  me: { name: string; email: string; phone: string } | null; refCode?: string; inviter?: string;
  /** داخل بحساب إيميل عادي (ما Gmail): المسابقة محتاجة Gmail */
  emailOnly?: string;
}) {
  const steps = ["start", "name", "phone", "more", ...questions.map((_, i) => `q${i}`), "send"] as const;
  const [i, setI] = useState(0);
  const parts = (me?.name ?? "").split(/\s+/);
  const [f, setF] = useState({ first: parts[0] ?? "", father: parts[1] ?? "", grand: parts[2] ?? "", phone: me?.phone ?? "", city: "", umrahBefore: null as boolean | null, marketing: true });
  const back = `/contests/${encodeURIComponent(slug)}${refCode ? `?ref=${refCode}` : ""}`;
  const [ans, setAns] = useState<Record<string, number>>({});
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, start] = useTransition();
  const box = useRef<HTMLDivElement>(null);
  const hp = useRef<HTMLInputElement>(null);
  const step = steps[i];
  const set = (k: keyof typeof f, v: (typeof f)[keyof typeof f]) => { setF((o) => ({ ...o, [k]: v })); setErr(null); };
  const go = (n: number) => { setI(n); setErr(null); requestAnimationFrame(() => { box.current?.querySelector<HTMLElement>("input,button.zs-ct-opt")?.focus(); box.current?.scrollIntoView({ block: "nearest" }); }); };
  const phoneVal = () => (box.current?.querySelector<HTMLInputElement>('input[name="phone"]')?.value ?? "");

  const check = (): string | null => {
    if (step === "name") {
      if (!NAME.test(f.first.trim())) return "اكتب اسمك.";
      if (!NAME.test(f.father.trim())) return "اكتب اسم أبوك.";
      if (!NAME.test(f.grand.trim())) return "اكتب اسم جدك.";
    }
    if (step === "phone") { const p = phoneVal(); if (!p) return "اختار رمز الدولة واكتب رقم واتساب صحيح."; set("phone", p); }
    if (step.startsWith("q") && ans[questions[Number(step.slice(1))].id] === undefined) return "اختار إجابة.";
    return null;
  };
  const next = () => { const e = check(); if (e) { setErr(e); return; } if (step === "start") hit("#contest-start"); go(i + 1); };
  const send = () => start(async () => {
    const r = await enterContestAction({ slug, ...f, phone: f.phone || phoneVal(), answers: questions.map((q) => ({ id: q.id, a: ans[q.id] })), ref: refCode, hp: hp.current?.value }).catch(() => ({ ok: false as const, message: "ما وصلنا. تأكد من الإنترنت وجرّب تاني." }));
    if (!r.ok) { const n = "step" in r && r.step ? steps.indexOf(r.step as (typeof steps)[number]) : -1; if (n >= 0) go(n); setErr(r.message); return; }
    hit("#contest-join"); setDone(true); location.reload(); // الصفحة بتفتح على رابطه الخاص ولستة دعواته
  });

  if (done) return <div className="zs-ct-box zs-ct-done" ref={box}><PartyPopper size={40} aria-hidden /><h2>تم تسجيلك يا {f.first}</h2><p>لحظة، بنجهّز رابطك الخاص…</p></div>;

  const total = steps.length - 1;
  return (
    <div className="zs-ct-box" ref={box}>
      {i > 0 ? <div className="zs-ct-prog" aria-label={`الخطوة ${i} من ${total}`}><span style={{ width: `${(i / total) * 100}%` }} /></div> : null}
      <input ref={hp} name="website" tabIndex={-1} autoComplete="off" aria-hidden className="zs-hp" />
      {step === "start" ? (
        <div className="zs-ct-start">
          <Trophy size={44} aria-hidden />
          {prize ? <p className="zs-ct-prize">الجائزة: <b>{prize}</b></p> : null}
          {inviter ? <p className="zs-ct-inv"><b>{inviter}</b> دعاك للمسابقة دي 🤍</p> : null}
          <p>سجّل بياناتك في خطوات قصيرة، وجاوب على {questions.length === 1 ? "سؤال واحد" : questions.length === 2 ? "سؤالين" : `${arDigits(questions.length)} أسئلة`}. المشاركة مجانية، ومرة واحدة لكل زول.</p>
          {!me ? <>
            <p>{emailOnly ? <>انت داخل بـ <b dir="ltr">{emailOnly}</b>. المسابقة بالدخول بحساب Gmail بس، عشان كل زول يشارك مرة واحدة.</> : "كمّل بحساب Gmail عشان مشاركتك تتحفظ، وتاخد رابطك الخاص تدعو بيه أهلك."}</p>
            <a className="zs-ct-google" href={`/api/auth/google?next=${encodeURIComponent(back)}`}><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg> كمّل بحساب Gmail</a>
            <p className="zs-tool-hint">كل حساب Gmail ورقم واتساب بيشارك مرة واحدة بس.</p>
          </> : <p className="zs-tool-hint">داخل باسم {me.email}</p>}
        </div>
      ) : step === "name" ? (
        <fieldset className="zs-ct-step"><legend>اسمك الثلاثي</legend>
          <label className="nk-label" htmlFor="ct-first">اسمك</label><input id="ct-first" className="nk-input" value={f.first} maxLength={40} autoComplete="given-name" onChange={(e) => set("first", e.target.value)} />
          <label className="nk-label" htmlFor="ct-father">اسم أبوك</label><input id="ct-father" className="nk-input" value={f.father} maxLength={40} onChange={(e) => set("father", e.target.value)} />
          <label className="nk-label" htmlFor="ct-grand">اسم جدك</label><input id="ct-grand" className="nk-input" value={f.grand} maxLength={40} onChange={(e) => set("grand", e.target.value)} onKeyDown={(e) => e.key === "Enter" && next()} />
        </fieldset>
      ) : step === "phone" ? (
        <fieldset className="zs-ct-step"><legend>رقم واتساب</legend>
          <p className="zs-tool-hint">لو فزت بنتواصل معاك فيه.</p>
          <label className="nk-label" htmlFor="ct-phone">الرقم</label>
          <PhoneInput id="ct-phone" name="phone" required defaultValue={f.phone || "+249"} />
        </fieldset>

      ) : step === "more" ? (
        <fieldset className="zs-ct-step"><legend>شوية بيانات</legend>
          <label className="nk-label" htmlFor="ct-city">ساكن وين؟ (اختياري)</label>
          <input id="ct-city" className="nk-input" value={f.city} maxLength={60} placeholder="مثلاً: الخرطوم، الرياض" onChange={(e) => set("city", e.target.value)} />
          <span className="nk-label">اعتمرت قبل كدا؟ (اختياري)</span>
          <div className="zs-ct-yn">{([[true, "أيوه"], [false, "لسه"]] as const).map(([v, l]) => <button key={l} type="button" aria-pressed={f.umrahBefore === v} onClick={() => set("umrahBefore", f.umrahBefore === v ? null : v)}>{l}</button>)}</div>
        </fieldset>
      ) : step.startsWith("q") ? (() => {
        const n = Number(step.slice(1)), q = questions[n];
        return (
          <fieldset className="zs-ct-step"><legend>{questions.length > 1 ? `السؤال ${arDigits(n + 1)} من ${arDigits(questions.length)}` : "السؤال"}{q.cat ? <span className="zs-ct-cat">{q.cat}</span> : null}</legend>
            <p className="zs-ct-q">{q.q}</p>
            <div className="zs-ct-opts" role="radiogroup" aria-label={q.q}>
              {q.options.map((o, k) => <button key={k} type="button" role="radio" aria-checked={ans[q.id] === k} className="zs-ct-opt" onClick={() => { setAns((a) => ({ ...a, [q.id]: k })); setErr(null); }}>{o}</button>)}
            </div>
          </fieldset>
        );
      })() : (
        <fieldset className="zs-ct-step"><legend>راجع وأرسل</legend>
          <dl className="zs-ct-sum">
            <dt>الاسم</dt><dd>{f.first} {f.father} {f.grand}</dd>
            <dt>واتساب</dt><dd><bdi dir="ltr">{f.phone}</bdi></dd>
            <dt>الإيميل</dt><dd><bdi dir="ltr">{me?.email}</bdi></dd>
          </dl>
          <label className="zs-ct-ok"><input type="checkbox" checked={f.marketing} onChange={(e) => set("marketing", e.target.checked)} /> أوافق إن زائرون ترسل لي عروض العمرة والمسابقات الجاية بالإيميل والواتساب</label>
        </fieldset>
      )}
      {err ? <p className="nk-error" role="alert">{err}</p> : null}
      <div className="zs-ct-nav">
        {step === "send"
          ? <button type="button" className="zs-btn gold" disabled={busy} onClick={send}>{busy ? "لحظة…" : "أرسل مشاركتي"}</button>
          : step === "start" && !me ? null : <button type="button" className="zs-btn gold" onClick={next}>{step === "start" ? "ابدأ المسابقة" : "التالي"} <ArrowLeft size={18} aria-hidden /></button>}
        {i > 0 ? <button type="button" className="zs-mini" onClick={() => go(i - 1)}><ArrowRight size={16} aria-hidden /> رجوع</button> : null}
      </div>
    </div>
  );
}
