import { cookies, headers } from "next/headers";
import { sourceKey } from "./sources";

/** مصدر أول زيارة (كوكي zr_src يكتبها المتصفح)، يُحفظ مع حساب المعتمر الجديد */
export async function signupSource(): Promise<string | null> {
  const [c, h] = await Promise.all([cookies(), headers()]);
  let raw = c.get("zr_src")?.value ?? "";
  try { raw = decodeURIComponent(raw); } catch {}
  return raw ? sourceKey(raw, h.get("user-agent") ?? "") : null;
}
