-- CreateEnum
CREATE TYPE "FerryCategory" AS ENUM ('ADULT', 'CHILD', 'INFANT');

-- CreateEnum
CREATE TYPE "FerryBookingStatus" AS ENUM ('HELD', 'PENDING', 'TICKETED', 'CANCELLED');

-- AlterTable
ALTER TABLE "LedgerEntry" ADD COLUMN     "ferryId" TEXT;

-- CreateTable
CREATE TABLE "FerryShip" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "operator" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FerryShip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FerryFare" (
    "id" TEXT NOT NULL,
    "shipId" TEXT NOT NULL,
    "klass" TEXT NOT NULL,
    "category" "FerryCategory" NOT NULL,
    "sdg" DECIMAL(14,2) NOT NULL,
    "publicSdg" DECIMAL(14,2),
    "manualSar" DECIMAL(12,2),
    "manualAed" DECIMAL(12,2),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FerryFare_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FerrySailing" (
    "id" TEXT NOT NULL,
    "shipId" TEXT NOT NULL,
    "fromPort" TEXT NOT NULL DEFAULT 'سواكن',
    "toPort" TEXT NOT NULL DEFAULT 'جدة',
    "departAt" TIMESTAMP(3) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "open" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FerrySailing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FerryRate" (
    "id" TEXT NOT NULL,
    "base" TEXT NOT NULL,
    "rate" DECIMAL(14,4) NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FerryRate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FerryBooking" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "sailingId" TEXT NOT NULL,
    "klass" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "total" DECIMAL(14,2) NOT NULL,
    "totalSdg" DECIMAL(14,2) NOT NULL,
    "rate" DECIMAL(14,4),
    "status" "FerryBookingStatus" NOT NULL DEFAULT 'PENDING',
    "holdUntil" TIMESTAMP(3),
    "receiptFileId" TEXT,
    "receivingAccountId" TEXT,
    "transferRef" TEXT,
    "ticketFileId" TEXT,
    "phone" TEXT,
    "note" TEXT NOT NULL DEFAULT '',
    "cancelReason" TEXT,
    "refunded" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "createdByName" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FerryBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FerryPassenger" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "FerryCategory" NOT NULL,
    "passportNo" TEXT NOT NULL,
    "passportFileId" TEXT,
    "priceSdg" DECIMAL(14,2) NOT NULL,
    "price" DECIMAL(14,2) NOT NULL,

    CONSTRAINT "FerryPassenger_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FerryFare_shipId_klass_category_key" ON "FerryFare"("shipId", "klass", "category");

-- CreateIndex
CREATE INDEX "FerrySailing_departAt_idx" ON "FerrySailing"("departAt");

-- CreateIndex
CREATE UNIQUE INDEX "FerrySailing_shipId_fromPort_departAt_key" ON "FerrySailing"("shipId", "fromPort", "departAt");

-- CreateIndex
CREATE INDEX "FerryRate_base_effectiveFrom_idx" ON "FerryRate"("base", "effectiveFrom");

-- CreateIndex
CREATE UNIQUE INDEX "FerryBooking_code_key" ON "FerryBooking"("code");

-- CreateIndex
CREATE INDEX "FerryBooking_accountId_createdAt_idx" ON "FerryBooking"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "FerryBooking_status_createdAt_idx" ON "FerryBooking"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "FerryFare" ADD CONSTRAINT "FerryFare_shipId_fkey" FOREIGN KEY ("shipId") REFERENCES "FerryShip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FerrySailing" ADD CONSTRAINT "FerrySailing_shipId_fkey" FOREIGN KEY ("shipId") REFERENCES "FerryShip"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FerryBooking" ADD CONSTRAINT "FerryBooking_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FerryBooking" ADD CONSTRAINT "FerryBooking_sailingId_fkey" FOREIGN KEY ("sailingId") REFERENCES "FerrySailing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FerryPassenger" ADD CONSTRAINT "FerryPassenger_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "FerryBooking"("id") ON DELETE CASCADE ON UPDATE CASCADE;
