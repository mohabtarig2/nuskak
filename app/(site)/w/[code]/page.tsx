import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteBase } from "@/lib/articles-store";
import { db } from "@/lib/db";
import { firstName } from "@/lib/wasaya-store";
import { WasiyaForm } from "@/components/site/wasiya-form";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ code: string }> };
const find = async (code: string) => (/^[a-z0-9]{5,12}$/.test(code) ? db.wasayaBook.findUnique({ where: { code }, include: { user: { select: { name: true } } } }) : null);

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const b = await find((await params).code);
  if (!b) return {};
  const title = `${firstName(b.user.name)} ماشي عمرة: اكتب وصيتك`;
  const description = "اكتب اسمك ووصيتك، وبتوصل لدفتره عشان يدعو ليك قدام الكعبة.";
  // الرابط شخصي: ما بنخلي محركات البحث تفهرسه
  return { title, description, robots: { index: false, follow: false }, openGraph: { title, description, locale: "ar", images: [`${siteBase()}/img/og.jpg`] } };
}

/** صفحة الرابط الخاص: أهل المعتمر يكتبوا أساميهم ووصاياهم، بدون حساب */
export default async function WriteWasiya({ params }: P) {
  const { code } = await params;
  const b = await find(code);
  if (!b) notFound();
  const who = firstName(b.user.name);
  return (
    <>
      <section className="zs-phead"><div className="zs-wrap narrow">
        <h1>{who} ماشي عمرة إن شاء الله</h1>
        <p>اكتب اسمك ووصيتك، وبتنزل في دفتره عشان يدعو ليك باسمك قدام الكعبة.</p>
      </div></section>
      <section className="zs-sec"><div className="zs-wrap narrow">
        <WasiyaForm code={code} who={who} />
      </div></section>
    </>
  );
}
