"use server";
import { requireAdmin } from "@/lib/auth";
import { cleanLanding, type Landing } from "@/lib/landing";
import { getPrevLanding, publishLanding } from "@/lib/landing-store";
import { setSettings } from "@/lib/settings";

export type LandingResult = { ok: true; message: string; content: Landing } | { ok: false; message: string };

/** نشر محتوى الصفحة التعريفية */
export async function saveLandingAction(input: unknown): Promise<LandingResult> {
  await requireAdmin();
  const content = cleanLanding(input);
  if (!content.hero.title) return { ok: false, message: "اكتب العنوان الرئيسي للصفحة." };
  await publishLanding(content);
  return { ok: true, message: "نُشرت الصفحة.", content };
}

/** الرجوع للنسخة السابقة (والحالية تصير هي السابقة) */
export async function undoLandingAction(): Promise<LandingResult> {
  await requireAdmin();
  const prev = await getPrevLanding();
  if (!prev) return { ok: false, message: "لا توجد نسخة سابقة." };
  await publishLanding(prev);
  return { ok: true, message: "رجعت النسخة السابقة ونُشرت.", content: prev };
}

/** إظهار الصفحة عند فتح الموقع بدل التحويل لتسجيل الدخول */
export async function showLandingAction() {
  await requireAdmin();
  await setSettings({ homeMode: "landing" });
}
