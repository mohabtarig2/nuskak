-- AlterTable
ALTER TABLE "PurchasePrice" ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'admin';

-- AlterTable
ALTER TABLE "VisaRequest" ADD COLUMN     "purchaseSource" TEXT;

-- الطلبات القائمة: سعر الشراء جاء من أسعار الإدارة
UPDATE "VisaRequest" SET "purchaseSource" = 'admin' WHERE "purchasePrice" IS NOT NULL AND "purchaseSource" IS NULL;
