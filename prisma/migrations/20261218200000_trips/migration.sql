-- CreateEnum
CREATE TYPE "TripAudience" AS ENUM ('ALL', 'PILGRIMS', 'AGENCIES');

-- CreateEnum
CREATE TYPE "TripBookingStatus" AS ENUM ('HELD', 'CONFIRMED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Trip" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL DEFAULT '',
    "audience" "TripAudience" NOT NULL DEFAULT 'ALL',
    "departAt" TIMESTAMP(3),
    "returnAt" TIMESTAMP(3),
    "closeAt" TIMESTAMP(3),
    "fromCity" TEXT NOT NULL DEFAULT '',
    "transport" TEXT NOT NULL DEFAULT '',
    "hotels" TEXT NOT NULL DEFAULT '',
    "includes" TEXT NOT NULL DEFAULT '',
    "excludes" TEXT NOT NULL DEFAULT '',
    "body" TEXT NOT NULL DEFAULT '',
    "currency" TEXT NOT NULL DEFAULT 'SAR',
    "price" DECIMAL(12,2) NOT NULL,
    "oldPrice" DECIMAL(12,2),
    "agencyPrice" DECIMAL(12,2),
    "deposit" DECIMAL(12,2),
    "cancelPolicy" TEXT NOT NULL DEFAULT '',
    "capacity" INTEGER,
    "minSize" INTEGER,
    "holdHours" INTEGER NOT NULL DEFAULT 24,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Trip_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TripBooking" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "office" BOOLEAN NOT NULL DEFAULT false,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "seats" INTEGER NOT NULL,
    "unitPrice" DECIMAL(12,2) NOT NULL,
    "paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "TripBookingStatus" NOT NULL DEFAULT 'HELD',
    "holdUntil" TIMESTAMP(3),
    "note" TEXT NOT NULL DEFAULT '',
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TripBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Trip_slug_key" ON "Trip"("slug");

-- CreateIndex
CREATE INDEX "Trip_published_departAt_idx" ON "Trip"("published", "departAt");

-- CreateIndex
CREATE INDEX "TripBooking_tripId_status_idx" ON "TripBooking"("tripId", "status");

-- AddForeignKey
ALTER TABLE "TripBooking" ADD CONSTRAINT "TripBooking_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

