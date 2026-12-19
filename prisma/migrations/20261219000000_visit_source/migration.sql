-- AlterTable
ALTER TABLE "Account" ADD COLUMN "source" TEXT;

-- CreateTable
CREATE TABLE "SiteVisit" (
    "day" DATE NOT NULL,
    "visitor" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "landing" TEXT NOT NULL,
    "n" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "SiteVisit_pkey" PRIMARY KEY ("day","visitor","source","landing")
);

-- CreateIndex
CREATE INDEX "SiteVisit_source_day_idx" ON "SiteVisit"("source", "day");

-- CreateIndex
CREATE INDEX "SiteVisit_day_idx" ON "SiteVisit"("day");
