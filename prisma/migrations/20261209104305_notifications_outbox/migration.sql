-- CreateEnum
CREATE TYPE "NotifyScope" AS ENUM ('none', 'all', 'selected');

-- CreateEnum
CREATE TYPE "NotifyLevel" AS ENUM ('every', 'final');

-- CreateEnum
CREATE TYPE "OutboxStatus" AS ENUM ('pending', 'sent', 'failed');

-- AlterTable
ALTER TABLE "Account" ADD COLUMN     "notifyChannels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "notifyEmail" TEXT,
ADD COLUMN     "notifyLevel" "NotifyLevel" NOT NULL DEFAULT 'final',
ADD COLUMN     "notifyScope" "NotifyScope" NOT NULL DEFAULT 'none',
ADD COLUMN     "notifyWhatsapp" TEXT;

-- CreateTable
CREATE TABLE "WatchedPassport" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "passportNo" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WatchedPassport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OutboxMessage" (
    "id" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "recipient" TEXT NOT NULL,
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "attachVisa" BOOLEAN NOT NULL DEFAULT false,
    "event" TEXT NOT NULL,
    "manual" BOOLEAN NOT NULL DEFAULT false,
    "actorName" TEXT,
    "requestId" TEXT,
    "accountId" TEXT,
    "status" "OutboxStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "nextAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OutboxMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WatchedPassport_accountId_passportNo_key" ON "WatchedPassport"("accountId", "passportNo");

-- CreateIndex
CREATE INDEX "OutboxMessage_status_nextAt_idx" ON "OutboxMessage"("status", "nextAt");

-- CreateIndex
CREATE INDEX "OutboxMessage_requestId_idx" ON "OutboxMessage"("requestId");

-- CreateIndex
CREATE INDEX "OutboxMessage_createdAt_idx" ON "OutboxMessage"("createdAt");

-- AddForeignKey
ALTER TABLE "WatchedPassport" ADD CONSTRAINT "WatchedPassport_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account"("id") ON DELETE CASCADE ON UPDATE CASCADE;
