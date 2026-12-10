ALTER TABLE "StoredFile" ADD COLUMN "meta" JSONB, ADD COLUMN "hash" TEXT, ADD COLUMN "purgedAt" TIMESTAMP(3);
CREATE INDEX "StoredFile_hash_idx" ON "StoredFile"("hash");
ALTER TABLE "VisaRequest" ADD COLUMN "clientMark" TEXT, ADD COLUMN "expiryRemindedAt" TIMESTAMP(3);
CREATE INDEX "VisaRequest_clientMark_idx" ON "VisaRequest"("clientMark");
ALTER TABLE "TopUp" ADD COLUMN "transferRef" TEXT, ADD COLUMN "payerName" TEXT;
CREATE INDEX "TopUp_transferRef_idx" ON "TopUp"("transferRef");
