"use client";
import { useEffect, useId, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Eye, EyeOff, Monitor, Plus, Smartphone, Trash2 } from "lucide-react";
import { askConfirm } from "./confirm-dialog";
import { Notice } from "./ui";
import { saveLandingAction, showLandingAction, undoLandingAction, type LandingResult } from "@/app/actions/landing";
import {
  cleanHref, DEFAULT_LANDING, ICON_PATHS, LIMITS, newSection, renderLanding, renderLandingBody, SECTION_TYPES, SUGGESTED_LANDING, PRICE, NO_PRICE, WA,
  type Landing, type LandingButton, type LandingItem, type LandingSection, type SectionType,
  type ContestCard,
} from "@/lib/landing";
import type { ArticleCard } from "@/lib/articles";
import type { TripCard } from "@/lib/trips";

const typeOf = (t: SectionType) => SECTION_TYPES.find((x) => x.key === t)!;
const move = <T,>(a: T[], i: number, d: -1 | 1) => {
  const b = [...a];
  [b[i], b[i + d]] = [b[i + d], b[i]];
  return b;
};
const put = <T,>(a: T[], i: number, v: T) => a.map((x, n) => (n === i ? v : x));
const drop = <T,>(a: T[], i: number) => a.filter((_, n) => n !== i);

function Text({ label, value, onChange, area, hint, ltr, placeholder, max }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; hint?: ReactNode; ltr?: boolean; placeholder?: string; max?: number }) {
  const id = useId();
  const p = { id, value, placeholder, maxLength: max ?? (area ? LIMITS.text : LIMITS.short), className: `nk-input${ltr ? " ltr" : ""}`, dir: ltr ? "ltr" : undefined };
  return (
    <div className="nk-field">
      <label className="nk-label" htmlFor={id}>{label}</label>
      {area ? <textarea {...p} rows={3} onChange={(e) => onChange(e.target.value)} /> : <input {...p} onChange={(e) => onChange(e.target.value)} />}
      {hint ? <div className="nk-hint">{hint}</div> : null}
    </div>
  );
}

function Tools({ i, n, onMove, onDrop, name }: { i: number; n: number; onMove: (d: -1 | 1) => void; onDrop: () => void; name: string }) {
  return (
    <span className="nk-le-tools">
      <button type="button" aria-label={`ارفع ${name}`} disabled={i === 0} onClick={() => onMove(-1)}><ArrowUp size={16} aria-hidden /></button>
      <button type="button" aria-label={`نزّل ${name}`} disabled={i === n - 1} onClick={() => onMove(1)}><ArrowDown size={16} aria-hidden /></button>
      <button type="button" aria-label={`احذف ${name}`} className="is-del" onClick={onDrop}><Trash2 size={16} aria-hidden /></button>
    </span>
  );
}

const PAGES = [
  { value: "/login", label: "صفحة تسجيل الدخول" },
  { value: "/register", label: "حساب معتمر جديد" },
  { value: "/join", label: "طلب انضمام وكالة" },
  { value: "/umrah", label: "دليل العمرة المتحرك" },
  { value: "/tools", label: "أدوات المعتمر (كلها)" },
  { value: "/contests", label: "المسابقات" },
  { value: "/my-umrah", label: "رحلتي في العمرة" },
  { value: "/wasaya", label: "دفتر الوصايا" },
  { value: "/counter", label: "عدّاد الأشواط" },
  { value: "/dua-card", label: "كرت «أدعو لي»" },
  { value: "/passport-check", label: "جوازك صالح؟" },
  { value: "/miqat", label: "ميقاتك وين؟" },
  { value: "/duas", label: "الأدعية" },
  { value: "/blog", label: "المقالات" },
  { value: "/offers", label: "العروض والأفواج" },
  { value: "/gift", label: "إهداء العمرة" },
  { value: WA, label: "محادثة واتساب" },
];

function ButtonFields({ b, onChange, sections, whatsapp }: { b: LandingButton; onChange: (b: LandingButton) => void; sections: LandingSection[]; whatsapp: string }) {
  const id = useId();
  const anchors = sections.map((s) => ({ value: `#${s.id}`, label: `قسم: ${s.title || s.menu || typeOf(s.type).label}` }));
  const known = [...PAGES, ...anchors].some((o) => o.value === b.href);
  const [custom, setCustom] = useState(!known && !!b.href);
  const other = custom || (!known && !!b.href);
  return (
    <div className="nk-le-btn">
      <Text label="نص الزر" value={b.label} max={60} onChange={(label) => onChange({ ...b, label })} />
      <div className="nk-field">
        <label className="nk-label" htmlFor={id}>يفتح</label>
        <select id={id} className="nk-input" value={other ? "other" : b.href} onChange={(e) => { const v = e.target.value; setCustom(v === "other"); onChange({ ...b, href: v === "other" ? "" : v }); }}>
          <option value="">اختر</option>
          {PAGES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          {anchors.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          <option value="other">رابط آخر…</option>
        </select>
        {b.href === WA && !whatsapp ? <div className="nk-hint">الزر ما حيظهر قبل ما تكتب رقم الواتساب في «عام».</div> : null}
      </div>
      {other ? <div className="span-all"><Text label="الرابط" ltr max={500} value={b.href} placeholder="https://" onChange={(href) => onChange({ ...b, href })} hint={b.href && !cleanHref(b.href) ? <b className="nk-err-text">الرابط غير صحيح. مثال: https://example.com</b> : undefined} /></div> : null}
    </div>
  );
}

function Buttons({ list, onChange, ...rest }: { list: LandingButton[]; onChange: (l: LandingButton[]) => void; sections: LandingSection[]; whatsapp: string }) {
  return (
    <div className="stack">
      {list.map((b, i) => (
        <div key={i} className="nk-le-item">
          <div className="row between"><b>زر {i + 1}</b><Tools i={i} n={list.length} name="الزر" onMove={(d) => onChange(move(list, i, d))} onDrop={() => onChange(drop(list, i))} /></div>
          <ButtonFields b={b} onChange={(v) => onChange(put(list, i, v))} {...rest} />
        </div>
      ))}
      {list.length < LIMITS.buttons ? <div><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => onChange([...list, { label: "", href: "" }])}><Plus size={16} aria-hidden /> أضف زر</button></div> : null}
    </div>
  );
}

function Icons({ value, onChange }: { value: string; onChange: (k: string) => void }) {
  return (
    <div className="nk-le-icons" role="radiogroup" aria-label="الأيقونة">
      {Object.entries(ICON_PATHS).map(([k, v]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} title={v.label} aria-label={v.label} onClick={() => onChange(k)}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: v.svg }} />
        </button>
      ))}
    </div>
  );
}

function Items({ type, list, onChange }: { type: SectionType; list: LandingItem[]; onChange: (l: LandingItem[]) => void }) {
  const name = typeOf(type).item!;
  return (
    <div className="stack">
      {list.map((it, i) => (
        <div key={i} className="nk-le-item">
          <div className="row between"><b>{name} {i + 1}</b><Tools i={i} n={list.length} name={name} onMove={(d) => onChange(move(list, i, d))} onDrop={() => onChange(drop(list, i))} /></div>
          <Text label={type === "faq" ? "السؤال" : type === "strip" ? "الجملة" : "العنوان"} value={it.title} onChange={(title) => onChange(put(list, i, { ...it, title }))} />
          {type !== "strip" ? <Text area label={type === "faq" ? "الجواب" : "الشرح"} value={it.text} onChange={(text) => onChange(put(list, i, { ...it, text }))} /> : null}
          {type === "list" ? (
            <Icons value={it.icon ?? "check"} onChange={(icon) => onChange(put(list, i, { ...it, icon }))} />
          ) : null}
        </div>
      ))}
      {list.length < LIMITS.items ? <div><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => onChange([...list, { title: "", text: "", ...(type === "list" ? { icon: "check" } : {}) }])}><Plus size={16} aria-hidden /> أضف {name}</button></div> : null}
    </div>
  );
}

const DESK = 1200;

function Preview({ c, price, articles, trips, contest, onPick }: { c: Landing; price: string | null; articles: ArticleCard[]; trips: TripCard[]; contest: ContestCard | null; onPick: (id: string) => void }) {
  const [desk, setDesk] = useState(false);
  const [w, setW] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;
  // المستند يُكتب مرة واحدة، وبعدها نبدّل المحتوى فقط: مكان التمرير يبقى كما هو
  const [first] = useState(() => renderLanding(c, { base: "", price, articles, trips, contest, preview: true }));
  const body = useMemo(() => renderLandingBody(c, price, articles, trips, undefined, contest), [c, price, articles, trips, contest]);
  const latest = useRef(body);
  latest.current = body;
  const paint = () => {
    const d = frame.current?.contentDocument;
    if (d?.body) d.body.innerHTML = latest.current;
  };
  useEffect(() => {
    const t = setTimeout(paint, 120);
    return () => clearTimeout(t);
  }, [body]);
  useEffect(() => {
    if (!box.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const ready = () => {
    paint();
    frame.current?.contentDocument?.addEventListener("click", (e) => {
      const el = e.target as Element;
      if (el.closest("a")) e.preventDefault();
      const id = el.closest("[data-s]")?.getAttribute("data-s");
      if (id) pick.current(id);
    });
  };
  const scale = desk && w ? w / DESK : 1;
  return (
    <div className="nk-le-preview">
      <div className="row between">
        <b>معاينة</b>
        <div className="row" style={{ gap: 4 }}>
          <button type="button" className={`nk-btn nk-btn-sm nk-btn-${desk ? "ghost" : "secondary"}`} aria-pressed={!desk} onClick={() => setDesk(false)}><Smartphone size={16} aria-hidden /> جوال</button>
          <button type="button" className={`nk-btn nk-btn-sm nk-btn-${desk ? "secondary" : "ghost"}`} aria-pressed={desk} onClick={() => setDesk(true)}><Monitor size={16} aria-hidden /> كمبيوتر</button>
        </div>
      </div>
      <div ref={box} className="nk-le-frame">
        <iframe ref={frame} title="معاينة الصفحة التعريفية" sandbox="allow-same-origin" srcDoc={first} onLoad={ready}
          style={desk ? { width: DESK, height: `${100 / scale}%`, transform: `scale(${scale})`, transformOrigin: "top right" } : { width: "min(100%, 390px)", height: "100%", marginInline: "auto" }} />
      </div>
      <p className="caption">اضغط على أي قسم في المعاينة يفتح ليك تعديله. القسم المخفي يظهر هنا لما تفتحه بس.</p>
    </div>
  );
}

export function LandingEditor({ initial, hasPrev, live, price, articles, trips, contest }: { initial: Landing; hasPrev: boolean; live: boolean; price: string | null; articles: ArticleCard[]; trips: TripCard[]; contest: ContestCard | null }) {
  const [c, setC] = useState(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [prev, setPrev] = useState(hasPrev);
  const [shown, setShown] = useState(live);
  const [open, setOpen] = useState<string | null>("hero");
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const dirty = JSON.stringify(c) !== saved;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  const edit = (patch: Partial<Landing>) => { setC({ ...c, ...patch }); setMsg(null); };
  const editSec = (i: number, patch: Partial<LandingSection>) => edit({ sections: put(c.sections, i, { ...c.sections[i], ...patch }) });
  const run = (fn: () => Promise<LandingResult>) => start(async () => {
    const r = await fn().catch((): LandingResult => ({ ok: false, message: "ما قدرنا نحفظ. تأكد من الإنترنت وجرّب مرة أخرى، وكلامك لسه موجود هنا." }));
    if (r.ok) { setC(r.content); setSaved(JSON.stringify(r.content)); setPrev(true); }
    setMsg({ ok: r.ok, text: r.message });
  });
  const goTo = (id: string) => {
    setOpen(id);
    setTimeout(() => document.getElementById(`le-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const common = { sections: c.sections, whatsapp: c.whatsapp };

  const panel = (id: string, title: string, body: ReactNode, extra?: { tools?: ReactNode; tag?: string; off?: boolean }) => (
    <section key={id} id={`le-${id}`} className={`nk-le-panel${open === id ? " is-open" : ""}${extra?.off ? " is-off" : ""}`}>
      <div className="nk-le-head">
        <button type="button" className="nk-le-title" aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
          <b>{title}</b>{extra?.tag ? <span className="caption">{extra.tag}</span> : null}
        </button>
        {extra?.tools}
      </div>
      {open === id ? <div className="nk-le-body">{body}</div> : null}
    </section>
  );

  return (
    <>
      {!shown ? (
        <Notice tone="warning" title="الصفحة ما ظاهرة للناس">
          حالياً zairoon.com يحوّل مباشرة لتسجيل الدخول.{" "}
          <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" disabled={busy} onClick={() => start(async () => { await showLandingAction(); setShown(true); })}>أظهرها عند فتح الموقع</button>
        </Notice>
      ) : null}
      <div className="nk-le-bar">
        <button type="button" className="nk-btn nk-btn-primary nk-btn-md" disabled={busy || !dirty} onClick={() => run(() => saveLandingAction(c))}>{busy ? <><span className="spin" aria-hidden /> لحظة…</> : "انشر"}</button>
        <span className="caption" role="status">{msg ? <b className={msg.ok ? "nk-ok-text" : "nk-err-text"}>{msg.text}</b> : dirty ? "عندك تعديلات ما اتنشرت" : "كل شيء منشور"}</span>
        <span className="row" style={{ marginInlineStart: "auto", gap: 4 }}>
          {dirty ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تتجاهل كل التعديلات التي لم تُنشر؟")) { setC(JSON.parse(saved)); setMsg(null); } }}>تجاهل التعديلات</button> : null}
          {prev && !dirty ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("ترجع للنسخة السابقة وتنشرها؟ النسخة الحالية تنحفظ وتقدر ترجع لها.")) run(undoLandingAction); }}>ارجع للنسخة السابقة</button> : null}
          <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("تبدّل كل النصوص بالنص المقترح؟ رقم الواتساب يبقى. تراجعه في المعاينة، وما يتنشر إلا لما تضغط «انشر».")) edit({ ...structuredClone(SUGGESTED_LANDING), whatsapp: c.whatsapp }); }}>النص المقترح</button>
          <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={async () => { if (await askConfirm("ترجّع كل النصوص للنص الأصلي؟ ما تتنشر إلا لما تضغط «انشر».")) edit({ ...structuredClone(DEFAULT_LANDING), whatsapp: c.whatsapp }); }}>النص الأصلي</button>
          {shown ? <a className="nk-btn nk-btn-ghost nk-btn-sm" href="/" target="_blank"><ExternalLink size={16} aria-hidden /> افتح الصفحة</a> : null}
        </span>
      </div>
      <div className="nk-le">
        <div className="stack">
          {panel("general", "عام", (
            <>
              <Text label="رقم الواتساب" ltr max={30} value={c.whatsapp} placeholder="+249912345678" onChange={(whatsapp) => edit({ whatsapp })} hint="مع رمز الدولة. أي زر تختار له «محادثة واتساب» يفتح على هذا الرقم." />
              <div className="nk-field"><span className="nk-label">سعر التأشيرة</span><div className="nk-hint">اكتب <b>{PRICE}</b> في أي نص ويظهر مكانها سعر المعتمر من صفحة <a href="/admin/pricing">الأسعار</a>. {price ? <>الحالي: <b>{price}</b></> : <b className="nk-err-text">ما في سعر للمعتمر حالياً، فحيظهر مكانها «{NO_PRICE}».</b>}</div></div>
              <b>الزر في أعلى الصفحة</b>
              <ButtonFields b={c.nav} onChange={(nav) => edit({ nav })} {...common} />
              <b>الأزرار الثابتة في أسفل الشاشة</b>
              <div className="nk-hint">بتفضل ظاهرة والزائر نازل في الصفحة.{c.whatsapp ? "" : " رقم الواتساب ما مكتوب، فزر الواتساب بيظهر مكانه زر أعلى الصفحة."}</div>
              {c.float.map((b, i) => (
                <div key={i} className="nk-le-item">
                  <div className="row between"><b>زر ثابت {i + 1}</b><Tools i={i} n={c.float.length} name="الزر" onMove={(d) => edit({ float: move(c.float, i, d) })} onDrop={() => edit({ float: drop(c.float, i) })} /></div>
                  <ButtonFields b={b} onChange={(v) => edit({ float: put(c.float, i, { ...b, ...v }) })} {...common} />
                  <Icons value={b.icon} onChange={(icon) => edit({ float: put(c.float, i, { ...b, icon }) })} />
                </div>
              ))}
              {c.float.length < LIMITS.float ? <div><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={() => edit({ float: [...c.float, { label: "", href: "", icon: "check" }] })}><Plus size={16} aria-hidden /> أضف زر ثابت</button></div> : null}
              <Text label="عنوان الصفحة في المتصفح وقوقل" value={c.seo.title} onChange={(title) => edit({ seo: { ...c.seo, title } })} />
              <Text area max={300} label="الوصف في قوقل وعند مشاركة الرابط" value={c.seo.description} onChange={(description) => edit({ seo: { ...c.seo, description } })} />
            </>
          ))}
          {panel("hero", "الواجهة", (
            <>
              <Text label="سطر صغير فوق العنوان" value={c.hero.kick} onChange={(kick) => edit({ hero: { ...c.hero, kick } })} />
              <Text label="العنوان الرئيسي" value={c.hero.title} onChange={(title) => edit({ hero: { ...c.hero, title } })} />
              <Text area label="النص" value={c.hero.text} onChange={(text) => edit({ hero: { ...c.hero, text } })} />
              <Buttons list={c.hero.buttons} onChange={(buttons) => edit({ hero: { ...c.hero, buttons } })} {...common} />
            </>
          ))}
          {c.sections.map((s, i) => {
            const t = typeOf(s.type);
            const name = s.title || s.menu || t.label;
            return panel(s.id, name, (
              <>
                {s.type !== "strip" ? (
                  <>
                    <Text label={s.type === "cta" ? "سطر بالخط العربي فوق العنوان" : "سطر صغير فوق العنوان"} value={s.kick} onChange={(kick) => editSec(i, { kick })} />
                    <Text label="العنوان" value={s.title} onChange={(title) => editSec(i, { title })} />
                    <Text area label="النص" value={s.text} onChange={(text) => editSec(i, { text })} hint="سطر فاضي = فقرة جديدة. اكتب **كلمة** عشان تظهر عريضة." />
                  </>
                ) : null}
                {s.type === "articles" ? <Notice tone="info">آخر 3 مقالات منشورة بتظهر هنا براها. أضف وعدّل من <a href="/admin/articles">صفحة المقالات</a>.{articles.length ? "" : " ما عندك مقال منشور حالياً، فالقسم ما ظاهر."}</Notice> : null}
                {s.type === "tools" ? <Notice tone="info">بطاقات الأدوات الست بتظهر براها: رحلتي في العمرة، دفتر الوصايا، العدّاد، كرت «أدعو لي»، الجواز، الميقات. اكتب هنا العنوان والكلام والأزرار بس.</Notice> : null}
                {s.type === "contest" ? <Notice tone="info">بيظهر براه لما تكون في مسابقة مفتوحة، فيه اسمها وجائزتها وزر «شارك مجاناً». العنوان الفاضي = اسم المسابقة. {contest ? <>المفتوحة الآن: <b>{contest.title}</b>.</> : "ما في مسابقة مفتوحة حالياً، فالقسم ما ظاهر."} عدّل المسابقات من <a href="/admin/contests">صفحة المسابقات</a>.</Notice> : null}
                {s.type === "trips" ? <Notice tone="info">أول 3 عروض حجزها مفتوح بتظهر هنا براها، والمميز قبل. أضف وعدّل من <a href="/admin/trips">العروض والأفواج</a>.{trips.length ? "" : " ما عندك عرض منشور حالياً، فالقسم ما ظاهر."}</Notice> : null}
                {t.item ? <Items type={s.type} list={s.items} onChange={(items) => editSec(i, { items })} /> : null}
                {!["strip", "cta", "guide", "articles", "trips", "tools", "contest"].includes(s.type) ? <Text label="ملاحظة في صندوق أخضر (اختياري)" value={s.note} onChange={(note) => editSec(i, { note })} /> : null}
                {s.type !== "strip" && s.type !== "contest" ? <Buttons list={s.buttons} onChange={(buttons) => editSec(i, { buttons })} {...common} /> : null}
                <Text label="اسمه في القائمة العلوية (اختياري)" max={40} value={s.menu} onChange={(menu) => editSec(i, { menu })} hint="فاضي = ما يظهر في القائمة." />
              </>
            ), {
              tag: s.on ? t.label : `${t.label} · مخفي`, off: !s.on,
              tools: (
                <span className="nk-le-tools">
                  <button type="button" aria-label={s.on ? `أخفِ ${name}` : `أظهر ${name}`} title={s.on ? "أخفِ" : "أظهر"} onClick={() => editSec(i, { on: !s.on })}>{s.on ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}</button>
                  <Tools i={i} n={c.sections.length} name={name} onMove={(d) => edit({ sections: move(c.sections, i, d) })}
                    onDrop={async () => { if (await askConfirm(`تحذف قسم «${name}»؟ لو تريده لاحقاً، أخفه بدل الحذف.`)) setC((x) => ({ ...x, sections: x.sections.filter((y) => y.id !== s.id) })); }} />
                </span>
              ),
            });
          })}
          {c.sections.length < LIMITS.sections ? (
            adding ? (
              <div className="nk-le-add">
                {SECTION_TYPES.map((t) => (
                  <button key={t.key} type="button" onClick={() => { const n = newSection(t.key); edit({ sections: [...c.sections, n] }); setAdding(false); goTo(n.id); }}><b>{t.label}</b><span className="caption">{t.hint}</span></button>
                ))}
              </div>
            ) : <div><button type="button" className="nk-btn nk-btn-secondary nk-btn-md" onClick={() => setAdding(true)}><Plus size={18} aria-hidden /> أضف قسم</button></div>
          ) : null}
          {panel("footer", "أسفل الصفحة", (
            <>
              <Text label="النص" max={300} value={c.footer.text} onChange={(text) => edit({ footer: { ...c.footer, text } })} />
              <Text label="سطر إضافي" value={c.footer.note} onChange={(note) => edit({ footer: { ...c.footer, note } })} />
            </>
          ))}
        </div>
        <Preview c={{ ...c, sections: c.sections.map((s) => (s.id === open && !s.on ? { ...s, on: true } : s)) }} price={price} articles={articles} trips={trips} contest={contest} onPick={goTo} />
      </div>
    </>
  );
}
