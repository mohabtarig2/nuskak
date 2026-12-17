-- AlterTable
ALTER TABLE "ContactChange" ADD COLUMN "code" TEXT,
ADD COLUMN "attempts" INTEGER NOT NULL DEFAULT 0;
