import sharp from "sharp";
import { db } from "@/lib/db";

/** صور المقالات العامة. ?w=800 نسخة الجوال · الاسم og.jpg = معاينة واتساب وفيسبوك (JPG بمقاس 1200×630) · email.jpg = لإيميلات الحملات (Outlook ما بيعرض WebP) */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id, name } = await params;
  const og = name === "og.jpg", mail = name === "email.jpg", small = !og && !mail && new URL(req.url).searchParams.get("w") === "800";
  const r = await db.siteImage.findUnique({ where: { id }, select: { data: !small, small } });
  if (!r) return new Response("Not found", { status: 404 });
  const raw = small ? r.small : r.data;
  const body = og ? new Uint8Array(await sharp(raw).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer())
    : mail ? new Uint8Array(await sharp(raw).resize({ width: 1200, withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 80 }).toBuffer()) : raw;
  return new Response(body as BodyInit, { headers: { "content-type": og || mail ? "image/jpeg" : "image/webp", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
}
