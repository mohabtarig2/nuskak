-- AlterTable
ALTER TABLE "ContestEntry" ADD COLUMN     "code" TEXT,
ADD COLUMN     "refId" TEXT,
ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "ContestEntry_code_key" ON "ContestEntry"("code");

-- CreateIndex
CREATE INDEX "ContestEntry_refId_idx" ON "ContestEntry"("refId");

-- CreateIndex
CREATE UNIQUE INDEX "ContestEntry_contestId_userId_key" ON "ContestEntry"("contestId", "userId");

