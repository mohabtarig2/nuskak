import "server-only";
import { randomBytes } from "crypto";
import { db } from "./db";

/** حدود الدفتر: عشان الرابط العام ما يتملّى سبام */
export const WASAYA_MAX = 300, NAME_MAX = 40, DUA_MAX = 160;

export type WasayaRow = { id: string; name: string; dua: string; done: boolean; fromLink: boolean; at: number };
export const toRow = (x: { id: string; name: string; dua: string; done: boolean; fromLink: boolean; createdAt: Date }): WasayaRow =>
  ({ id: x.id, name: x.name, dua: x.dua, done: x.done, fromLink: x.fromLink, at: x.createdAt.getTime() });

/** نص نظيف: سطر واحد، بدون مسافات زيادة */
export const cleanLine = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

const newCode = () => randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(7, "x").slice(0, 7);

/** دفتر المستخدم، ولو ما عنده بنعمله ليه أول مرة */
export async function bookOf(userId: string) {
  const found = await db.wasayaBook.findUnique({ where: { userId } });
  if (found) return found;
  for (let i = 0; i < 5; i++) {
    try { return await db.wasayaBook.create({ data: { userId, code: newCode() } }); }
    catch { const again = await db.wasayaBook.findUnique({ where: { userId } }); if (again) return again; }
  }
  throw new Error("wasaya code");
}

/** أول كلمة من الاسم، للعرض في الرابط العام (ما بنكشف الاسم كامل) */
export const firstName = (n: string | null | undefined) => (n ?? "").trim().split(/\s+/)[0]?.slice(0, 30) || "صاحبك";
