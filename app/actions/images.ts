"use server";
import sharp from "sharp";
import { actorName, requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/articles";
import { db } from "@/lib/db";

export type ImageResult = { ok: true; url: string } | { ok: false; message: string };

/** يرفع صورة عامة للمقالات: تُصغَّر وتُحوَّل WebP، وتُمسح بيانات الجوال منها (الموقع الجغرافي مثلاً) */
export async function uploadImageAction(fd: FormData): Promise<ImageResult> {
  const u = await requireAdmin();
  const f = fd.get("file");
  if (!(f instanceof File) || !f.size) return { ok: false, message: "اختر صورة." };
  if (f.size > 10 * 1024 * 1024) return { ok: false, message: "الصورة أكبر من 10 ميجابايت." };
  const input = Buffer.from(await f.arrayBuffer());
  try {
    const { format } = await sharp(input).metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return { ok: false, message: "الصيغ المسموحة JPG و PNG و WebP." };
    const make = (w: number) => sharp(input, { limitInputPixels: 60e6 }).rotate().resize({ width: w, height: w * 2, fit: "inside", withoutEnlargement: true }).webp({ quality: 80 }).toBuffer({ resolveWithObject: true });
    const [big, small] = await Promise.all([make(1600), make(800)]);
    const { width, height } = big.info;
    const base = slugify(String(fd.get("name") ?? "")).slice(0, 60).replace(/-+$/, "") || "image";
    const row = await db.siteImage.create({ data: { name: `${base}-${width}x${height}.webp`, width, height, data: new Uint8Array(big.data), small: new Uint8Array(small.data), createdBy: actorName(u) } });
    return { ok: true, url: `/media/${row.id}/${encodeURIComponent(row.name)}` };
  } catch (e) {
    console.error("image upload", e);
    return { ok: false, message: "ما قدرنا نقرا الصورة. جرّب تحفظها بصيغة JPG وترفعها." };
  }
}
