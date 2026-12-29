/**
 * بيانات البداية: المشرف الأول + الجنسيات + الإعدادات.
 * آمن للتشغيل أكثر من مرة (upsert).
 *   SEED_DEMO=1 يضيف مورّداً وأسعاراً وحساب استلام وسعر جنيه للتجربة.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { cleanLanding, withFerry, withGift, withGuide, withTools, withTrips } from "../lib/landing";
import { STARTER_ARTICLES, STARTER_ARTICLES_2, STARTER_ARTICLES_3 } from "../lib/starter-articles";
import { DEFAULT_QUESTIONS } from "../lib/contests";

const db = new PrismaClient();

const NATIONALITIES: [string, string][] = [
  ["SD", "السودان"], ["EG", "مصر"], ["YE", "اليمن"], ["ER", "إريتريا"], ["ET", "إثيوبيا"], ["SO", "الصومال"],
  ["TD", "تشاد"], ["NG", "نيجيريا"], ["PK", "باكستان"], ["IN", "الهند"], ["BD", "بنغلاديش"], ["ID", "إندونيسيا"],
];

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@nuskak.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  // حذف حساب تجريبي بالكامل (مرة واحدة): يرفض لو عنده أي طلبات
  const purge = process.env.PURGE_ACCOUNT_ID;
  if (purge) {
    const acc = await db.account.findUnique({ where: { id: purge }, include: { _count: { select: { requests: true, supplierJobs: true } } } });
    if (!acc) console.log(`= الحساب المطلوب حذفه غير موجود: ${purge}`);
    else if (acc._count.requests || acc._count.supplierJobs) console.log(`✗ لم يُحذف ${acc.name}: عنده طلبات`);
    else {
      await db.$transaction([
        db.ledgerEntry.deleteMany({ where: { accountId: purge } }),
        db.topUp.deleteMany({ where: { accountId: purge } }),
        db.bankDetail.deleteMany({ where: { accountId: purge } }),
        db.groupMember.deleteMany({ where: { accountId: purge } }),
        db.salePrice.deleteMany({ where: { accountId: purge } }),
        db.purchasePrice.deleteMany({ where: { supplierId: purge } }),
        db.notification.deleteMany({ where: { accountId: purge } }),
        db.accountEvent.deleteMany({ where: { accountId: purge } }),
        db.watchedPassport.deleteMany({ where: { accountId: purge } }),
        db.activity.deleteMany({ where: { accountId: purge } }),
        db.user.deleteMany({ where: { accountId: purge } }),
        db.storedFile.deleteMany({ where: { ownerId: purge } }),
        db.account.delete({ where: { id: purge } }),
      ]);
      console.log(`✓ حُذف الحساب التجريبي: ${acc.name}`);
    }
  }

  // طلب الإدارة (20 ديسمبر 2026): تفضية كل طلبات التأشيرة وملفاتها ومدفوعاتها. مرة واحدة،
  // وبس الطلبات القبل الموعد دا (أي طلب جديد يتقدّم بعده ما بيتمسح)
  if (!(await db.setting.findUnique({ where: { key: "oneoff.purgeRequests" } }))) {
    const before = new Date("2026-12-20T20:45:00+03:00");
    const reqs = await db.visaRequest.findMany({ where: { createdAt: { lt: before } }, include: { extraFiles: { select: { fileId: true } } } });
    const ids = reqs.map((r) => r.id);
    const fileIds = [...new Set(reqs.flatMap((r) => [r.passportFileId, r.photoFileId, r.guarantorIdFileId, r.eidFrontFileId, r.eidBackFileId, r.ticketFileId, r.hotelFileId, r.insuranceFileId, r.visaFileId, ...r.extraFiles.map((f) => f.fileId)]).filter((x): x is string => !!x))];
    await db.$transaction([
      db.ledgerEntry.deleteMany({ where: { requestId: { in: ids } } }),
      db.outboxMessage.deleteMany({ where: { requestId: { in: ids } } }),
      ...(ids.length ? [db.notification.deleteMany({ where: { OR: ids.map((id) => ({ link: { contains: id } })) } })] : []),
      db.visaRequest.deleteMany({ where: { id: { in: ids } } }), // الأحداث والملفات الإضافية والتعديلات تتمسح معاه
      db.storedFile.deleteMany({ where: { id: { in: fileIds } } }),
      db.setting.create({ data: { key: "oneoff.purgeRequests", value: { requests: ids.length, files: fileIds.length, at: new Date().toISOString() } } }),
    ]);
    console.log(`✓ اتمسحت ${ids.length} طلب و${fileIds.length} ملف`);
  }

  // طلب الإدارة (20 ديسمبر 2026): تصفير أرصدة المحافظ. الرصيد = مجموع القيود، فنمسح القيود القبل نفس الموعد مرة واحدة
  // (سجل طلبات الشحن يفضل زي ما هو، وأي شحن يتعمد بعد الموعد بيضيف رصيد عادي)
  if (!(await db.setting.findUnique({ where: { key: "oneoff.purgeBalances" } }))) {
    const before = new Date("2026-12-20T20:45:00+03:00");
    const n = await db.ledgerEntry.count({ where: { createdAt: { lt: before } } });
    await db.$transaction([
      db.ledgerEntry.deleteMany({ where: { createdAt: { lt: before } } }),
      db.setting.create({ data: { key: "oneoff.purgeBalances", value: { entries: n, at: new Date().toISOString() } } }),
    ]);
    console.log(`✓ اتصفّرت الأرصدة (${n} قيد)`);
  }

  // توحيد سعر البيع للوكلاء (مرة لكل قيمة): سعر افتراضي واحد لكل الجنسيات المفعّلة، وتعطيل أسعار القروبات والأسعار الخاصة بالريال
  const unify = Number(process.env.UNIFY_AGENCY_PRICE || 0);
  if (unify > 0) {
    const key = "oneoff.unifyAgencyPrice";
    const done = await db.setting.findUnique({ where: { key } });
    if (done?.value === unify) console.log(`= السعر الموحّد ${unify} مطبّق من قبل`);
    else {
      const nats = await db.nationality.findMany({ where: { enabled: true } });
      const off = await db.salePrice.updateMany({ where: { currency: "SAR", active: true, scope: { in: ["GROUP", "AGENT"] } }, data: { active: false } });
      for (const n of nats) {
        await db.salePrice.create({ data: { scope: "DEFAULT", nationality: n.code, currency: "SAR", amount: unify, effectiveFrom: new Date(), createdBy: "توحيد الأسعار" } });
      }
      await db.setting.upsert({ where: { key }, create: { key, value: unify }, update: { value: unify } });
      console.log(`✓ سعر الوكلاء موحّد: ${unify} ريال لـ ${nats.length} جنسية (أُوقف ${off.count} سعر قروب/خاص)`);
    }
  }

  // حساب الاستلام الحقيقي (من بيئة النشر — لا يُكتب في الكود): يُضاف مرة، وتُوقف حسابات الريال الأخرى
  const iban = (process.env.RECV_IBAN ?? "").replace(/\s+/g, " ").trim();
  if (iban && process.env.RECV_HOLDER) {
    const compact = iban.replace(/\s/g, "");
    const all = await db.receivingAccount.findMany({ where: { currency: "SAR" } });
    let acc = all.find((a) => (a.iban ?? "").replace(/\s/g, "") === compact);
    if (!acc) {
      acc = await db.receivingAccount.create({ data: { type: "حساب بنكي", currency: "SAR", bankName: process.env.RECV_BANK || "مصرف الراجحي", holderName: process.env.RECV_HOLDER, accountNumber: process.env.RECV_ACCOUNT || null, iban, note: process.env.RECV_SWIFT ? `SWIFT: ${process.env.RECV_SWIFT}` : null } });
      console.log(`✓ أُضيف حساب الاستلام: ${acc.bankName}`);
    }
    const others = await db.receivingAccount.updateMany({ where: { currency: "SAR", active: true, id: { not: acc.id } }, data: { active: false } });
    if (others.count) console.log(`✓ أُوقف ${others.count} حساب استلام ريال آخر`);
  }

  let existing = await db.user.findUnique({ where: { email } });
  // تغيير بريد المشرف: يُعاد تسمية المشرف القديم (نفس كلمة المرور والسجل) بدل إنشاء مشرف جديد
  const from = process.env.ADMIN_RENAME_FROM?.toLowerCase();
  if (!existing && from && from !== email) {
    const old = await db.user.findUnique({ where: { email: from } });
    if (old?.role === "ADMIN") {
      existing = await db.user.update({ where: { id: old.id }, data: { email } });
      console.log(`✓ بريد المشرف تغيّر: ${from} ← ${email}`);
    }
  }
  if (!existing) {
    if (!password || password.length < 10) throw new Error("ADMIN_PASSWORD (10 أحرف على الأقل) مطلوب لإنشاء المشرف الأول.");
    await db.user.create({ data: { email, name: "مشرف زائرون", role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`✓ المشرف: ${email}`);
  } else console.log(`= المشرف موجود: ${email}`);

  for (const [code, nameAr] of NATIONALITIES) {
    await db.nationality.upsert({ where: { code }, create: { code, nameAr }, update: { nameAr } });
  }
  console.log(`✓ ${NATIONALITIES.length} جنسية (غير مفعّلة حتى تُسعَّر)`);

  // سعر المعتمر 700 ريال (السودان): مرة واحدة، وبعدها التعديل من صفحة الأسعار
  const pilgrimKey = "oneoff.pilgrimPrice700";
  if (!(await db.setting.findUnique({ where: { key: pilgrimKey } }))) {
    await db.$transaction([
      db.salePrice.create({ data: { scope: "PILGRIM", service: "SD", nationality: "SD", currency: "SAR", amount: 700, effectiveFrom: new Date(), createdBy: "تحديد سعر المعتمر" } }),
      db.setting.create({ data: { key: pilgrimKey, value: true } }),
    ]);
    console.log("✓ سعر المعتمر: 700 ريال");
  }

  // طلب الإدارة (20 ديسمبر 2026): سعر المعتمر 650 ريال. مرة واحدة، وأي تعديل بعده من صفحة الأسعار
  const price650 = "oneoff.pilgrimPrice650";
  if (!(await db.setting.findUnique({ where: { key: price650 } }))) {
    await db.$transaction([
      db.salePrice.create({ data: { scope: "PILGRIM", service: "SD", nationality: "SD", currency: "SAR", amount: 650, effectiveFrom: new Date(), createdBy: "تعديل سعر المعتمر (650)" } }),
      db.setting.create({ data: { key: price650, value: true } }),
    ]);
    console.log("✓ سعر المعتمر: 650 ريال");
  }

  // مقالات البداية وقسماها في الصفحة التعريفية: مرة واحدة، وما يُحذف أو يُخفى من الإدارة لا يرجع
  if (!(await db.setting.findUnique({ where: { key: "oneoff.articles" } }))) {
    const now = Date.now();
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    await db.$transaction([
      db.article.createMany({ skipDuplicates: true, data: STARTER_ARTICLES.map((a, i) => ({ ...a, published: true, publishedAt: new Date(now - i * 60_000) })) }),
      ...(saved ? [db.setting.update({ where: { key: "landing" }, data: { value: withGuide(cleanLanding(saved.value)) as never } })] : []),
      db.setting.create({ data: { key: "oneoff.articles", value: true } }),
    ]);
    console.log(`✓ ${STARTER_ARTICLES.length} مقالات بداية${saved ? " وقسمان في الصفحة التعريفية" : ""}`);
  }

  // الدفعة التانية من المقالات: مرة واحدة، وما يتكرر لو اتحذف من الإدارة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.articles2" } }))) {
    const now = Date.now();
    await db.$transaction([
      db.article.createMany({ skipDuplicates: true, data: STARTER_ARTICLES_2.map((a, i) => ({ ...a, published: true, publishedAt: new Date(now - i * 60_000) })) }),
      db.setting.create({ data: { key: "oneoff.articles2", value: true } }),
    ]);
    console.log(`✓ ${STARTER_ARTICLES_2.length} مقالات جديدة`);
  }

  // جداول البواخر لشهر يناير 2027 (كنزي وجودي) ودليل السفر بالبحر: مرة واحدة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.articles3" } }))) {
    const now = Date.now();
    await db.$transaction([
      db.article.createMany({ skipDuplicates: true, data: STARTER_ARTICLES_3.map((a, i) => ({ ...a, published: true, publishedAt: new Date(now - i * 60_000) })) }),
      db.setting.create({ data: { key: "oneoff.articles3", value: true } }),
    ]);
    console.log(`✓ ${STARTER_ARTICLES_3.length} مقالات جداول البواخر`);
  }

  // خدمة البواخر: العبّارات وأسعار الوكلاء (رسائل القروب) ورحلات يناير 2027 من الجداول، مرة واحدة.
  // سعر المعتمر فاضي لحدي ما الإدارة تحدده. سعر الجنيه يبدأ من آخر سعر في «سعر الجنيه» لو موجود
  if (!(await db.setting.findUnique({ where: { key: "oneoff.ferry1" } }))) {
    const day = (d: number) => new Date(`2027-01-${String(d).padStart(2, "0")}T00:00:00+03:00`);
    const fares = (shipId: string, klass: string, [a, c, i]: number[]) =>
      (["ADULT", "CHILD", "INFANT"] as const).map((category, k) => ({ shipId, klass, category, sdg: [a, c, i][k] }));
    await db.$transaction(async (tx) => {
      const joudi = await tx.ferryShip.create({ data: { name: "جودي", note: "سرير مع كل تذكرة · شامل رسوم المغادرة في ميناء عثمان دقنة", sort: 1 } });
      const kenzy = await Promise.all(["دليلة إكسبريس", "مونتي إكسبريس", "عُمان"].map((name, i) =>
        tx.ferryShip.create({ data: { name, operator: "كنزي الدولية للملاحة", note: "شامل رسوم المغادرة في ميناء عثمان دقنة", sort: 2 + i } })));
      await tx.ferryFare.createMany({ data: [
        ...fares(joudi.id, "بولمان (سرير)", [2280000, 2030000, 1870000]),
        ...kenzy.flatMap((s) => [...fares(s.id, "بولمان (كراسي)", [2080000, 1830000, 1710000]), ...fares(s.id, "درجة أولى (غرف)", [2280000, 2030000, 1860000])]),
      ] });
      // كنزي: العبّارات الثلاثة بالتناوب كل يوم، و3 يناير عُمان «مغادرة بس». جودي: أيامها في سواكن
      await tx.ferrySailing.createMany({ skipDuplicates: true, data: [
        ...Array.from({ length: 31 }, (_, k) => ({ shipId: kenzy[k % 3].id, departAt: day(k + 1), note: k + 1 === 3 ? "مغادرة بس" : "" })),
        ...[3, 6, 9, 12, 16, 18, 21, 24, 27, 30].map((d) => ({ shipId: joudi.id, departAt: day(d) })),
      ] });
      for (const base of ["SAR", "AED"]) {
        const ex = await tx.exchangeRate.findFirst({ where: { base }, orderBy: { createdAt: "desc" } });
        if (ex) await tx.ferryRate.create({ data: { base, rate: ex.rate, effectiveFrom: new Date(), createdBy: "بداية الخدمة (من سعر الجنيه)" } });
      }
      await tx.setting.create({ data: { key: "oneoff.ferry1", value: true } });
    });
    console.log("✓ خدمة البواخر: 4 عبّارات، أسعارها، ورحلات يناير");
  }

  // أسعار البواخر: سعر القروب (الأساس) + 100 ألف للوكيل، و+ 200 ألف للمعتمر والزائر.
  // الريال والدرهم بيتحولوا من الجنيه بسعر الصرف (السعر اليدوي بيتمسح). مرة واحدة، ومن الأساس الثابت عشان ما تتكرر الزيادة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.ferryMarkup1" } }))) {
    const BASE: Record<string, [number, number, number]> = { "بولمان (سرير)": [2280000, 2030000, 1870000], "بولمان (كراسي)": [2080000, 1830000, 1710000], "درجة أولى (غرف)": [2280000, 2030000, 1860000] };
    const CAT = { ADULT: 0, CHILD: 1, INFANT: 2 } as const;
    const rows = await db.ferryFare.findMany({ where: { klass: { in: Object.keys(BASE) } } });
    await db.$transaction([
      ...rows.map((f) => { const base = BASE[f.klass][CAT[f.category]]; return db.ferryFare.update({ where: { id: f.id }, data: { sdg: base + 100000, publicSdg: base + 200000, manualSar: null, manualAed: null } }); }),
      db.setting.create({ data: { key: "oneoff.ferryMarkup1", value: { fares: rows.length, at: new Date().toISOString() } } }),
    ]);
    console.log(`✓ أسعار البواخر: ${rows.length} سعر (الوكيل +100 ألف، المعتمر +200 ألف)`);
  }

  // أول مسابقة (عمرة رجب) للتجربة: مرة واحدة، وما ترجع لو اتحذفت من الإدارة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.contest1" } }))) {
    await db.$transaction([
      db.contest.upsert({ where: { slug: "مسابقة-عمرة-رجب" }, update: {}, create: {
        slug: "مسابقة-عمرة-رجب", title: "مسابقة عمرة رجب", prize: "عمرة في شهر رجب", published: true, ask: 3,
        questions: DEFAULT_QUESTIONS.map((q) => ({ ...q })),
        body: "جاوب على 3 أسئلة عن العمرة، والمشاركة مجانية ومرة واحدة لكل زول.\nالقرعة بين الناس الجاوبوا كل الأسئلة صح، وبنعلن اسم الفائز في الصفحة دي.\nبنتواصل مع الفائز في رقم واتساب الكتبه.\nادعُ أهلك وأصحابك برابطك الخاص بعد ما تشارك.",
      } }),
      db.setting.create({ data: { key: "oneoff.contest1", value: true } }),
    ]);
    console.log("✓ مسابقة عمرة رجب");
  }

  // مسابقة تأشيرة العمرة (20 → 27 ديسمبر 2026)، فايز واحد: مرة واحدة، وأي تعديل بعده من الإدارة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.contestVisa650" } }))) {
    await db.$transaction([
      db.contest.upsert({ where: { slug: "مسابقة-تأشيرة-عمرة" }, update: {}, create: {
        slug: "مسابقة-تأشيرة-عمرة", title: "مسابقة تأشيرة العمرة", prize: "تأشيرة عمرة هدية لفايز واحد", published: true, ask: 3,
        endsAt: new Date("2026-12-27T23:59:00+03:00"),
        questions: DEFAULT_QUESTIONS.map((q) => ({ ...q })),
        body: [
          "جاوب على 3 أسئلة سهلة عن العمرة، والمشاركة مجانية تماماً.",
          "القرعة بين الناس الجاوبوا كل الأسئلة صح، وكل زول يسجّل برابطك الخاص بيزيد فرصتك.",
          "فايز واحد بياخد تأشيرة عمرة هدية، ويقدر يهديها لزول من أهله. الجائزة ما بتتبدّل بقروش، وهي للتأشيرة بس (ما فيها طيران ولا سكن).",
          "المسابقة لحدي 27 ديسمبر، وبنعلن اسم الفايز وتاريخ فوزه في الصفحة دي وفي صفحاتنا.",
          "مشاركة واحدة لكل حساب Gmail ولكل رقم جوال، وبنتواصل مع الفايز في رقم الواتساب الكتبه.",
          "المسابقة دي تبع زائرون، وما عندها علاقة بفيسبوك ولا فيسبوك راعيها.",
        ].join("\n"),
      } }),
      db.setting.create({ data: { key: "oneoff.contestVisa650", value: true } }),
    ]);
    console.log("✓ مسابقة تأشيرة العمرة");
  }

  // عنوان ووصف الصفحة الرئيسية لمحركات البحث: مرة واحدة، وبس لو لسه العنوان القديم (لو الإدارة غيّرته ما نلمسه)
  if (!(await db.setting.findUnique({ where: { key: "oneoff.seoTitle" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    const v = saved?.value as { seo?: { title?: string } } | null;
    if (saved && v?.seo?.title === "زائرون | تأشيرات عمرة") {
      await db.setting.update({ where: { key: "landing" }, data: { value: { ...(saved.value as object), seo: { title: "تأشيرة عمرة من السودان أونلاين | زائرون", description: "قدّم على تأشيرة العمرة من جوّالك: السعر معلن والمطلوبات واضحة، وتتابع طلبك حتى صدور التأشيرة. ومعاها دليل العمرة والأدعية وأدوات المعتمر مجاناً." } } as never } });
      console.log("✓ عنوان الصفحة الرئيسية لمحركات البحث");
    }
    await db.setting.create({ data: { key: "oneoff.seoTitle", value: true } });
  }

  // أدوات المعتمر والمسابقة المفتوحة في الصفحة التعريفية المحفوظة: مرة واحدة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.landing-tools" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) await db.setting.update({ where: { key: "landing" }, data: { value: withTools(cleanLanding(saved.value)) as never } });
    await db.setting.create({ data: { key: "oneoff.landing-tools", value: true } });
    console.log("✓ الأدوات والمسابقة في الصفحة التعريفية");
  }

  // السطور الذهبية الصغيرة فوق العناوين: تُشال فقط لو لسه بنصها الأصلي (التعديل اليدوي ما بنلمسه)
  if (!(await db.setting.findUnique({ where: { key: "oneoff.landing-nokicks" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) {
      const old = new Set(["قبل ما تسافر", "سافر مع جماعة", "مجاناً في جوالك", "كيف تحصل على تأشيرتك؟", "جهّزها قبل التقديم", "قبل أن تسأل", "كيف تقدّم؟"]);
      const c = cleanLanding(saved.value);
      await db.setting.update({ where: { key: "landing" }, data: { value: { ...c, sections: c.sections.map((s) => (old.has(s.kick) ? { ...s, kick: "" } : s)) } as never } });
    }
    await db.setting.create({ data: { key: "oneoff.landing-nokicks", value: true } });
    console.log("✓ السطور الذهبية فوق العناوين اتشالت");
  }

  // إخفاء الشريط الذهبي من الصفحة المحفوظة: مرة واحدة، ويرجع من المحرر متى شاء الأدمن
  if (!(await db.setting.findUnique({ where: { key: "oneoff.landing-nostrip" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) {
      const c = cleanLanding(saved.value);
      await db.setting.update({ where: { key: "landing" }, data: { value: { ...c, sections: c.sections.map((s) => (s.type === "strip" ? { ...s, on: false } : s)) } as never } });
    }
    await db.setting.create({ data: { key: "oneoff.landing-nostrip", value: true } });
    console.log("✓ الشريط الذهبي مخفي");
  }

  // قسم العروض في الصفحة التعريفية المحفوظة: مرة واحدة، ولا يظهر للناس حتى يُنشر عرض
  if (!(await db.setting.findUnique({ where: { key: "oneoff.trips" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) await db.setting.update({ where: { key: "landing" }, data: { value: withTrips(cleanLanding(saved.value)) as never } });
    await db.setting.create({ data: { key: "oneoff.trips", value: true } });
  }

  // قسم تذاكر البواخر في الصفحة الرئيسية المحفوظة: مرة واحدة، ويظهر بس لو في رحلات
  if (!(await db.setting.findUnique({ where: { key: "oneoff.ferryHome" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) await db.setting.update({ where: { key: "landing" }, data: { value: withFerry(cleanLanding(saved.value)) as never } });
    await db.setting.create({ data: { key: "oneoff.ferryHome", value: true } });
    console.log("✓ قسم البواخر في الصفحة الرئيسية");
  }

  // «أهدِ عمرة» بدل «تسجيل الدخول» أعلى الصفحة المحفوظة: مرة واحدة
  if (!(await db.setting.findUnique({ where: { key: "oneoff.giftButton" } }))) {
    const saved = await db.setting.findUnique({ where: { key: "landing" } });
    if (saved) await db.setting.update({ where: { key: "landing" }, data: { value: withGift(cleanLanding(saved.value)) as never } });
    await db.setting.create({ data: { key: "oneoff.giftButton", value: true } });
  }

  if (process.env.SEED_DEMO === "1") {
    const actor = "seed";
    let supplier = await db.account.findFirst({ where: { kind: "SUPPLIER", name: "مورّد تجريبي" } });
    if (!supplier) {
      supplier = await db.account.create({
        data: {
          kind: "SUPPLIER", name: "مورّد تجريبي", email: "supplier@demo.nuskak.com",
          users: { create: { email: "supplier@demo.nuskak.com", name: "مورّد تجريبي", isOwner: true, passwordHash: await bcrypt.hash("Supplier12345", 10) } },
        },
      });
    }
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (!(await db.purchasePrice.count({ where: { nationality: "SD" } }))) {
      await db.purchasePrice.create({ data: { supplierId: supplier.id, nationality: "SD", currency: "SAR", amount: 350, effectiveFrom: today, createdBy: actor } });
      for (const [scope, cur, amount] of [["DEFAULT", "SAR", 420], ["DEFAULT", "AED", 430], ["PILGRIM", "SAR", 480], ["PILGRIM", "AED", 490]] as const) {
        await db.salePrice.create({ data: { scope, nationality: "SD", currency: cur, amount, effectiveFrom: today, createdBy: actor } });
      }
    }
    await db.nationality.update({ where: { code: "SD" }, data: { enabled: true } });
    if (!(await db.receivingAccount.count())) {
      await db.receivingAccount.createMany({
        data: [
          { type: "حساب بنكي", currency: "SAR", bankName: "مصرف الراجحي", holderName: "زائرون للخدمات", iban: "SA0000000000000000000000" },
          { type: "بنكك", currency: "SDG", bankName: "بنك الخرطوم", holderName: "زائرون للخدمات", accountNumber: "0000000" },
        ],
      });
    }
    if (!(await db.exchangeRate.count())) {
      await db.exchangeRate.create({ data: { base: "SAR", marketRate: 160, marginPct: 3, rate: 164.8, createdBy: actor } });
    }
    console.log("✓ بيانات تجريبية: مورّد (supplier@demo.nuskak.com / Supplier12345)، أسعار السودان، حسابات استلام، سعر جنيه");
  }
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
