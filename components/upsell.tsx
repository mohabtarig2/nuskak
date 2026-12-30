import Link from "next/link";
import { ArrowLeft, BookHeart, Compass, FileCheck2, Ship } from "lucide-react";
import { CUR_LABEL, fmt } from "@/lib/ferry";
import { type Audience, calendarData } from "@/lib/ferry-store";
// نسخة هنا: ملف date-picker «use client» وما بينفع نستورد منو قيمة في مكوّن خادم
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

/**
 * خدمات تكمّل الرحلة، تظهر بعد ما العميل يخلّص معاملة:
 * after="visa"  ← بعد طلب التأشيرة: تذاكر الباخرة (أقرب الرحلات وسعرها) + أدوات المعتمر
 * after="ferry" ← بعد حجز الباخرة: التأشيرة + دليل السفر بالبحر
 * after="home"  ← في الرئيسية: الخدمة اللي لسه ما جرّبها
 */
export async function Upsell({ after, aud, hasVisa = false, hasFerry = false, canSubmit = true }: { after: "visa" | "ferry" | "home"; aud: Audience; hasVisa?: boolean; hasFerry?: boolean; canSubmit?: boolean }) {
  const showFerry = after === "visa" || (after === "home" && !hasFerry);
  const showVisa = canSubmit && (after === "ferry" || (after === "home" && !hasVisa));
  if (!showFerry && !showVisa) return null;

  const cal = showFerry ? await calendarData(aud) : null;
  const open = cal ? cal.sailings.filter((s) => s.open) : [];
  const next = open.slice(0, 6);
  const days = [...new Set(open.map((s) => s.day))].slice(0, 3).map((k) => `${Number(k.slice(8))} ${MONTHS_AR[Number(k.slice(5, 7)) - 1]}`);
  const price = next.map((s) => s.prices.SDG).filter((n): n is number => n !== undefined);
  const ferry = showFerry && next.length;
  if (!ferry && !showVisa) return null;

  return (
    <section className="nk-upsell" aria-label="خدمات تكمّل رحلتك">
      <div className="nk-upsell-head">
        <h2>{after === "home" ? "خدمات زائرون" : "كمّل رحلتك معانا"}</h2>
        <p className="caption">{after === "visa" ? "طلبك وصلنا. جهّز باقي رحلتك من نفس الحساب." : after === "ferry" ? "حجزك وصلنا. لو لسه ما عندك تأشيرة، قدّم ليها هنا." : "كل حاجات العمرة في مكان واحد."}</p>
      </div>
      <div className="nk-upsell-grid">
        {ferry ? (
          <Link className="nk-up-card is-ferry" href="/portal/ferry">
            <span className="nk-up-ico"><Ship size={22} aria-hidden /></span>
            <b>تذكرة الباخرة سواكن ← جدة</b>
            <span className="caption">أقرب الرحلات: {days.join(" · ")}</span>
            {price.length ? <span className="nk-up-price">من <b>{fmt(Math.min(...price))}</b> {CUR_LABEL.SDG}</span> : null}
            <span className="nk-up-go">احجز تذكرتك <ArrowLeft size={16} aria-hidden /></span>
          </Link>
        ) : null}
        {showVisa ? (
          <Link className="nk-up-card is-visa" href="/portal/new">
            <span className="nk-up-ico"><FileCheck2 size={22} aria-hidden /></span>
            <b>تأشيرة العمرة</b>
            <span className="caption">ارفع الجواز والصورة، ونقرأ البيانات براها. تتابع الطلب لحدي ما تنزل التأشيرة.</span>
            <span className="nk-up-go">قدّم الطلب <ArrowLeft size={16} aria-hidden /></span>
          </Link>
        ) : null}
        {after === "ferry" ? (
          <Link className="nk-up-card" href="/blog/umrah-by-sea-from-suakin">
            <span className="nk-up-ico"><Compass size={22} aria-hidden /></span>
            <b>تجهّز للسفر بالبحر</b>
            <span className="caption">الأوراق والشنطة والميناء: كل حاجة قبل ما تركب الباخرة.</span>
            <span className="nk-up-go">اقرأ الدليل <ArrowLeft size={16} aria-hidden /></span>
          </Link>
        ) : (
          <Link className="nk-up-card" href="/my-umrah">
            <span className="nk-up-ico"><BookHeart size={22} aria-hidden /></span>
            <b>رحلتي في العمرة</b>
            <span className="caption">خطوات العمرة بالترتيب، ودفتر الوصايا وعدّاد الأشواط. مجاناً.</span>
            <span className="nk-up-go">افتح الدليل <ArrowLeft size={16} aria-hidden /></span>
          </Link>
        )}
      </div>
    </section>
  );
}
