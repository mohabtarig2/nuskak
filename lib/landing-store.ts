import "server-only";
import { db } from "./db";
import { cleanLanding, DEFAULT_LANDING, type Landing } from "./landing";

const KEY = "landing";
const PREV = "landing.prev"; // النسخة السابقة، للتراجع مرة واحدة

const read = async (key: string): Promise<Landing | null> => {
  const r = await db.setting.findUnique({ where: { key } });
  return r ? cleanLanding(r.value) : null;
};

/** المحتوى المنشور، أو النص الأصلي لو ما اتعدّل */
export const getLanding = async (): Promise<Landing> => (await read(KEY)) ?? DEFAULT_LANDING;
export const getPrevLanding = () => read(PREV);

/** ينشر المحتوى ويحتفظ بالحالي كنسخة سابقة */
export async function publishLanding(next: Landing) {
  const cur = await getLanding();
  const put = (key: string, value: Landing) => db.setting.upsert({ where: { key }, create: { key, value: value as never }, update: { value: value as never } });
  await db.$transaction([put(PREV, cur), put(KEY, next)]);
}
