-- AlterTable
ALTER TABLE "SalePrice" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "PurchasePrice" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
