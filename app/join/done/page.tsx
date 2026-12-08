import Link from "next/link";
import { AuthLayout } from "@/components/shell";
import { Notice } from "@/components/ui";

export default function Done() {
  return (
    <AuthLayout title="وصلنا طلبك" lead="فريق نُسُكَك يراجع الطلب ويتواصل معك على واتساب.">
      <h1>شكراً لك</h1>
      <Notice tone="success" title="استلمنا طلب الانضمام">نتواصل معك قريباً للاتفاق على الأسعار وطريقة الدفع، ثم نرسل لك بيانات الدخول.</Notice>
      <Link href="/">الرجوع للصفحة الرئيسية</Link>
    </AuthLayout>
  );
}
