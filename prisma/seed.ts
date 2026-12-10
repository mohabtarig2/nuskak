/**
 * بيانات البداية: المشرف الأول + الجنسيات + الإعدادات.
 * آمن للتشغيل أكثر من مرة (upsert).
 *   SEED_DEMO=1 يضيف مورّداً وأسعاراً وحساب استلام وسعر جنيه للتجربة.
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const NATIONALITIES: [string, string][] = [
  ["SD", "السودان"], ["EG", "مصر"], ["YE", "اليمن"], ["ER", "إريتريا"], ["ET", "إثيوبيا"], ["SO", "الصومال"],
  ["TD", "تشاد"], ["NG", "نيجيريا"], ["PK", "باكستان"], ["IN", "الهند"], ["BD", "بنغلاديش"], ["ID", "إندونيسيا"],
];

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "admin@nuskak.com").toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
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
    await db.user.create({ data: { email, name: "مشرف نُسُكَك", role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) } });
    console.log(`✓ المشرف: ${email}`);
  } else console.log(`= المشرف موجود: ${email}`);

  for (const [code, nameAr] of NATIONALITIES) {
    await db.nationality.upsert({ where: { code }, create: { code, nameAr }, update: { nameAr } });
  }
  console.log(`✓ ${NATIONALITIES.length} جنسية (غير مفعّلة حتى تُسعَّر)`);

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
          { type: "حساب بنكي", currency: "SAR", bankName: "مصرف الراجحي", holderName: "نسكك للخدمات", iban: "SA0000000000000000000000" },
          { type: "بنكك", currency: "SDG", bankName: "بنك الخرطوم", holderName: "نسكك للخدمات", accountNumber: "0000000" },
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
