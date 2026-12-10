import "server-only";
import { redirect } from "next/navigation";
import { RuleError } from "./requests";

function withParam(full: string, k: string, v: string) {
  const [url, hash] = full.split("#"); // المرساة (#قسم) تبقى في الآخر
  const [path, q = ""] = url.split("?");
  const p = new URLSearchParams(q);
  p.delete("ok");
  p.delete("error");
  p.set(k, v);
  return `${path}?${p.toString()}${hash ? `#${hash}` : ""}`;
}

/**
 * ينفّذ إجراء خادم ثم يرجع للصفحة برسالة نجاح أو خطأ قاعدة.
 * fn ترجع رسالة النجاح، أو { to, ok } لتغيير الوجهة.
 */
export async function run(back: string, fn: () => Promise<string | { to: string; ok?: string } | void>): Promise<never> {
  let target: string;
  try {
    const r = await fn();
    if (r && typeof r === "object") target = r.ok ? withParam(r.to, "ok", r.ok) : r.to;
    else target = withParam(back, "ok", r || "تم الحفظ.");
  } catch (e) {
    if (e instanceof RuleError) target = withParam(back, "error", e.message);
    else throw e;
  }
  redirect(target);
}
