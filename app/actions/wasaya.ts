"use server";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { bookOf, cleanLine, DUA_MAX, NAME_MAX, toRow, WASAYA_MAX, type WasayaRow } from "@/lib/wasaya-store";

type Res<T = undefined> = { ok: true; data: T } | { ok: false; message: string };
const fail = (message: string) => ({ ok: false as const, message });
const LOGIN = "ادخل بحسابك أول، عشان دفترك يتحفظ.";

async function myBook() {
  const u = await currentUser();
  return u ? bookOf(u.id) : null;
}

/** صاحب الدفتر يضيف وصية بيده */
export async function addWasiyaAction(input: { name: string; dua: string }): Promise<Res<WasayaRow>> {
  const book = await myBook();
  if (!book) return fail(LOGIN);
  const name = cleanLine(input.name, NAME_MAX), dua = cleanLine(input.dua, DUA_MAX) || "دعوة بالخير";
  if (!name) return fail("اكتب الاسم.");
  if ((await db.wasayaItem.count({ where: { bookId: book.id } })) >= WASAYA_MAX) return fail(`الدفتر وصل ${WASAYA_MAX} وصية. امسح القديمة عشان تضيف.`);
  const row = await db.wasayaItem.create({ data: { bookId: book.id, name, dua } });
  return { ok: true, data: toRow(row) };
}

export async function toggleWasiyaAction(id: string): Promise<Res<boolean>> {
  const book = await myBook();
  if (!book) return fail(LOGIN);
  const x = await db.wasayaItem.findFirst({ where: { id: String(id), bookId: book.id } });
  if (!x) return fail("الوصية ما موجودة.");
  await db.wasayaItem.update({ where: { id: x.id }, data: { done: !x.done } });
  return { ok: true, data: !x.done };
}

export async function deleteWasiyaAction(id: string): Promise<Res> {
  const book = await myBook();
  if (!book) return fail(LOGIN);
  await db.wasayaItem.deleteMany({ where: { id: String(id), bookId: book.id } });
  return { ok: true, data: undefined };
}

/** الوصايا المحفوظة في الجوال من قبل (أو من كرت «أدعو لي») بتنتقل للحساب مرة واحدة */
export async function importWasayaAction(items: { name: string; dua: string; done: boolean }[]): Promise<Res<WasayaRow[]>> {
  const book = await myBook();
  if (!book) return fail(LOGIN);
  const have = await db.wasayaItem.findMany({ where: { bookId: book.id }, select: { name: true, dua: true } });
  const seen = new Set(have.map((x) => `${x.name}\n${x.dua}`));
  const room = Math.max(0, WASAYA_MAX - have.length);
  const add = (Array.isArray(items) ? items : []).slice(0, WASAYA_MAX).map((x) => ({ name: cleanLine(x?.name, NAME_MAX), dua: cleanLine(x?.dua, DUA_MAX) || "دعوة بالخير", done: x?.done === true }))
    .filter((x) => x.name && !seen.has(`${x.name}\n${x.dua}`) && (seen.add(`${x.name}\n${x.dua}`), true)).slice(0, room);
  if (add.length) await db.wasayaItem.createMany({ data: add.map((x) => ({ ...x, bookId: book.id })) });
  const all = await db.wasayaItem.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "desc" } });
  return { ok: true, data: all.map(toRow) };
}

/** أي زول عنده الرابط يكتب اسمه ووصيته في دفتر المعتمر (بدون حساب) */
export async function writeWasiyaAction(input: { code: string; name: string; dua: string; hp?: string }): Promise<Res> {
  if (input.hp) return fail("جرّب تاني."); // روبوت
  const code = typeof input.code === "string" && /^[a-z0-9]{5,12}$/.test(input.code) ? input.code : "";
  const book = code ? await db.wasayaBook.findUnique({ where: { code }, include: { user: { select: { accountId: true, name: true } } } }) : null;
  if (!book) return fail("الرابط ده ما شغال. اطلب من صاحبك يرسل ليك رابطه تاني.");
  const name = cleanLine(input.name, NAME_MAX), dua = cleanLine(input.dua, DUA_MAX);
  if (!name) return fail("اكتب اسمك.");
  if (dua.length < 2) return fail("اكتب وصيتك، مثلاً: ادعُ لي بالشفاء.");
  const since = new Date(Date.now() - 10 * 60_000);
  const [total, recent, same] = await Promise.all([
    db.wasayaItem.count({ where: { bookId: book.id } }),
    db.wasayaItem.count({ where: { bookId: book.id, fromLink: true, createdAt: { gt: since } } }),
    db.wasayaItem.findFirst({ where: { bookId: book.id, name, dua }, select: { id: true } }),
  ]);
  if (same) return { ok: true, data: undefined }; // اتكتبت قبل كدا، ما بنكررها
  if (total >= WASAYA_MAX) return fail("دفتر صاحبك اتملّى. أرسل ليه وصيتك في الواتساب.");
  if (recent >= 40) return fail("في ناس كتار بيكتبوا هسي. جرّب بعد دقائق.");
  await db.wasayaItem.create({ data: { bookId: book.id, name, dua, fromLink: true } });
  if (book.user.accountId) {
    await db.notification.create({ data: { accountId: book.user.accountId, title: `${name} كتب وصيته في دفترك`, body: `«${dua}»`, link: "/wasaya" } }).catch(() => {});
  }
  return { ok: true, data: undefined };
}
