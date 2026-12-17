-- إهداء العمرة: مدفوع مسبقاً من محفظة المُهدي، لشخص واحد، لا يُحوَّل ولا يُسترد
CREATE TYPE "GiftStatus" AS ENUM ('AWAITING', 'READY', 'CLAIMED', 'USED', 'CANCELLED');

CREATE TABLE "Gift" (
  "id" TEXT NOT NULL,
  "number" SERIAL NOT NULL,
  "code" TEXT NOT NULL,
  "status" "GiftStatus" NOT NULL DEFAULT 'AWAITING',
  "buyerId" TEXT NOT NULL,
  "fromName" TEXT NOT NULL,
  "recipientName" TEXT NOT NULL,
  "greetName" TEXT NOT NULL,
  "message" TEXT,
  "currency" TEXT NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "approvedName" TEXT,
  "paidAt" TIMESTAMP(3),
  "claimedById" TEXT,
  "claimedAt" TIMESTAMP(3),
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Gift_pkey" PRIMARY KEY ("id")
);
ALTER SEQUENCE "Gift_number_seq" RESTART WITH 1001;
CREATE UNIQUE INDEX "Gift_number_key" ON "Gift"("number");
CREATE UNIQUE INDEX "Gift_code_key" ON "Gift"("code");
CREATE INDEX "Gift_buyerId_status_idx" ON "Gift"("buyerId", "status");
CREATE INDEX "Gift_claimedById_status_idx" ON "Gift"("claimedById", "status");
ALTER TABLE "Gift" ADD CONSTRAINT "Gift_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Gift" ADD CONSTRAINT "Gift_claimedById_fkey" FOREIGN KEY ("claimedById") REFERENCES "Account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "VisaRequest" ADD COLUMN "giftId" TEXT;
CREATE INDEX "VisaRequest_giftId_idx" ON "VisaRequest"("giftId");
ALTER TABLE "VisaRequest" ADD CONSTRAINT "VisaRequest_giftId_fkey" FOREIGN KEY ("giftId") REFERENCES "Gift"("id") ON DELETE SET NULL ON UPDATE CASCADE;
