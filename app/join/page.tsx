import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { joinAction } from "@/app/actions/auth";
import { FileDrop } from "@/components/upload";
import { COUNTRIES } from "@/lib/countries";
import { joinClosed } from "@/lib/settings";
import { Notice } from "@/components/ui";

export const metadata = { title: "طلب انضمام وكيل" };

export default async function Join({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const closed = await joinClosed();
  if (closed) return (
    <AuthLayout title="انضم لنُسُكَك كوكيل" lead="املأ الطلب، نتواصل معك ونتفق على الأسعار والعملة، ثم ننشئ حسابك ونرسل لك بيانات الدخول.">
      <div className="stack"><h1>طلب انضمام</h1></div>
      <Notice tone="warning" title="الانضمام متوقف مؤقتاً">{closed}</Notice>
      <p>عندك حساب؟ <Link href="/login">ادخل</Link></p>
    </AuthLayout>
  );
  const type = sp.type === "COMPANY" ? "COMPANY" : sp.type === "FREELANCER" ? "FREELANCER" : null;
  return (
    <AuthLayout wide title="انضم لنُسُكَك كوكيل" lead="املأ الطلب، نتواصل معك ونتفق على الأسعار والعملة، ثم ننشئ حسابك ونرسل لك بيانات الدخول.">
      <div className="stack"><h1>طلب انضمام</h1><p className="muted">عندك حساب؟ <Link href="/login">ادخل</Link></p></div>
      <Flash sp={sp} />
      <div className="stack">
        <div className="nk-label">فري لانسر أم شركة؟</div>
        <div className="row">
          <Link className={`nk-btn ${type === "FREELANCER" ? "nk-btn-primary" : "nk-btn-secondary"}`} href="/join?type=FREELANCER">فري لانسر</Link>
          <Link className={`nk-btn ${type === "COMPANY" ? "nk-btn-primary" : "nk-btn-secondary"}`} href="/join?type=COMPANY">شركة</Link>
        </div>
      </div>
      {type ? (
        <form action={joinAction} className="stack-6">
          <input type="hidden" name="agencyType" value={type} />
          <div className="grid g2">
            <Field label={type === "COMPANY" ? "اسم الشركة" : "الاسم الكامل"} name="name" required />
            {type === "COMPANY" ? <Field label="اسم المسؤول" name="contactName" required /> : null}
            <Field label="رقم الهاتف (واتساب)" name="phone" type="tel" ltr required placeholder="+249..." />
            <Field label="البريد الإلكتروني" name="email" type="email" ltr required />
            <Field label="الدولة" name="country" required defaultValue="السودان" options={COUNTRIES} search />
            <Field label="المدينة" name="city" required />
            <Field label={type === "COMPANY" ? "العنوان" : "العنوان (اختياري)"} name="address" required={type === "COMPANY"} />
            {type === "COMPANY" ? <Field label="رقم السجل التجاري" name="crNumber" ltr required /> : null}
            <Field label="العدد المتوقع من الطلبات شهرياً" name="monthlyVolume" required options={["أقل من 10", "10 – 50", "50 – 200", "أكثر من 200"]} />
            <Field label="العملة المفضلة" name="currency" required options={[{ value: "SAR", label: "ريال سعودي SAR" }, { value: "AED", label: "درهم إماراتي AED" }]} />
            <Field label="كيف عرفت نُسُكَك؟ (اختياري)" name="source" />
          </div>
          {type === "FREELANCER" ? (
            <FileDrop name="idFile" kind="join" label="صورة الهوية أو الجواز" required />
          ) : (
            <div className="grid g2">
              <FileDrop name="crFile" kind="join" label="صورة السجل التجاري" required />
              <FileDrop name="licenseFile" kind="join" label="ترخيص السياحة والسفر (إن وُجد)" />
            </div>
          )}
          <Submit size="lg">أرسل طلب الانضمام</Submit>
        </form>
      ) : null}
    </AuthLayout>
  );
}
