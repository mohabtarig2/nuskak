"use server";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { randomBytes } from "crypto";
import { currentUser, requireAdmin } from "@/lib/auth";
import { slugify } from "@/lib/articles";
import { bankOf, cleanQuestions, cleanText, CLOSED_MSG, contestState, EMAIL_RE } from "@/lib/contests";
import { db } from "@/lib/db";
import { notifyAdmin } from "@/lib/notify";
import { parseDate, str } from "@/lib/format";
import { intlPhone } from "@/lib/phone";
import { RuleError } from "@/lib/requests";
import { run } from "@/lib/run";
import { signupSource } from "@/lib/sources-server";

export type ContestResult = { ok: true; id: string; slug: string; message: string } | { ok: false; message: string };

export async function saveContestAction(fd: FormData): Promise<ContestResult> {
  await requireAdmin();
  const id = str(fd.get("id"));
  const published = str(fd.get("published")) === "1";
  try {
    const title = str(fd.get("title")).replace(/\s+/g, " ").slice(0, 120);
    if (!title) throw new RuleError("اكتب اسم المسابقة، مثلاً: مسابقة عمرة رجب.");
    const slug = slugify(str(fd.get("slug")) || title);
    if (!slug) throw new RuleError("الرابط محتاج حروف أو أرقام.");
    let questions: ReturnType<typeof cleanQuestions> = [];
    try { questions = cleanQuestions(JSON.parse(str(fd.get("questions")) || "[]")); } catch { throw new RuleError("الأسئلة فيها مشكلة. راجعها."); }
    const bank = questions.length || 10;
    const ask = Math.max(1, Math.min(Number(str(fd.get("ask"))) || 1, bank, 20));
    const maxRaw = str(fd.get("maxEntries")).replace(/[^\d٠-٩]/g, "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const maxEntries = maxRaw ? Math.min(Number(maxRaw), 1_000_000) : null;
    if (maxEntries === 0) throw new RuleError("أقصى عدد مشاركين لازم يكون أكبر من صفر، أو خليه فاضي.");
    const endsAt = parseDate(fd.get("endsAt"));
    if (endsAt) endsAt.setHours(23, 59, 59, 0);
    const data = { title, slug, published, ask, maxEntries, questions: questions as unknown as Prisma.InputJsonValue, endsAt, prize: str(fd.get("prize")).slice(0, 200), body: str(fd.get("body")).replace(/\r\n/g, "\n").slice(0, 6000) };
    if (published && !data.prize) throw new RuleError("اكتب الجائزة قبل النشر، مثلاً: عمرة كاملة في رجب.");
    const row = id ? await db.contest.update({ where: { id }, data }) : await db.contest.create({ data });
    return { ok: true, id: row.id, slug: row.slug, message: published ? "اتحفظت، والمسابقة ظاهرة للناس." : "اتحفظت كمسودة." };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, message: "الرابط ده مستخدم لمسابقة تانية. غيّره." };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") return { ok: false, message: "المسابقة دي اتحذفت." };
    throw e;
  }
}

export async function deleteContestAction(id: string) {
  await requireAdmin();
  await db.contest.deleteMany({ where: { id } });
  redirect("/admin/contests?ok=" + encodeURIComponent("اتحذفت المسابقة ومشاركينها."));
}

/** التحكم في المسابقة: قرعة · اختيار فائز بيدك · شيل الفائز · إيقاف مؤقت وتشغيل */
export async function drawWinnerAction(fd: FormData) {
  await requireAdmin();
  const id = str(fd.get("id")), op = str(fd.get("op"));
  return run(`/admin/contests/${id}`, async () => {
    if (op === "clear") { await db.contest.update({ where: { id }, data: { winnerId: null } }); return "اتشال الفائز، والمسابقة رجعت زي ما كانت."; }
    if (op === "pause" || op === "resume") { await db.contest.update({ where: { id }, data: { paused: op === "pause" } }); return op === "pause" ? "المسابقة اتوقفت مؤقتاً. الصفحة ظاهرة، بس ما في تسجيل جديد." : "المسابقة رجعت مفتوحة للتسجيل."; }
    if (op === "pick") {
      const e = await db.contestEntry.findFirst({ where: { id: str(fd.get("entryId")), contestId: id }, select: { id: true, first: true, father: true } });
      if (!e) throw new RuleError("المشارك ده ما لقيناه.");
      await db.contest.update({ where: { id }, data: { winnerId: e.id } });
      return `اخترت ${e.first} ${e.father} فائز. المسابقة اتقفلت، واسمه ظاهر في صفحتها.`;
    }
    const pool = await db.$queryRaw<{ id: string; first: string; father: string }[]>`SELECT "id", "first", "father" FROM "ContestEntry" WHERE "contestId" = ${id} AND "score" = "total" AND "total" > 0 ORDER BY random() LIMIT 1`;
    if (!pool.length) throw new RuleError("ما في زول جاوب كل الأسئلة صح لسه.");
    await db.contest.update({ where: { id }, data: { winnerId: pool[0].id } });
    return `الفائز: ${pool[0].first} ${pool[0].father}. المسابقة اتقفلت، واسمه ظاهر في صفحتها.`;
  });
}

export type EntryResult = { ok: true; score: number; total: number; code: string } | { ok: false; message: string; step?: string };

/** تسجيل مشارك. لازم يكون مسجّل حساب (Google أو بريد)، عشان مشاركته ورابطه الخاص ودعواته يتحفظوا في حسابه */
export async function enterContestAction(input: {
  slug: string; first: string; father: string; grand: string; phone: string; city: string; umrahBefore: boolean | null; marketing: boolean;
  answers: { id: string; a: number }[]; ref?: string; hp?: string;
}): Promise<EntryResult> {
  // ما في فخ روبوتات هنا: متصفحات الجوال بتملا الحقل المخفي براها فبترفض ناس حقيقيين، والدخول بـ Gmail كفاية
  const u = await currentUser();
  if (!u) return { ok: false, message: "ادخل بحساب Gmail أول، عشان مشاركتك تتحفظ." };
  // Gmail بس: Google بتأكد إن الإيميل حقيقي، فما في زول يشارك بإيميلات وهمية كتيرة
  if (!u.googleId) return { ok: false, message: "المسابقة بالدخول بحساب Gmail بس، عشان كل زول يشارك مرة واحدة." };
  const c = await db.contest.findUnique({ where: { slug: String(input.slug ?? "") } });
  if (!c) return { ok: false, message: "المسابقة دي ما موجودة." };
  const st = contestState(c, await db.contestEntry.count({ where: { contestId: c.id } }));
  if (st !== "open") return { ok: false, message: CLOSED_MSG[st] ?? "المسابقة دي ما مفتوحة." };
  if (await db.contestEntry.findUnique({ where: { contestId_userId: { contestId: c.id, userId: u.id } } })) return { ok: false, message: "انت مشارك في المسابقة دي قبل كدا. حدّث الصفحة تشوف رابطك." };
  const first = cleanText(input.first), father = cleanText(input.father), grand = cleanText(input.grand);
  if (!first || !father || !grand) return { ok: false, message: "اكتب اسمك واسم أبوك واسم جدك.", step: "name" };
  const phone = intlPhone(input.phone);
  if (!phone) return { ok: false, message: "اكتب رقم واتساب صحيح مع رمز الدولة.", step: "phone" };
  const email = u.email.toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: "بريد حسابك ما صحيح. عدّله من صفحة حسابي." };
  if (await db.contestEntry.findFirst({ where: { contestId: c.id, email: { equals: email, mode: "insensitive" } }, select: { id: true } })) return { ok: false, message: "الإيميل ده مشارك في المسابقة دي قبل كدا. كل زول بيشارك مرة واحدة." };
  if (await db.contestEntry.findFirst({ where: { contestId: c.id, phone }, select: { id: true } })) return { ok: false, message: "الرقم ده مسجّل في المسابقة دي قبل كدا. كل زول بيشارك مرة واحدة.", step: "phone" };
  const bank = bankOf(c);
  const answers = Array.isArray(input.answers) ? input.answers.slice(0, 20) : [];
  const ids = new Set<string>();
  let score = 0;
  for (const x of answers) {
    const q = bank.find((b) => b.id === x?.id);
    if (!q || ids.has(q.id) || !Number.isInteger(x.a) || x.a < 0 || x.a >= q.options.length) return { ok: false, message: "في سؤال ما اتجاوب. ارجع وجاوب." };
    ids.add(q.id);
    if (x.a === q.answer) score++;
  }
  const total = Math.min(c.ask, bank.length);
  if (ids.size !== total) return { ok: false, message: "جاوب على كل الأسئلة." };
  const ref = typeof input.ref === "string" && /^[a-z0-9]{6,12}$/.test(input.ref) ? await db.contestEntry.findFirst({ where: { code: input.ref, contestId: c.id }, select: { id: true, userId: true } }) : null;
  const code = randomBytes(6).toString("base64url").toLowerCase().replace(/[^a-z0-9]/g, "").padEnd(8, "x").slice(0, 8);
  const source = await signupSource();
  try {
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "Contest" WHERE "id" = ${c.id} FOR UPDATE`;
      if (c.maxEntries && (await tx.contestEntry.count({ where: { contestId: c.id } })) >= c.maxEntries) throw new RuleError(CLOSED_MSG.full!);
      await tx.contestEntry.create({ data: {
      userId: u.id, code, refId: ref && ref.userId !== u.id ? ref.id : null,
      contestId: c.id, first, father, grand, phone, email, city: cleanText(input.city, 60), umrahBefore: typeof input.umrahBefore === "boolean" ? input.umrahBefore : null,
      marketing: !!input.marketing, answers: answers.map((x) => ({ id: x.id, a: x.a })), score, total, source,
      } });
    });
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, message: e.message };
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { ok: false, message: "الرقم ده مسجّل في المسابقة دي قبل كدا. كل زول بيشارك مرة واحدة.", step: "phone" };
    throw e;
  }
  // تنبيه الإدارة بالمشارك الجديد (فشل التنبيه ما بيأثر على المشاركة)
  try {
    const [n, inviter] = await Promise.all([
      db.contestEntry.count({ where: { contestId: c.id } }),
      ref ? db.contestEntry.findUnique({ where: { id: ref.id }, select: { first: true, father: true } }) : null,
    ]);
    await notifyAdmin("contest_entry", `مشارك جديد في ${c.title}: ${first} ${father}`, [
      `الاسم: ${first} ${father} ${grand}`, `الجوال: ${phone}`, `الإيميل: ${email}`,
      ...(input.city ? [`المدينة: ${cleanText(input.city, 60)}`] : []),
      `الإجابات الصحيحة: ${score} من ${total}${score === total ? " (دخل القرعة)" : ""}`,
      ...(inviter ? [`جا برابط: ${inviter.first} ${inviter.father}`] : []),
      `المصدر: ${source || "مباشر"}`, `عدد المشاركين هسي: ${n}`,
    ], `/admin/contests/${c.id}`);
  } catch (e) { console.error("[contest-notify]", e); }
  return { ok: true, score, total, code };
}
