/**
 * كاش مؤقت في ذاكرة السيرفر للصفحات العامة: النتيجة تتحفظ ثواني معدودة،
 * والطلبات الجاية في نفس اللحظة تنتظر نفس الحساب بدل ما كل واحد يضرب قاعدة البيانات
 */
const store = new Map<string, { at: number; v: Promise<unknown> }>();

export function memo<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = store.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as Promise<T>;
  const v = fn();
  store.set(key, { at: Date.now(), v });
  // لو فشل ما نحفظ الخطأ
  v.catch(() => { if (store.get(key)?.v === v) store.delete(key); });
  if (store.size > 500) for (const [k, e] of store) if (Date.now() - e.at > ttlMs * 4) store.delete(k);
  return v;
}

/** مدة الكاش للصفحات العامة: تعديلات الإدارة تظهر للزوار خلال نص دقيقة */
export const PUBLIC_TTL = 30_000;
