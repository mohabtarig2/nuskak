-- AlterTable
ALTER TABLE "VisaRequest" ADD COLUMN     "issuedByAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "originalPurchasePrice" DECIMAL(12,2),
ADD COLUMN     "originalSalePrice" DECIMAL(12,2),
ADD COLUMN     "supplierLater" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PriceEdit" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "oldValue" DECIMAL(12,2) NOT NULL,
    "newValue" DECIMAL(12,2) NOT NULL,
    "reason" TEXT NOT NULL,
    "actorName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceEdit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceEdit_requestId_createdAt_idx" ON "PriceEdit"("requestId", "createdAt");

-- AddForeignKey
ALTER TABLE "PriceEdit" ADD CONSTRAINT "PriceEdit_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "VisaRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
