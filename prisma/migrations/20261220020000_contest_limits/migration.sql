-- AlterTable
ALTER TABLE "Contest" ADD COLUMN     "maxEntries" INTEGER,
ADD COLUMN     "paused" BOOLEAN NOT NULL DEFAULT false;

