"use client";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { SearchSelect } from "./search-select";
import { ArrowDown, ArrowUp, Bell, ImagePlus, Mail, MessageCircle, Monitor, Plus, Send, Smartphone, Trash2 } from "lucide-react";
import { askConfirm } from "./confirm-dialog";
import { Notice } from "./ui";
import { BLOCK_LABEL, EMPTY_BLOCK, fillName, renderCampaignHtml, type Block, type BlockType } from "@/lib/campaign-email";
import { countAudienceAction, saveCampaignAction, sendCampaignAction, testCampaignAction, type MkResult } from "@/app/actions/marketing";
import { uploadImageAction } from "@/app/actions/images";

type Draft = { name: string; audience: string; channels: string[]; subject: string; preheader: string; blocks: Block[]; waText: string; appTitle: string; appBody: string; link: string };
type Counts = { people: number; email: number; whatsapp: number; inapp: number };

const TABS = [
  { key: "email", label: "الإيميل", icon: Mail },
  { key: "whatsapp", label: "الواتساب", icon: MessageCircle },
  { key: "inapp", label: "المنصة", icon: Bell },
] as const;

export function CampaignEditor(p: {
  id: string; locked: boolean; base: string; price: string | null; on: string[]; me: { email: string; phone: string };
  contests: { id: string; title: string }[]; pace: { emailGapSec: number; emailPerDay: number; waGapSec: number; waPerDay: number }; initial: Draft;
}) {
  const [d, setD] = useState<Draft>(p.initial);
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("email");
  const [open, setOpen] = useState<number | null>(0);
  const [view, setView] = useState<"desk" | "mob">("desk");
  const [counts, setCounts] = useState<Counts | null>(null);
  const [msg, setMsg] = useState<MkResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, start] = useTransition();
  const [test, setTest] = useState({ email: p.me.email, phone: p.me.phone });
  const ro = p.locked;

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setDirty(true); };
  const setBlock = (i: number, b: Partial<Block>) => set("blocks", d.blocks.map((x, j) => (j === i ? ({ ...x, ...b } as Block) : x)));
  const move = (i: number, by: number) => { const a = [...d.blocks]; const [x] = a.splice(i, 1); a.splice(i + by, 0, x); set("blocks", a); setOpen(i + by); };

  useEffect(() => { let live = true; setCounts(null); countAudienceAction(d.audience).then((c) => live && setCounts(c)); return () => { live = false; }; }, [d.audience]);

  // حفظ تلقائي بعد ما يوقف الكتابة
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!dirty || ro) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { saveCampaignAction(p.id, d).then((r) => { if (r.ok) setDirty(false); else setMsg(r); }); }, 1500);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [d, dirty, ro, p.id]);

  const html = useMemo(() => renderCampaignHtml({ subject: d.subject, preheader: d.preheader, blocks: d.blocks }, { base: p.base, name: "أحمد", unsubscribe: "#", price: p.price }), [d.subject, d.preheader, d.blocks, p.base, p.price]);
  const toggleCh = (c: string) => set("channels", d.channels.includes(c) ? d.channels.filter((x) => x !== c) : [...d.channels, c]);
  const pilgrims = d.audience === "pilgrims";
  const chOff = (c: string) => c !== "inapp" && (!p.on.includes(c) || pilgrims);

  const uses = (c: string) => d.channels.includes(c) && !chOff(c);
  const reach = counts ? [
    uses("email") && counts.email && `${counts.email} إيميل`,
    uses("whatsapp") && counts.whatsapp && `${counts.whatsapp} واتساب`,
    uses("inapp") && counts.inapp && `${counts.inapp} إشعار منصة`,
  ].filter(Boolean) : [];
  const hours = (n: number, gap: number, perDay: number) => (n > perDay ? `حوالي ${Math.ceil(n / perDay)} يوم` : n * gap > 3600 ? `حوالي ${Math.ceil((n * gap) / 3600)} ساعة` : `حوالي ${Math.max(1, Math.ceil((n * gap) / 60))} دقيقة`);

  const doSend = async () => {
    if (!counts) return;
    const sum = reach.join("، ");
    if (!sum) return setMsg({ ok: false, message: "ما في زول بيستلم بالقنوات دي." });
    if (!(await askConfirm(`ترسل «${d.name}» لـ ${sum}؟ بعد الإرسال ما بتقدر تعدّل أو توقف الرسائل الطلعت.`, { title: "إرسال الحملة", ok: "أرسل هسي" }))) return;
    start(async () => { const r = await sendCampaignAction(p.id, d); setMsg(r); if (r.ok) { setDirty(false); location.reload(); } });
  };

  const upload = (i: number, key: "image" | "src") => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = "image/jpeg,image/png,image/webp";
    inp.onchange = () => {
      const f = inp.files?.[0]; if (!f) return;
      const fd = new FormData(); fd.set("file", f); fd.set("name", d.name || "campaign");
      start(async () => { const r = await uploadImageAction(fd); if (r.ok) setBlock(i, { [key]: r.url } as Partial<Block>); else setMsg({ ok: false, message: r.message }); });
    };
    inp.click();
  };

  const field = (label: string, v: string, on: (s: string) => void, o: { area?: boolean; ltr?: boolean; ph?: string; hint?: string; rows?: number } = {}) => (
    <label className="nk-field">
      <span className="nk-label">{label}</span>
      {o.area ? <textarea className="nk-input" rows={o.rows ?? 3} value={v} placeholder={o.ph} disabled={ro} onChange={(e) => on(e.target.value)} />
        : <input className={`nk-input${o.ltr ? " ltr" : ""}`} dir={o.ltr ? "ltr" : undefined} value={v} placeholder={o.ph} disabled={ro} onChange={(e) => on(e.target.value)} />}
      {o.hint ? <span className="nk-hint">{o.hint}</span> : null}
    </label>
  );

  const blockForm = (b: Block, i: number) => {
    const up = (k: "image" | "src") => <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" disabled={ro || busy} onClick={() => upload(i, k)}><ImagePlus size={15} /> ارفع صورة</button>;
    switch (b.type) {
      case "hero": return <>{field("رابط الصورة", b.image, (v) => setBlock(i, { image: v }), { ltr: true, hint: "عرض 1200 وطول 600 أحسن شي." })}{up("image")}{field("العنوان الكبير", b.title, (v) => setBlock(i, { title: v }))}{field("سطر تحت العنوان", b.text, (v) => setBlock(i, { text: v }), { area: true, rows: 2 })}</>;
      case "heading": return field("العنوان", b.text, (v) => setBlock(i, { text: v }));
      case "text": return field("النص", b.text, (v) => setBlock(i, { text: v }), { area: true, rows: 5 });
      case "image": return <>{field("رابط الصورة", b.src, (v) => setBlock(i, { src: v }), { ltr: true })}{up("src")}{field("وصف الصورة", b.alt, (v) => setBlock(i, { alt: v }), { hint: "بيظهر لو الصورة ما فتحت." })}{field("لما يضغط عليها تفتح (اختياري)", b.href, (v) => setBlock(i, { href: v }), { ltr: true, ph: "/offers" })}</>;
      case "button": return <>{field("كلام الزر", b.label, (v) => setBlock(i, { label: v }))}{field("الرابط", b.href, (v) => setBlock(i, { href: v }), { ltr: true, ph: "/offers أو https://…" })}</>;
      case "offer": return <>{field("اسم العرض", b.title, (v) => setBlock(i, { title: v }))}{field("السعر", b.price, (v) => setBlock(i, { price: v }), { ph: "{السعر}", hint: "اكتب {السعر} عشان يتغير براه لما تغيّر السعر من صفحة الأسعار." })}{field("التفاصيل", b.note, (v) => setBlock(i, { note: v }), { area: true, rows: 2 })}{field("كلام الزر", b.label, (v) => setBlock(i, { label: v }))}{field("رابط الزر", b.href, (v) => setBlock(i, { href: v }), { ltr: true })}</>;
      case "list": return field("النقاط: كل نقطة في سطر", b.items, (v) => setBlock(i, { items: v }), { area: true, rows: 4 });
      case "divider": return <p className="nk-hint">خط رفيع يفصل بين الأجزاء.</p>;
      case "html": return field("كود HTML", b.html, (v) => setBlock(i, { html: v }), { area: true, rows: 8, ltr: true, hint: "لو عندك تصميم جاهز. استعمل جداول و style داخل العناصر عشان يشتغل في Gmail." });
    }
  };

  const preview = (b: Block) => {
    const t = "title" in b ? b.title : "text" in b ? b.text : "label" in b ? b.label : "items" in b ? b.items : "alt" in b ? b.alt : "";
    return (t || "").split("\n")[0].slice(0, 50) || "فاضي";
  };

  return (
    <div className="mk">
      {msg ? <div className="mk-msg"><Notice tone={msg.ok ? "success" : "danger"}>{msg.message}</Notice></div> : null}
      {ro ? <Notice tone="info">الحملة دي اترسلت، فما بتتعدّل. لو عايز ترسل حاجة شبهها، اضغط «انسخ الحملة».</Notice> : null}

      <section className="card mk-setup">
        {field("اسم الحملة (ليك انت بس)", d.name, (v) => set("name", v))}
        <label className="nk-field">
          <span className="nk-label">لمين؟</span>
          <SearchSelect searchable={false} value={d.audience} disabled={ro} onChange={(v) => set("audience", v)} options={[
            { value: "contest", label: "كل المشاركين في المسابقات الوافقوا على العروض" },
            ...p.contests.map((c) => ({ value: `contest:${c.id}`, label: `مشاركين مسابقة: ${c.title}` })),
            { value: "pilgrims", label: "حسابات المعتمرين (إشعار في المنصة بس)" },
          ]} />
          <span className="nk-hint">{counts ? `${counts.people} زول · ${counts.email} عندهم إيميل · ${counts.whatsapp} واتساب · ${counts.inapp} عندهم حساب` : "بنحسب…"}</span>
        </label>
        <div className="nk-field">
          <span className="nk-label">بيوصل بـ</span>
          <div className="mk-chs">
            {TABS.map((t) => (
              <label key={t.key} className={`mk-ch${chOff(t.key) ? " off" : ""}`}>
                <input type="checkbox" disabled={ro || chOff(t.key)} checked={d.channels.includes(t.key) && !chOff(t.key)} onChange={() => toggleCh(t.key)} />
                <t.icon size={16} /> {t.label}
              </label>
            ))}
          </div>
          <span className="nk-hint">{pilgrims ? "المعتمرين ما وافقوا على عروض بالإيميل والواتساب، فبيوصلهم إشعار في المنصة بس." : p.on.length < 2 ? "القناة الرمادية موقوفة من الإعدادات المتقدمة." : "اختار القنوات، واكتب رسالة كل قناة من التبويبات تحت."}</span>
        </div>
        {field("الرابط الأساسي", d.link, (v) => set("link", v), { ltr: true, ph: "/offers", hint: "بيطلع في آخر رسالة الواتساب، ولما يضغط على إشعار المنصة." })}
      </section>

      <div className="mk-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? "on" : ""} onClick={() => setTab(t.key)}>
            <t.icon size={16} /> {t.label}{uses(t.key) ? <span className="mk-dot" /> : null}
          </button>
        ))}
      </div>

      {tab === "email" ? (
        <div className="mk-mail">
          <section className="card mk-build">
            {field("عنوان الإيميل", d.subject, (v) => set("subject", v), { hint: `اكتب {name} عشان يطلع اسمه الأول، و{السعر} عشان يطلع سعر التأشيرة من صفحة الأسعار${p.price ? ` (هسي ${p.price})` : ""}.` })}
            {field("السطر الرمادي جنب العنوان في Gmail", d.preheader, (v) => set("preheader", v))}
            <div className="mk-blocks">
              {d.blocks.map((b, i) => (
                <div key={i} className={`mk-block${open === i ? " open" : ""}`}>
                  <div className="mk-bhead">
                    <button type="button" className="mk-btitle" onClick={() => setOpen(open === i ? null : i)}><b>{BLOCK_LABEL[b.type]}</b><span>{preview(b)}</span></button>
                    {!ro ? <span className="mk-btools">
                      <button type="button" aria-label="لفوق" disabled={!i} onClick={() => move(i, -1)}><ArrowUp size={15} /></button>
                      <button type="button" aria-label="لتحت" disabled={i === d.blocks.length - 1} onClick={() => move(i, 1)}><ArrowDown size={15} /></button>
                      <button type="button" aria-label="امسح" className="is-del" onClick={() => { set("blocks", d.blocks.filter((_, j) => j !== i)); setOpen(null); }}><Trash2 size={15} /></button>
                    </span> : null}
                  </div>
                  {open === i ? <div className="mk-bbody">{blockForm(b, i)}</div> : null}
                </div>
              ))}
            </div>
            {!ro ? (
              <div className="mk-add">
                <span className="nk-label"><Plus size={15} /> أضف</span>
                {(Object.keys(BLOCK_LABEL) as BlockType[]).map((k) => (
                  <button key={k} type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => { set("blocks", [...d.blocks, { ...EMPTY_BLOCK[k] }]); setOpen(d.blocks.length); }}>{BLOCK_LABEL[k]}</button>
                ))}
              </div>
            ) : null}
          </section>
          <section className="mk-prev">
            <div className="mk-pbar">
              <span><b>{fillName(d.subject, "أحمد", p.price) || "بدون عنوان"}</b><small>{d.preheader}</small></span>
              <span className="mk-views">
                <button type="button" className={view === "desk" ? "on" : ""} aria-label="كمبيوتر" onClick={() => setView("desk")}><Monitor size={16} /></button>
                <button type="button" className={view === "mob" ? "on" : ""} aria-label="جوال" onClick={() => setView("mob")}><Smartphone size={16} /></button>
              </span>
            </div>
            <iframe title="معاينة الإيميل" className={`mk-frame ${view}`} srcDoc={html} sandbox="" />
            <p className="nk-hint">المعاينة باسم «أحمد».</p>
          </section>
        </div>
      ) : null}

      {tab === "whatsapp" ? (
        <div className="mk-mail">
          <section className="card mk-build">
            {field("نص الرسالة", d.waText, (v) => set("waText", v), { area: true, rows: 7, hint: "اكتب {name} للاسم. *كلام* = خط عريض. الرابط الأساسي ورابط إلغاء الاشتراك بيتضافوا تحت براهم." })}
            <Notice tone="warning">الواتساب بيطلع رسالة كل {p.pace.waGapSec} ثانية، ولحدي {p.pace.waPerDay} في اليوم، عشان الرقم ما يتحظر. أرسل للناس الوافقوا بس.</Notice>
          </section>
          <section className="mk-prev">
            <div className="mk-wa">
              <div className="mk-wa-b">{fillName(d.waText, "أحمد", p.price) || "اكتب الرسالة…"}{d.link ? `\n${d.link.startsWith("/") ? p.base + d.link : d.link}` : ""}{"\n\n"}<i>ما عايز رسائل تانية؟ {p.base}/unsubscribe…</i></div>
            </div>
          </section>
        </div>
      ) : null}

      {tab === "inapp" ? (
        <div className="mk-mail">
          <section className="card mk-build">
            {field("عنوان الإشعار", d.appTitle, (v) => set("appTitle", v), { hint: "بيظهر في جرس الإشعارات للعنده حساب." })}
            {field("التفاصيل", d.appBody, (v) => set("appBody", v), { area: true, rows: 3 })}
          </section>
          <section className="mk-prev">
            <div className="mk-note"><Bell size={18} /><div><b>{fillName(d.appTitle, "أحمد", p.price) || "عنوان الإشعار"}</b><p>{fillName(d.appBody, "أحمد", p.price)}</p></div></div>
          </section>
        </div>
      ) : null}

      {!ro ? (
        <section className="card mk-send">
          <div className="mk-test">
            <b>جرّب أول</b>
            <input className="nk-input ltr" dir="ltr" type="email" placeholder="إيميلك" value={test.email} onChange={(e) => setTest({ ...test, email: e.target.value })} />
            <input className="nk-input ltr" dir="ltr" placeholder="+249…" value={test.phone} onChange={(e) => setTest({ ...test, phone: e.target.value })} />
            <button type="button" className="nk-btn nk-btn-secondary nk-btn-md" disabled={busy} onClick={() => start(async () => setMsg(await testCampaignAction(d, {
              email: uses("email") ? test.email : "",
              phone: uses("whatsapp") ? test.phone : "",
            })))}>أرسل تجربة لي</button>
          </div>
          <div className="mk-go">
            <span>
              {reach.length ? <>بيوصل لـ <b>{reach.join("، ")}</b></> : counts ? "ما في زول بيستلم بالقنوات دي" : "بنحسب…"}
              {counts && uses("email") && counts.email > 50 ? <small>الإيميلات بتاخد {hours(counts.email, p.pace.emailGapSec, p.pace.emailPerDay)}</small> : null}
              {counts && uses("whatsapp") && counts.whatsapp > 10 ? <small>الواتساب بياخد {hours(counts.whatsapp, p.pace.waGapSec, p.pace.waPerDay)}</small> : null}
            </span>
            <span className="mk-saved">{dirty ? "بنحفظ…" : "محفوظ"}</span>
            <button type="button" className="nk-btn nk-btn-primary nk-btn-md" disabled={busy || !reach.length} onClick={doSend}>{busy ? <><span className="spin" aria-hidden /> لحظة…</> : <><Send size={16} /> أرسل الحملة</>}</button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
